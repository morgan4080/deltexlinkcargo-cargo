import { readFileSync, existsSync } from "node:fs";
import pg from "pg";
const url = new URL(process.env.FREIGHT_DATABASE_URL);
if (url.hostname !== "127.0.0.1" || url.pathname !== "/deltex_cms")
  throw Error("Local development only");
const { warehouses, methods } = JSON.parse(
  readFileSync(
    existsSync(".env.link-data.json")
      ? ".env.link-data.json"
      : "scripts/link-data.example.json",
    "utf8",
  ),
);
const client = new pg.Client({ connectionString: url.href });
await client.connect();
try {
  await client.query("BEGIN");
  const ids = [];
  for (const [market, name, address, allowed] of warehouses) {
    await client.query(
      "INSERT INTO freight.warehouses(market,name,address,allowed_modes) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [market, name, address, allowed],
    );
    ids.push(
      (
        await client.query(
          "SELECT id FROM freight.warehouses WHERE market=$1 AND name=$2",
          [market, name],
        )
      ).rows[0].id,
    );
  }
  for (const [index, mode, unit, currency, basis] of [
    [0, "Air", 7.99, "GBP", "kg"],
    [0, "Sea", 2.5, "GBP", "kg"],
    [1, "Sea", 66000, "KES", "CBM"],
    [2, "Sea", 66000, "KES", "CBM"],
    [3, "Air", 15, "USD", "kg"],
  ]) {
    await client.query(
      "INSERT INTO freight.rates(origin,destination,mode,price) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [
        ids[index],
        ids[4],
        mode,
        { unit, currency, basis, revision: crypto.randomUUID(), base: 0 },
      ],
    );
  }
  for (const [i, method] of methods.entries())
    await client.query(
      "INSERT INTO freight.payment_methods(id,data) VALUES ($1,$2) ON CONFLICT DO NOTHING",
      ["ae88495d-9b58-4307-93d7-0ab3c9af7ce" + i, method],
    );
  await client.query(
    "UPDATE freight.rates SET price=price || CASE WHEN mode='Air' THEN '{\"minDays\":5,\"maxDays\":10}'::jsonb ELSE '{\"minDays\":35,\"maxDays\":55}'::jsonb END WHERE origin=$1 AND destination=$2 AND mode IN ('Air','Sea') AND NOT(price ? 'minDays')",
    [ids[0], ids[4]],
  );
  // Central Bank of Kenya indicative rates, 1 Dec 2026. Never replace an administrator edit.
  await client.query(
    "INSERT INTO freight.fx(currency,rate,effective) VALUES ('GBP',169.64,'2026-12-01'),('USD',130.11,'2026-12-01'),('EUR',141.76,'2026-12-01'),('CNY',19.52,'2026-12-01') ON CONFLICT DO NOTHING",
  );
  await client.query("COMMIT");
} finally {
  await client.end();
}
