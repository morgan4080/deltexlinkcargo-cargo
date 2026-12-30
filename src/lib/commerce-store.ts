import "server-only";
import { money } from "./freight";
import { matchesFullAmount } from "./invoice";
import { siteOrigin, type Site } from "./site";
import type { PoolClient } from "pg";
import type { OrderData } from "./commerce";
import { quoteMix, pricingRule } from "./catalogue";
import { lanes, settleKes, orderGbp } from "./pricing-store";
import { estimates, productCurrency } from "./pricing";
import { z } from "zod";
import { queueCustomer, operation, type Account } from "./operations";
import {
  buySchema,
  listingPath,
  productSchema,
  sourceSchema,
  methodSchema,
  offerSchema,
  receiptSchema,
  paymentDue,
  steps,
  termsVersion,
  type Item,
  type Payment,
  type Order,
} from "./commerce";
async function alertTeam(
  sql: PoolClient,
  id: string,
  version: number,
  status: OrderData["status"],
  site?: Site,
  receipt?: OrderData["receipt"],
) {
  const recipient = process.env.ORDER_TO;
  if (
    !recipient ||
    ![
      "Requested",
      "Awaiting payment",
      "Payment review",
      "Cancelled",
      "Paid",
    ].includes(status)
  )
    return;
  await sql.query(
    "INSERT INTO freight.mail(id,recipient,kind,payload) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
    [
      "staff-order:" + id + ":" + version,
      recipient,
      "Staff " + status,
      {
        site,
        ref: id.slice(0, 8).toUpperCase(),
        total: receipt?.total,
        currency: receipt?.currency,
      },
    ],
  );
}
export class CommerceError extends Error {}
function check(
  value: unknown,
  message = "This record changed. Refresh and try again.",
): asserts value {
  if (!value) throw new CommerceError(message);
}
// All offers for this lot share the same stock. Lock in a stable order
// before reserving individual pieces or the entire parcel.
async function changeStock(
  sql: PoolClient,
  product: NonNullable<OrderData["product"]>,
  release: boolean,
) {
  const { rows } = await sql.query<Item>(
    "SELECT * FROM freight.products WHERE coalesce(data#>>'{catalogue,stockType}',data#>>'{catalogue,furniture}') IS NOT NULL AND coalesce(data#>>'{catalogue,lotId}','halifax')=$1 ORDER BY id FOR UPDATE",
    [product.lotId ?? "halifax"],
  );
  const parcel = rows.find(
    (r) =>
      (r.data.catalogue?.stockType ?? r.data.catalogue?.furniture) === "parcel",
  );
  const listing = rows.find((r) => r.id === product.id);
  const unavailable =
    "This stock is no longer available in the requested quantity.";
  check(parcel && listing && (release || listing.active), unavailable);
  const code = product.stockCode ?? product.furnitureCode;
  const whole = code === "PARCEL";
  check(whole === (listing.id === parcel.id));
  const inventory = parcel.data.catalogue!.variants;
  const affected = rows.filter(
    (r) => r.id !== parcel.id && (whole || r.id === listing.id),
  );
  const changes = new Map<string, number>();
  for (const row of affected) {
    const c = row.data.catalogue!;
    for (const v of c.variants) {
      if (!whole && code !== v.code) continue;
      const delta = whole ? v.quantity! : product.quantity;
      const remaining = v.remaining! + (release ? delta : -delta);
      check(
        remaining >= 0 && remaining <= v.quantity! && !changes.has(v.code),
        unavailable,
      );
      changes.set(v.code, remaining);
      v.remaining = remaining;
    }
    const total = c.variants.reduce((sum, v) => sum + v.remaining!, 0);
    await sql.query(
      "UPDATE freight.products SET stock=$1,data=$2,version=version+1 WHERE id=$3",
      [total, row.data, row.id],
    );
  }
  check(changes.size === (whole ? inventory.length : 1), unavailable);
  for (const v of inventory)
    if (changes.has(v.code)) v.remaining = changes.get(v.code);
  const complete = inventory.every((v) => v.remaining === v.quantity);
  await sql.query(
    "UPDATE freight.products SET stock=$1,data=$2,version=version+1 WHERE id=$3",
    [complete ? 1 : 0, parcel.data, parcel.id],
  );
}
export async function saveCommerce(
  account: Account,
  form: FormData,
  site?: Site,
) {
  const fields = Object.fromEntries(form);
  const action = fields.action;
  const customer = account.role === "authenticated";
  return operation(account, async (sql, role) => {
    const admin = role === "administrator",
      operator = admin || role === "operations";
    const requireAccess = (ok: boolean) =>
      check(ok, "You do not have permission for this change.");
    if (
      action === "fx-create" ||
      action === "fx-update" ||
      action === "fx-delete"
    ) {
      requireAccess(admin);
      const currency = z.string().length(3).parse(fields.currency);
      check(
        currency !== "KES" &&
          Intl.supportedValuesOf("currency").includes(currency),
        "Choose a valid currency other than KES.",
      );
      const version =
        action === "fx-create" ? null : z.uuid().parse(fields.revision);
      if (action === "fx-delete") {
        check(
          (
            await sql.query(
              "DELETE FROM freight.fx WHERE currency=$1 AND version=$2",
              [currency, version],
            )
          ).rowCount,
        );
        return currency + " removed.";
      }
      const rate = z.coerce
        .number()
        .positive()
        .max(1e8)
        .min(1e-8)
        .parse(fields.rate);
      const day = z.iso.date().parse(fields.effective);
      check(
        day <= new Date().toISOString().slice(0, 10),
        "The effective date cannot be in the future.",
      );
      const values = [currency, rate, day];
      const result = version
        ? await sql.query(
            "UPDATE freight.fx SET rate=$2,effective=$3,version=gen_random_uuid() WHERE currency=$1 AND version=$4",
            [...values, version],
          )
        : await sql.query(
            "INSERT INTO freight.fx(currency,rate,effective) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
            values,
          );
      check(
        result.rowCount,
        "Currency already exists or has been edited. Refresh to see the current rate.",
      );
      return currency + " saved.";
    }
    const id = fields.id ? z.uuid().parse(fields.id) : null;
    const version = id
      ? z.coerce.number().int().positive().parse(fields.version)
      : 0;
    if (action === "catalogue-edit") {
      requireAccess(admin);
      const row = (
        await sql.query<Item>(
          "SELECT * FROM freight.products WHERE id=$1 AND version=$2 AND data ? 'catalogue' FOR UPDATE",
          [id, version],
        )
      ).rows[0];
      check(row, "This listing has changed. Reload before editing.");
      const p = row.data,
        c = p.catalogue!;
      const stock = c.stockType ?? c.furniture;
      const pricing = z.coerce.number().positive().max(1e8).multipleOf(0.01);
      const text = (key: string, n: number) =>
        z.string().trim().min(1).max(n).parse(fields[key]);
      p.name = text("name", 160);
      p.description = text("description", 900);
      p.longDescription = text("longDescription", 5000);
      c.edited = true;
      c.section = p.category = text("category", 80);
      c.brand = p.manufacturer = text("manufacturer", 100);
      if (c.staffOnly) {
        for (const [i, v] of c.variants.entries()) {
          v.air = pricing.parse(fields["air" + i]);
          v.casePrice = pricing.parse(fields["case" + i]);
        }
        p.price = Math.min(...c.variants.map((v) => v.air!));
      } else {
        const sale = z
          .enum(["single", "wholesale", "tiered", "request"])
          .parse(fields.sale);
        check(
          stock
            ? sale !== "tiered" && (stock !== "parcel" || sale !== "wholesale")
            : sale !== "request",
          "Invalid sale type for this listing.",
        );
        c.sale = sale;
        c.minimum =
          sale === "tiered" || sale === "wholesale"
            ? z.coerce.number().int().min(2).max(10000).parse(fields.moq)
            : undefined;
        if (c.airOnly) {
          check(
            sale === "single" || sale === "wholesale",
            "Choose single or wholesale pricing.",
          );
          for (const [i, v] of c.variants.entries()) {
            v.air = pricing.parse(fields["air" + i]);
            if (c.boxOnly) {
              v.casePrice = v.air;
              v.air = Math.round((v.casePrice * 100) / 6) / 100;
            } else v.casePrice = Math.round(v.air * 600) / 100;
          }
          p.price = Math.min(
            ...c.variants.map((v) => (c.boxOnly ? v.casePrice! : v.air!)),
          );
        } else if (stock) {
          if (sale === "request") Reflect.deleteProperty(p, "price");
          else p.price = pricing.parse(fields.price);
        } else {
          for (const [i, v] of c.variants.entries()) {
            for (const t of ["retail", "wholesale"] as const) {
              if (t === "retail" ? sale === "wholesale" : sale === "single")
                continue;
              v[t] = [
                pricing.parse(fields[t + i + "sea"]),
                pricing.parse(fields[t + i + "air"]),
              ];
            }
          }
          p.price = Math.min(
            ...c.variants.map(
              (v) => v[sale === "wholesale" ? "wholesale" : "retail"]![0],
            ),
          );
        }
      }
      const active = !c.staffOnly && fields.active === "on";
      await sql.query(
        "UPDATE freight.products SET active=$1,data=$2,version=version+1 WHERE id=$3",
        [active, p, id],
      );
      return "Listing updated.";
    }
    if (action === "catalogue-status") {
      requireAccess(admin);
      const result = await sql.query(
        "UPDATE freight.products SET active=$1,version=version+1 WHERE id=$2 AND version=$3 AND data ? 'catalogue' AND data#>>'{catalogue,staffOnly}' IS NULL",
        [fields.active === "on", id, version],
      );
      check(result.rowCount);
      return "Visibility saved.";
    }
    if (action === "product" || action === "method") {
      requireAccess(admin);
      const active = fields.active === "on";
      const product = action === "product";
      const data = product
        ? productSchema.parse({ ...fields, gallery: form.getAll("gallery") })
        : methodSchema.parse(fields);
      const params: unknown[] = [data, active];
      if (product)
        params.push(
          z.coerce.number().int().min(0).max(1000000).parse(fields.stock),
        );
      const table = product ? "freight.products" : "freight.payment_methods";
      const result = id
        ? await sql.query(
            "UPDATE " +
              table +
              " SET version=version+1,data=$1,active=$2" +
              (product ? ",stock=$3" : "") +
              " WHERE id=$" +
              (params.length + 1) +
              " AND version=$" +
              (params.length + 2) +
              (product ? " AND NOT (data ? 'catalogue')" : ""),
            [...params, id, version],
          )
        : await sql.query(
            "INSERT INTO " +
              table +
              (product
                ? "(data,active,stock) VALUES($1,$2,$3)"
                : "(data,active) VALUES($1,$2)"),
            params,
          );
      check(result.rowCount);
      return product ? "Listing saved." : "Payment method saved.";
    }
    if (action === "source" || action === "buy") {
      requireAccess(customer);
      let request;
      if (action === "source") {
        const items = form.getAll("name").map((name, i) => ({
          name,
          url: form.getAll("url")[i],
          quantity: form.getAll("quantity")[i],
          details: form.getAll("details")[i],
        }));
        request = sourceSchema.parse({ ...fields, items });
      } else {
        const { quantity, mode } = buySchema.parse(fields);
        const item = (
          await sql.query<Item>(
            "SELECT * FROM freight.products WHERE id=$1 AND version=$2 AND active AND (stock >= $3 OR data ? 'catalogue') FOR SHARE",
            [id, version, quantity],
          )
        ).rows[0];
        check(item, "Listing changed or unavailable. Refresh the marketplace.");
        const p = item.data;
        const minimum = p.catalogue
          ? pricingRule(p.catalogue).minimum
          : (p.moq ?? 1);
        check(quantity >= minimum, "Minimum order is " + minimum + " units.");
        if (p.catalogue?.stockType || p.catalogue?.furniture) {
          const whole =
            (p.catalogue.stockType ?? p.catalogue.furniture) === "parcel";
          const variant = p.catalogue.variants.find(
            (v) => v.code === fields.variant,
          );
          check(
            whole
              ? quantity === 1 && item.stock === 1
              : variant && quantity <= variant.remaining!,
            "The selected stock is unavailable.",
          );
          const code = whole ? "PARCEL" : variant!.code;
          const url = new URL(listingPath(item.id), siteOrigin(site));
          url.searchParams.set("variant", code);
          request = {
            origin: p.origin,
            mode,
            currency: "KES",
            notes: z.string().trim().min(1).max(120).parse(fields.notes),
            items: [
              {
                name: p.name,
                quantity,
                url: url.href,
                details: whole
                  ? "Full parcel · " +
                    p.pack +
                    " units · " +
                    p.catalogue.variants.length +
                    " stock codes"
                  : code + " · " + variant!.label + " · " + variant!.finish,
              },
            ],
            product: {
              id: item.id,
              stockCode: code,
              ...(p.price
                ? {
                    subtotal: (Math.round(p.price * 100) * quantity) / 100,
                    kes: {
                      goods: (Math.round(p.price * 100) * quantity) / 100,
                      total: (Math.round(p.price * 100) * quantity) / 100,
                      currency: "KES",
                    },
                  }
                : {}),
              lotId: p.catalogue.lotId ?? "halifax",
              pack: p.pack,
              quantity,
            },
          };
        } else if (p.catalogue) {
          const mix = quoteMix(
            p.catalogue,
            z
              .string()
              .max(3000)
              .transform((s) => JSON.parse(s))
              .parse(fields.mix),
            mode,
          );
          check(
            mix && mix.quantity === quantity,
            "Check the variant quantities and minimum order.",
          );
          const url = new URL(listingPath(item.id), siteOrigin(site));
          request = {
            origin: "United Kingdom",
            mode,
            currency: "KES",
            notes: z.string().trim().min(1).max(120).parse(fields.notes),
            items: mix.lines.map(({ variant, quantity, unit }) => ({
              name: p.name,
              quantity,
              url: url.href + "&variant=" + variant.code,
              details:
                variant.label +
                " · " +
                mix.tier +
                " · KES " +
                unit.toFixed(2) +
                " each including " +
                mode.toLowerCase() +
                " freight",
            })),
            product: {
              id: item.id,
              tier: mix.tier,
              pack: 1,
              quantity,
              subtotal: mix.total,
              kes: { goods: mix.total, total: mix.total, currency: "KES" },
            },
          };
        } else {
          const estimate = estimates(p, quantity, await lanes(sql)).find(
            (l) => l.mode === mode,
          );
          if (fields.rateRevision)
            check(
              estimate && estimate.revision === fields.rateRevision,
              "Shipping rates have changed. Refresh to see the updated estimate.",
            );
          const subtotal = (Math.round(p.price * 100) * quantity) / 100;
          const goods = await settleKes(sql, subtotal, productCurrency(p));
          const delivery =
            estimate &&
            (await settleKes(sql, estimate.shipping, estimate.currency));
          const kes = {
            ...goods,
            total:
              Math.round((goods.total + (delivery?.total ?? 0)) * 100) / 100,
            deliveryFx: delivery?.fx,
          };
          request = {
            mode,
            origin: p.origin ?? "United Kingdom",
            currency: "KES",
            notes: z
              .string()
              .trim()
              .max(500)
              .parse(fields.notes ?? ""),
            items: [
              {
                name: p.name,
                quantity,
                url: new URL(listingPath(item.id), siteOrigin(site)).href,
                details:
                  (p.kind === "Pallet"
                    ? p.pack + " units per pallet · "
                    : "Single item · ") + p.description,
              },
            ],
            product: {
              id: item.id,
              estimate,
              pack: p.pack,
              quantity,
              subtotal,
              kes: { ...kes, goods: goods.total },
            },
          };
        }
      }
      const result = await sql.query(
        "INSERT INTO freight.orders(owner,data) VALUES($1,$2) RETURNING id",
        [
          account.accountId,
          {
            ...request,
            site,
            status: "Requested",
            history: [
              {
                at: new Date().toISOString(),
                status: "Requested",
                note:
                  action === "buy"
                    ? "Marketplace sourcing request"
                    : "Sent for review",
              },
            ],
          },
        ],
      );
      await alertTeam(sql, result.rows[0].id, 1, "Requested", site);
      await queueCustomer(
        sql,
        account.accountId,
        "Order Requested",
        { site, ref: result.rows[0].id.slice(0, 8).toUpperCase() },
        "order:" + result.rows[0].id + ":1",
      );
      return (
        "Request " +
        result.rows[0].id.slice(0, 8).toUpperCase() +
        " submitted. Track it in My orders."
      );
    }
    const order = (
      await sql.query<Order & { owner: string }>(
        "SELECT data,owner FROM freight.orders WHERE id=$1 AND version=$2 AND (owner=$3 OR $4) FOR UPDATE",
        [id, version, account.accountId, operator],
      )
    ).rows[0];
    check(order);
    const d = order.data;
    const previous = d.status;
    const submitted = d.receipt;
    const note = z
      .string()
      .trim()
      .max(500)
      .parse(fields.note ?? "");
    if (action === "quote") {
      requireAccess(operator && previous === "Requested");
      const { terms, total, currency } = offerSchema.parse(fields);
      d.offer = { terms, ...(await settleKes(sql, total, currency)) };
      d.offer.gbp = await orderGbp(sql, d.offer);
      check(
        d.offer.gbp,
        "Check the GBP exchange rate and delivered total before sending this offer.",
      );
      d.status = "Quoted";
    } else if (action === "accept") {
      requireAccess(customer && previous === "Quoted");
      check(
        fields.termsVersion === termsVersion,
        "Review and accept the current terms before proceeding.",
      );
      d.acceptedTerms = termsVersion;
      if (d.product?.stockCode || d.product?.furnitureCode)
        await changeStock(sql, d.product, false);
      else if (d.product && !d.product.tier) {
        const result = await sql.query(
          "UPDATE freight.products SET stock=stock-$1,version=version+1 WHERE id=$2 AND active AND stock>=$1 AND data->>'name'=$3 AND (data->>'pack')::int=$4 AND COALESCE(data->>'origin','United Kingdom')=$5",
          [
            d.product.quantity,
            d.product.id,
            d.items[0].name,
            d.product.pack,
            d.origin,
          ],
        );
        check(
          result.rowCount,
          "This lot has changed or sold out. Contact staff before proceeding.",
        );
      }
      d.status = "Awaiting payment";
    } else if (action === "cancel") {
      requireAccess(
        (customer || operator) &&
          ["Requested", "Quoted", "Awaiting payment"].includes(previous),
      );
      if (
        previous === "Awaiting payment" &&
        (d.product?.stockCode || d.product?.furnitureCode)
      )
        await changeStock(sql, d.product, true);
      else if (previous === "Awaiting payment" && d.product && !d.product.tier)
        await sql.query(
          "UPDATE freight.products SET stock=stock+$1,version=version+1 WHERE id=$2",
          [d.product.quantity, d.product.id],
        );
      d.status = "Cancelled";
    } else if (action === "payment") {
      requireAccess(customer && previous === "Awaiting payment");
      const { method, reference } = receiptSchema.parse(fields);
      const m = (
        await sql.query<Payment>(
          "SELECT * FROM freight.payment_methods WHERE id=$1 AND active FOR SHARE",
          [method],
        )
      ).rows[0];
      const due = m && paymentDue(d.offer, m.data);
      check(
        due && fields["methodVersion-" + method] === String(m.version),
        "Payment details changed. Refresh and check the account before submitting your reference.",
      );
      d.receipt = {
        name: m.data.name,
        reference,
        methodId: m.id,
        methodVersion: m.version,
        provider: m.data.provider,
        account: m.data.account,
        ...due,
      };
      d.status = "Payment review";
    } else if (action === "reject") {
      requireAccess(admin && previous === "Payment review" && !!note);
      d.status = "Awaiting payment";
      delete d.receipt;
      if (d.offer && !d.offer.gbp) d.offer.gbp = await orderGbp(sql, d.offer);
    } else if (action === "next") {
      const index = steps.findIndex((s) => s === previous);
      requireAccess(
        (previous === "Payment review" ? admin : operator) &&
          index >= 3 &&
          index < steps.length - 1,
      );
      if (previous === "Payment review") {
        check(d.receipt && d.offer, "Missing payment details.");
        const clearedCents = Math.round(
          (d.receipt.total ?? d.offer.total) * 100,
        );
        check(
          matchesFullAmount(fields.cleared, clearedCents),
          "Enter the exact cleared total. Partial payments cannot be confirmed.",
        );
        await sql.query(
          "SELECT pg_advisory_xact_lock(hashtext(upper(trim($1::text))))",
          [d.receipt.reference],
        );
        const duplicate = await sql.query(
          "SELECT 1 FROM freight.orders WHERE data#>>'{receipt,clearedCents}' IS NOT NULL AND upper(trim(data#>>'{receipt,reference}'))=upper(trim($1::text))",
          [d.receipt.reference],
        );
        check(
          !duplicate.rowCount,
          "This transaction reference is already confirmed on another order.",
        );
        d.receipt.clearedCents = clearedCents;
        await sql.query(
          "INSERT INTO freight.audit(actor,role,action,entity,details) VALUES($1,$2,'Order payment reconciled',$3,$4)",
          [
            account.username,
            role,
            id,
            {
              currency: d.receipt.currency ?? d.offer.currency,
              clearedCents,
              methodId: d.receipt.methodId,
            },
          ],
        );
      }
      d.status = steps[index + 1];
      if (d.status === "Shipped")
        check(note, "Include the shipment tracking reference.");
    } else throw new CommerceError("Unknown action.");
    const paymentEvent =
      action === "payment"
        ? d.receipt
        : previous === "Payment review"
          ? submitted
          : undefined;
    const paymentNote =
      paymentEvent && d.offer
        ? [
            paymentEvent.name,
            money(
              paymentEvent.total ?? d.offer.total,
              paymentEvent.currency ?? d.offer.currency,
            ),
            "Ref " + paymentEvent.reference,
          ].join(" � ")
        : "";
    d.history.push({
      at: new Date().toISOString(),
      status: d.status,
      note: [paymentNote, note].filter(Boolean).join(" � "),
    });
    await sql.query(
      "UPDATE freight.orders SET data=$1,updated=now(),version=version+1 WHERE id=$2",
      [d, id],
    );
    if (customer || d.status === "Paid")
      await alertTeam(sql, id!, version + 1, d.status, d.site, d.receipt);
    await queueCustomer(
      sql,
      order.owner,
      action === "reject" ? "Payment correction" : "Order " + d.status,
      {
        site: d.site,
        ref: id!.slice(0, 8).toUpperCase(),
        total: d.receipt?.total ?? d.offer?.total,
        currency: d.receipt?.currency ?? d.offer?.currency,
        gbp:
          !d.receipt && d.status !== "Cancelled"
            ? d.offer?.gbp?.amount
            : undefined,
      },
      "order:" + id + ":" + (version + 1),
    );
    return "Updated to " + d.status + ".";
  });
}
