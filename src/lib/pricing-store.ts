import "server-only";
import type { PoolClient } from "pg";
import { db } from "./operations";
import type { Fx, Lane } from "./pricing";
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
      "SELECT currency, rate::float8 AS rate,effective::text,version FROM freight.fx ORDER BY currency",
    )
  ).rows;
}
