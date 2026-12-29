import "server-only";
import { z } from "zod";
import { operation, db } from "./operations";
const feed = z.array(
  z.object({
    date: z.iso.date(),
    base: z.literal("KES"),
    quote: z.string().regex(/^[A-Z]{3}$/),
    rate: z.number().positive().finite(),
  }),
);
export async function refreshFx() {
  return operation(null, async (sql) => {
    const due = await sql.query(
      "SELECT 1 FROM freight.fx_schedule WHERE next_run<=now() FOR UPDATE SKIP LOCKED",
    );
    if (!due.rowCount) return "idle";
    await sql.query("SAVEPOINT rates");
    try {
      const { rows } = await sql.query<{
        currency: string;
        version: string;
        effective: string;
      }>(
        "SELECT currency,version,effective::text FROM freight.fx ORDER BY currency",
      );
      const currencies = rows.map((r) => r.currency);
      if (!rows.length) throw Error("No currencies");
      const response = await fetch(
        "https://api.frankfurter.dev/v2/rates?base=KES&quotes=" +
          currencies.join(","),
        {
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!response.ok) throw Error("Rate provider unavailable");
      const records = feed.parse(await response.json());
      if (records.length !== rows.length) throw Error("Incomplete feed");
      await sql.query(
        "SELECT set_config('deltex.actor','Frankfurter',true),set_config('deltex.role','system',true)",
      );
      for (const row of rows) {
        const found = records.find((r) => r.quote === row.currency);
        if (!found) throw Error("Missing rate");
        const updated = await sql.query(
          `UPDATE freight.fx SET rate=round(1/$1::numeric,8),effective=$2::date,version=gen_random_uuid()
    WHERE currency=$3 AND version=$4 AND $2::date BETWEEN (now() AT TIME ZONE 'UTC')::date-7 AND (now() AT TIME ZONE 'UTC')::date
    AND $2::date>=effective AND (1/$1::numeric) BETWEEN rate*0.75 AND rate*1.25`,
          [found.rate, found.date, row.currency, row.version],
        );
        if (!updated.rowCount) throw Error("Review rate");
      }
      await sql.query(
        "UPDATE freight.fx_schedule SET last_success=now(),last_attempt=now(),next_run=now()+interval '14 days',failure=NULL",
      );
      return "updated";
    } catch {
      await sql.query("ROLLBACK TO SAVEPOINT rates");
      await sql.query(
        "UPDATE freight.fx_schedule SET last_attempt=now(),next_run=now()+interval '1 hour',failure='Refresh paused. Check provider availability, dates, coverage and changes above 25%. Existing rates retained.'",
      );
      return "retry";
    }
  });
}
export async function scheduleInfo() {
  return (
    await db().query(
      "SELECT next_run,last_success,failure FROM freight.fx_schedule",
    )
  ).rows[0];
}
export function startFx() {
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.FX_REFRESH !== "true"
  )
    return;
  const scope = globalThis as typeof globalThis & { fxStarted?: boolean };
  if (scope.fxStarted) return;
  scope.fxStarted = true;
  const tick = async () => {
    try {
      if ((await refreshFx()) === "retry")
        console.error("FX refresh deferred for review");
    } catch {
      console.error("FX schedule unavailable");
    } finally {
      setTimeout(tick, 15 * 60 * 1000).unref();
    }
  };
  void tick();
}
