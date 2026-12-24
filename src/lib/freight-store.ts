import { warehouseAddress } from "./locations";
import { headers } from "next/headers";
import { siteFromHost } from "./site";
import { mailEnabled } from "./mail";
import "server-only";
import { settleKes } from "./pricing-store";
import { createHash, randomUUID } from "node:crypto";
import { db, operation, roleFor, type Account } from "./operations";
import { can, type Member } from "./permissions";
import { z } from "zod";
import { workspace } from "./access";
import {
  offerCurrency,
  type Desk,
  type Quote,
  type Rate,
  type Warehouse,
  actionSchema,
  calculate,
  matches,
  tariff,
  requestSchema,
  units,
  milestones,
  place,
  totals,
} from "./freight";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export async function receive(input: z.infer<typeof requestSchema>) {
  const { requestId, ...details } = input;
  const account = await workspace();
  const owner = account?.role === "authenticated" ? account.accountId : null;
  const ref = "DL-" + hash(requestId).slice(0, 14).toUpperCase();
  const code = owner ? null : requestId;
  const data = {
    ...details,
    site: siteFromHost((await headers()).get("host")),
    status: "Requested",
    history: [
      {
        title: "Request received",
        at: new Date().toISOString(),
        note: "Response due within two business hours.",
      },
    ],
  };
  return operation(account, async (sql) => {
    const result = await sql.query(
      `INSERT INTO freight.quotes(ref,owner,claim_hash,data) VALUES($1,$2,$3,$4)
 ON CONFLICT(ref) DO NOTHING`,
      [ref, owner, code ? hash(code) : null, data],
    );
    if (!result.rowCount) {
      const same = await sql.query(
        "SELECT 1 FROM freight.quotes WHERE ref=$1 AND owner IS NOT DISTINCT FROM $2 AND data @> $3::jsonb",
        [ref, owner, details],
      );
      if (!same.rowCount) throw Error("Request already recorded");
    }
    const queued = await sql.query(
      "SELECT 1 FROM freight.mail WHERE id=$1 AND NOT suppressed",
      [ref + ":1"],
    );
    return { ref, code, created: !!result.rowCount, queued: !!queued.rowCount };
  });
}
const rateSQL = "SELECT id,origin,destination,mode,price FROM freight.rates";
async function network(
  sql: Pick<ReturnType<typeof db>, "query"> = db(),
  prices = true,
) {
  const warehouses = (
    await sql.query<Warehouse>(
      "SELECT * FROM freight.warehouses WHERE market IN ('United Kingdom','China','Kenya') AND name NOT LIKE '%(Demo)' ORDER BY market,name",
    )
  ).rows;
  const rates = !prices
    ? []
    : (await sql.query(rateSQL + " ORDER BY mode")).rows.map(
        ({ price, ...lane }) => ({ ...lane, ...price }) as Rate,
      );
  return {
    warehouses,
    rates: rates.filter((r) => !!r.currency && matches(r, warehouses)),
  };
}
type Row = {
  ref: string;
  version: number;
  data: Omit<Quote, "ref" | "version">;
};
export async function loadDesk(account: Account): Promise<Desk> {
  const staff = account.role === "staff";
  const role = await roleFor(account);
  const rows =
    staff && !can(role, "read")
      ? []
      : (
          await db().query<Row>(
            "SELECT ref,version,data FROM freight.quotes WHERE ($1::boolean OR owner=$2) AND ($3::boolean OR data->>'status' IN ('Confirmed','Completed')) ORDER BY updated DESC",
            [staff, account.accountId, role !== "warehouse"],
          )
        ).rows;
  const members = can(role, "assign")
    ? (
        await db().query<Member>(
          "SELECT i.account,i.username,coalesce(a.role,'pending') role FROM freight.identities i LEFT JOIN freight.staff_access a USING(account) WHERE i.kind='staff' ORDER BY i.username",
        )
      ).rows
    : [];
  const queues = can(role, "audit")
    ? (
        await db().query(
          "SELECT count(*) FILTER (WHERE sent IS NULL)::int pending,count(*) FILTER(WHERE attempts>=6 AND sent IS NULL)::int failed,count(sent)::int sent FROM freight.mail WHERE NOT suppressed",
        )
      ).rows[0]
    : null;
  return {
    role,
    members,
    queues: queues
      ? {
          ...queues,
          enabled: mailEnabled(),
        }
      : null,
    payments: staff
      ? []
      : (
          await db().query(
            "SELECT data FROM freight.payment_methods WHERE active AND data->>'currency'=ANY($1::text[])",
            [
              rows
                .filter((r) =>
                  ["Confirmed", "Completed"].includes(r.data.status),
                )
                .map((r) => offerCurrency(r.data.offer)),
            ],
          )
        ).rows.map((r) => r.data),
    quotes: rows.map(({ data, ...row }) => ({ ...data, ...row })),
    ...(can(role, "warehouse") || can(role, "rate")
      ? await network(db(), can(role, "rate"))
      : { warehouses: [], rates: [] }),
  };
}
export class DeskError extends Error {}
function check(
  condition: unknown,
  message = "This action is unavailable. Refresh the page and try again.",
): asserts condition {
  if (!condition) throw new DeskError(message);
}
export async function change(account: Account, form: FormData) {
  const fields = Object.fromEntries(form);
  const input = actionSchema.safeParse(
    fields.action === "rate" ? { action: "rate", rate: fields } : fields,
  );
  check(
    input.success,
    "Check the required fields, amounts and route. Use different warehouses.",
  );
  const a = input.data;
  const staff = account.role === "staff";
  return operation(account, async (sql, role) => {
    if (staff) {
      const capability = {
        warehouse: "warehouse",
        "warehouse-address": "warehouse",
        availability: "warehouse",
        rate: "rate",
        offer: "offer",
        cancel: "cancel",
        advance: "advance",
        assign: "assign",
      } as const;
      check(
        a.action in capability &&
          can(role, capability[a.action as keyof typeof capability]),
        "You do not have permission to perform this action.",
      );
    } else
      check(
        ["confirm", "decline", "cancel", "claim"].includes(a.action),
        "This action requires staff access.",
      );
    if (a.action === "assign") {
      check(
        a.account !== account.accountId,
        "You cannot change your own access.",
      );
      await sql.query("SELECT set_config('deltex.reason',$1,true)", [a.reason]);
      const result = await sql.query(
        "INSERT INTO freight.staff_access(account,role) SELECT account,$2 FROM freight.identities WHERE account=$1 AND kind='staff' ON CONFLICT(account) DO UPDATE SET role=excluded.role WHERE freight.staff_access.role<>excluded.role",
        [a.account, a.role],
      );
      check(
        result.rowCount,
        "Choose a different role for an active staff account.",
      );
      return "Staff access updated.";
    }
    if (a.action === "claim") {
      check(!staff);
      const result = await sql.query(
        "UPDATE freight.quotes SET owner=$1,claim_hash=NULL,version=version+1 WHERE claim_hash=$2 AND owner IS NULL",
        [account.accountId, hash(a.code)],
      );
      check(result.rowCount, "This private code is invalid or already used.");
      return "Request added to your portal.";
    }
    if (a.action === "warehouse" || a.action === "warehouse-address") {
      a.address = warehouseAddress(a.address, a.instructions);
    }
    if (a.action === "warehouse") {
      check(staff);
      const result = await sql.query(
        "INSERT INTO freight.warehouses(name,market,address,allowed_modes) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
        [
          a.name,
          a.market,
          a.address,
          a.accepts === "Both" ? ["Air", "Sea"] : [a.accepts],
        ],
      );
      check(result.rowCount, "This warehouse already exists in that market.");
      return "Warehouse added.";
    }
    if (a.action === "warehouse-address") {
      check(staff);
      const result = await sql.query(
        "UPDATE freight.warehouses SET address=$1 WHERE id=$2 AND replace(address,chr(13),'')=$3 AND market IN ('United Kingdom','China','Kenya') AND name NOT LIKE '%(Demo)'",
        [a.address, a.id, a.previous.replaceAll("\r", "")],
      );
      check(
        result.rowCount,
        "This address changed. Refresh and review the current address before saving.",
      );
      return "Address updated.";
    }
    if (a.action === "availability") {
      check(staff);
      await sql.query("UPDATE freight.warehouses SET active=$1 WHERE id=$2", [
        a.active === "true",
        a.id,
      ]);
      return "Warehouse availability updated.";
    }
    if (a.action === "rate") {
      check(staff);
      const { origin, destination, mode, unit } = a.rate;
      const { warehouses } = await network(sql, false);
      check(
        matches(a.rate, warehouses),
        "Select an eligible UK or China origin and a Kenya destination.",
      );
      const price = {
        unit,
        minDays: a.rate.minDays,
        maxDays: a.rate.maxDays,
        base: 0,
        ...tariff(warehouses.find((w) => w.id === origin)!.market, mode),
        revision: randomUUID(),
      };
      const result = await sql.query(
        `INSERT INTO freight.rates(origin,destination,mode,price)
 SELECT $1,$2,$3,$4 WHERE (SELECT count(*) FROM freight.warehouses WHERE active AND id IN ($1,$2))=2
 ON CONFLICT(origin,destination,mode) DO UPDATE SET price=excluded.price`,
        [origin, destination, mode, price],
      );
      check(result.rowCount, "Choose two active warehouses.");
      return "Rate saved for future quotes.";
    }
    const { ref, version } = z
      .object({ ref: z.string(), version: z.coerce.number().int() })
      .parse(fields);
    const { rows } = await sql.query<Row>(
      "SELECT data FROM freight.quotes WHERE ref=$1 AND version=$2 AND ($3::boolean OR owner=$4)",
      [ref, version, staff, account.accountId],
    );
    const q = rows[0]?.data;
    check(q);
    const event = (title: string, note = "", step?: number) =>
      q.history.push({ title, note, step, at: new Date().toISOString() });
    const steps = milestones(q.cargo.mode);
    const freight = q.cargo.mode in units;
    switch (a.action) {
      case "offer": {
        check(staff && q.status === "Requested");
        const { terms, transit } = a;
        if (freight) {
          const { rates, warehouses } = await network(sql);
          const rate = rates.find(
            (r) =>
              r.revision === a.revision &&
              r.mode === q.cargo.mode &&
              matches(r, warehouses, q.cargo.origin) &&
              q.cargo.destination === "Kenya",
          );
          check(rate, "Choose a current route rate.");
          const label = (id: string) => {
            const w = warehouses.find((w) => w.id === id && w.active);
            check(w, "A warehouse is inactive. Select a different route.");
            return place(w) + " · " + w.address;
          };
          const calculation = calculate(q.cargo, rate);
          check(
            calculation.total <= 1e9 && totals(q.cargo).pieces > 0,
            "Review cargo and rate before quoting.",
          );
          q.offer = {
            terms,
            transit,
            from: label(rate.origin),
            to: label(rate.destination),
            originCode: a.originCode,
            destinationCode: a.destinationCode,
            calculation,
            ...(await settleKes(sql, calculation.total, calculation.currency)),
          };
        } else {
          check(a.total, "Enter a fixed fee.");
          q.offer = { terms, transit, total: a.total, currency: "KES" };
        }
        q.status = "Quoted";
        event("Quote issued", transit);
        break;
      }
      case "cancel":
        check(q.status === "Requested" || q.status === "Quoted");
        q.status = "Cancelled";
        event(staff ? "Cancelled by staff" : "Cancelled by customer");
        break;
      case "decline":
        check(!staff && q.status === "Quoted");
        q.status = "Declined";
        event("Customer declined");
        break;
      case "confirm":
        check(!staff && q.status === "Quoted" && q.offer);
        q.status = "Confirmed";
        q.tracking = { step: 0 };
        event("Customer confirmed");
        event(steps[0], "", 0);
        break;
      case "advance": {
        check(staff && q.status === "Confirmed" && q.tracking);
        const step = q.tracking.step + 1;
        check(steps[step]);
        if (freight && !q.tracking.number) {
          check(a.number, "Enter the carrier document reference.");
          q.tracking.number = a.number;
        }
        if (a.leg) q.tracking.leg = a.leg;
        q.tracking.step = step;
        if (step === steps.length - 1) q.status = "Completed";
        event(steps[step], [a.note, a.leg].filter(Boolean).join(" · "), step);
        const recorded = q.history.at(-1)!;
        recorded.station = a.station;
        recorded.leg = q.tracking.leg;
        break;
      }
    }
    const saved = await sql.query(
      "UPDATE freight.quotes SET data=$1,version=version+1,updated=now() WHERE ref=$2 AND version=$3",
      [q, ref, version],
    );
    check(saved.rowCount, "This record changed. Refresh before continuing.");
    return q.history.at(-1)!.title + ".";
  });
}
