import assert from "node:assert/strict";
import pg from "pg";
export async function importStock(records, actor) {
  if (!process.argv.includes("--check")) {
    const url = catalogueDatabase();
    const client = new pg.Client({ connectionString: url.href });
    await client.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('deltex.actor',$1,true)", [actor]);
      for (const r of records)
        await client.query(
          "INSERT INTO freight.products(id,data,active,stock) VALUES($1,$2,true,$3) ON CONFLICT(id) DO NOTHING",
          [r.id, r.data, r.stock],
        );
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      await client.end();
    }
  }
  console.log(
    records.length,
    "listings including one complete parcel",
    records[0].id,
  );
}

export function catalogueDatabase() {
  const url = new URL(process.env.FREIGHT_DATABASE_URL);
  const production = process.argv.includes("--production-deltexlinkcargo");
  assert(
    url.hostname === "127.0.0.1" &&
      url.username === "deltex_freight_app" &&
      url.pathname === (production ? "/deltexlinkcargo" : "/deltex_cms"),
    "Unexpected catalogue target",
  );
  return url;
}
