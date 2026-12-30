import "server-only";
import type { PoolClient } from "pg";
import { db } from "./operations";
import type { Fx, Lane, Settlement } from "./pricing";
export async function lanes(sql: Pick<PoolClient, "query"> = db()) {
  const { rows } =
    await sql.query(`SELECT o.market,o.name warehouse,r.mode,r.price FROM freight.rates r
 JOIN freight.warehouses o ON r.origin=o.id JOIN freight.warehouses d ON r.destination=d.id
 WHERE o.active AND d.active AND o.market IN ('United Kingdom','China') AND d.market='Kenya' AND r.mode IN ('Air','Sea') AND r.price ? 'currency' AND r.mode=ANY(o.allowed_modes) AND r.mode=ANY(d.allowed_modes) ORDER BY r.mode,r.id`);
  return rows.map(
    ({ market, warehouse, mode, price }) =>
      ({
        market,
        warehouse,
        mode,
        unit: price.unit,
        base: price.base ?? 0,
        basis: price.basis,
        currency: price.currency,
        revision: price.revision,
        minDays: price.minDays,
        maxDays: price.maxDays,
      }) as Lane,
  );
}
export async function fxRows() {
  return (
    await db().query<Fx>(
      "SELECT currency, rate::float8 AS rate,effective::text,version FROM freight.fx WHERE effective<=CURRENT_DATE ORDER BY currency",
    )
  ).rows;
}

// Use exact decimal arithmetic and the transaction's FX row. A later rate
// edit must never reprice a quote that has already been sent.
export async function settleKes(
  sql: PoolClient,
  amount: number,
  currency: string,
): Promise<Settlement> {
  if (currency === "KES") return { total: amount, currency: "KES" };
  const {
    rows: [row],
  } = await sql.query(
    `SELECT rate::float8 AS rate,effective::text AS effective,
      round($1::numeric * rate,2)::float8 AS total
     FROM freight.fx WHERE currency=$2 AND effective<=CURRENT_DATE FOR SHARE`,
    [amount, currency],
  );
  if (!row)
    throw new SettlementError(
      "A current " +
        currency +
        " to KES rate is required. Contact the team to update exchange rates.",
    );
  if (row.total <= 0 || !Number.isSafeInteger(Math.round(row.total * 100)))
    throw new SettlementError(
      "The converted amount is outside the supported KES range.",
    );
  return {
    total: row.total,
    currency: "KES",
    fx: { currency, amount, rate: row.rate, effective: row.effective },
  };
}
export class SettlementError extends Error {}

type Offer = NonNullable<import("./commerce").OrderData["offer"]>;

// The original GBP amount is authoritative. Never round-trip it through KES.
export async function orderGbp(sql: PoolClient, offer: Offer) {
  if (offer.currency !== "KES") return;
  if (offer.fx?.currency === "GBP") return offer.fx;
  const {
    rows: [row],
  } = await sql.query<NonNullable<Offer["gbp"]>>(
    `SELECT 'GBP' AS currency, rate::float8 AS rate,effective::text AS effective,
       round($1::numeric / rate,2)::float8 AS amount
     FROM freight.fx WHERE currency='GBP' AND effective<=CURRENT_DATE FOR SHARE`,
    [offer.total],
  );
  if (
    row &&
    row.amount > 0 &&
    Number.isSafeInteger(Math.round(row.amount * 100))
  )
    return row;
}

// Add a second payment option only to open offers. Keep their accepted KES totals.
export async function upgradeOpenOffers() {
  const sql = await db().connect();
  try {
    await sql.query("BEGIN");
    await sql.query("SET LOCAL deltex.actor='GBP payment options'");
    const { rows } = await sql.query<{
      id: string;
      offer: Offer;
    }>(`SELECT id,data->'offer' AS offer FROM freight.orders
      WHERE data->>'status' IN ('Quoted','Awaiting payment')
      AND data#>>'{offer,currency}'='KES' AND data#>'{offer,gbp}' IS NULL
      ORDER BY id FOR UPDATE`);
    for (const { id, offer } of rows) {
      const gbp = await orderGbp(sql, offer);
      if (gbp)
        await sql.query(
          "UPDATE freight.orders SET data=jsonb_set(data,'{offer,gbp}',$2::jsonb),version=version+1 WHERE id=$1",
          [id, gbp],
        );
    }
    await sql.query("COMMIT");
  } catch (error) {
    await sql.query("ROLLBACK");
    throw error;
  } finally {
    sql.release();
  }
}
