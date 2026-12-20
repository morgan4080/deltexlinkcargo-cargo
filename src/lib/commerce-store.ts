import "server-only";
import { lanes, settleKes } from "./pricing-store";
import { estimates, productCurrency } from "./pricing";
import { z } from "zod";
import { operation, type Account } from "./operations";
import {
  buySchema,
  listingPath,
  productSchema,
  sourceSchema,
  methodSchema,
  offerSchema,
  receiptSchema,
  steps,
  type Item,
  type Payment,
  type Order,
} from "./commerce";
export class CommerceError extends Error {}
function check(
  value: unknown,
  message = "This record changed. Refresh and try again.",
): asserts value {
  if (!value) throw new CommerceError(message);
}
export async function saveCommerce(account: Account, form: FormData) {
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
              (params.length + 2),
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
            "SELECT * FROM freight.products WHERE id=$1 AND version=$2 AND active AND stock >= $3 FOR SHARE",
            [id, version, quantity],
          )
        ).rows[0];
        check(item, "Listing changed or unavailable. Refresh the marketplace.");
        const p = item.data;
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
          total: Math.round((goods.total + (delivery?.total ?? 0)) * 100) / 100,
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
              url: new URL(
                listingPath(item.id),
                process.env.PORTAL_ORIGIN ||
                  (process.env.NODE_ENV === "production"
                    ? "https://deltexlinkcargo.com"
                    : "http://127.0.0.1:" + (process.env.PORT || "4173")),
              ).href,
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
      const result = await sql.query(
        "INSERT INTO freight.orders(owner,data) VALUES($1,$2) RETURNING id",
        [
          account.accountId,
          {
            ...request,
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
      return (
        "Request " +
        result.rows[0].id.slice(0, 8).toUpperCase() +
        " submitted. Track it in My orders."
      );
    }
    const order = (
      await sql.query<Order>(
        "SELECT data FROM freight.orders WHERE id=$1 AND version=$2 AND (owner=$3 OR $4) FOR UPDATE",
        [id, version, account.accountId, operator],
      )
    ).rows[0];
    check(order);
    const d = order.data;
    const previous = d.status;
    const note = z
      .string()
      .trim()
      .max(500)
      .parse(fields.note ?? "");
    if (action === "quote") {
      requireAccess(operator && previous === "Requested");
      const { terms, total, currency } = offerSchema.parse(fields);
      d.offer = { terms, ...(await settleKes(sql, total, currency)) };
      d.status = "Quoted";
    } else if (action === "accept") {
      requireAccess(customer && previous === "Quoted");
      if (d.product) {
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
      if (previous === "Awaiting payment" && d.product)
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
          "SELECT * FROM freight.payment_methods WHERE id=$1 AND active AND data->>'currency'=$2 FOR SHARE",
          [method, d.offer?.currency],
        )
      ).rows[0];
      check(m, "Choose an active payment method matching the quote currency.");
      d.receipt = { name: m.data.name, reference };
      d.status = "Payment review";
    } else if (action === "reject") {
      requireAccess(admin && previous === "Payment review" && !!note);
      d.status = "Awaiting payment";
      delete d.receipt;
    } else if (action === "next") {
      const index = steps.findIndex((s) => s === previous);
      requireAccess(
        (previous === "Payment review" ? admin : operator) &&
          index >= 3 &&
          index < steps.length - 1,
      );
      d.status = steps[index + 1];
      if (d.status === "Shipped")
        check(note, "Include the shipment tracking reference.");
    } else throw new CommerceError("Unknown action.");
    d.history.push({ at: new Date().toISOString(), status: d.status, note });
    await sql.query(
      "UPDATE freight.orders SET data=$1,updated=now(),version=version+1 WHERE id=$2",
      [d, id],
    );
    return "Updated to " + d.status + ".";
  });
}
