import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { Pool } from "pg";
import { z } from "zod";
import { workspace } from "./access";
import {
  type Desk,
  type Quote,
  type Rate,
  type Warehouse,
  actionSchema,
  calculate,
  requestSchema,
  units,
  milestones,
  place,
  totals,
} from "./freight";
type Account = NonNullable<Awaited<ReturnType<typeof workspace>>>;
const scope = globalThis as typeof globalThis & { freightPool?: Pool };
function db() {
  const connectionString = process.env.FREIGHT_DATABASE_URL;
  if (!connectionString) throw Error("Missing freight database");
  return (scope.freightPool ??= new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 4000,
    statement_timeout: 7000,
  }));
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export async function receive(input: z.infer<typeof requestSchema>) {
  const { requestId, ...details } = input;
  const account = await workspace();
  const owner = account?.role === "authenticated" ? account.accountId : null;
  const ref = "DL-" + hash(requestId).slice(0, 14).toUpperCase();
  const code = owner ? null : requestId;
  const data = {
    ...details,
    status: "Requested",
    history: [
      {
        title: "Request received",
        at: new Date().toISOString(),
        note: "Response due within two business hours.",
      },
    ],
  };
  const result = await db().query(
    `INSERT INTO freight.quotes(ref,owner,claim_hash,data) VALUES($1,$2,$3,$4)
 ON CONFLICT(ref) DO NOTHING`,
    [ref, owner, code ? hash(code) : null, data],
  );
  if (!result.rowCount) {
    const same = await db().query(
      "SELECT 1 FROM freight.quotes WHERE ref=$1 AND owner IS NOT DISTINCT FROM $2 AND data @> $3::jsonb",
      [ref, owner, details],
    );
    if (!same.rowCount) throw Error("Request already recorded");
  }
  return { ref, code };
}
const rateSQL = "SELECT id,origin,destination,mode,price FROM freight.rates";
async function network() {
  const warehouses = (
    await db().query<Warehouse>(
      "SELECT * FROM freight.warehouses ORDER BY market,name",
    )
  ).rows;
  const rates = (await db().query(rateSQL + " ORDER BY mode")).rows.map(
    ({ price, ...lane }) => ({ ...lane, ...price }) as Rate,
  );
  return { warehouses, rates };
}
type Row = {
  ref: string;
  version: number;
  data: Omit<Quote, "ref" | "version">;
};
export async function loadDesk(account: Account): Promise<Desk> {
  const staff = account.role === "staff";
  const rows = await db().query<Row>(
    "SELECT ref,version,data FROM freight.quotes WHERE ($1::boolean OR owner=$2) ORDER BY updated DESC",
    [staff, account.accountId],
  );
  return {
    quotes: rows.rows.map(({ data, ...row }) => ({ ...data, ...row })),
    ...(staff ? await network() : { warehouses: [], rates: [] }),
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
  const sql = db();
  if (a.action === "claim") {
    check(!staff);
    const result = await sql.query(
      "UPDATE freight.quotes SET owner=$1,claim_hash=NULL,version=version+1 WHERE claim_hash=$2 AND owner IS NULL",
      [account.accountId, hash(a.code)],
    );
    check(result.rowCount, "This private code is invalid or already used.");
    return "Request added to your portal.";
  }
  if (a.action === "warehouse") {
    check(staff);
    const result = await sql.query(
      "INSERT INTO freight.warehouses(name,market,address) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
      [a.name, a.market, a.address],
    );
    check(result.rowCount, "This warehouse already exists in that market.");
    return "Warehouse added.";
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
    const { origin, destination, mode, unit, base, km } = a.rate;
    const price = {
      unit,
      base: mode === "Road" || mode === "Specialist" ? base : 0,
      km: mode === "Road" ? km : undefined,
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
        const { rates, warehouses } = await network();
        const rate = rates.find(
          (r) => r.revision === a.revision && r.mode === q.cargo.mode,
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
          total: calculation.total,
        };
      } else {
        check(a.total, "Enter a fixed fee.");
        q.offer = { terms, transit, total: a.total };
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
}
