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
    [0, "Air", 8, "GBP", "kg"],
    [0, "Sea", 3, "GBP", "kg"],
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
  for (const [i, [name, kind, price, pack, description]] of [
    [
      "Cordless drill kit",
      "Single",
      69,
      1,
      "18V drill with a charger and carry case. UK plug.",
    ],
    [
      "Kitchenware assortment",
      "Pallet",
      480,
      40,
      "Mixed cookware and utensils. Request the packing list before confirming.",
    ],
    [
      "Oak bedside table",
      "Single",
      85,
      1,
      "Flat-packed side table with a drawer and shelf.",
    ],
    [
      "Office furniture lot",
      "Pallet",
      720,
      12,
      "Flat-packed office chairs in assorted finishes.",
    ],
  ].entries())
    await client.query(
      "INSERT INTO freight.products(id,stock,active,data) VALUES ($1,$2,true,$3) ON CONFLICT DO NOTHING",
      [
        "9ad89207-e662-42da-9c4d-8458070a671" + i,
        kind === "Single" ? 10 : 3,
        { name, kind, price, pack, description, image: "", sample: true },
      ],
    );
  const packaging = [
    [
      "drill",
      3.4,
      40,
      32,
      12,
      "A compact cordless drill for home repairs and assembly work. The 18V drill, charging cradle and carry case ship together. The charger has a UK plug. Battery acceptance must be confirmed before air dispatch.",
    ],
    [
      "cookware",
      72,
      120,
      80,
      95,
      "One mixed lot of 40 kitchen items, including cookware and utensils. The assortment is intended for retail or hospitality buyers. Ask for the current packing list to confirm individual quantities and finishes.",
    ],
    [
      "oak",
      12,
      62,
      46,
      19,
      "A compact bedside table with an oak finish, a drawer and a lower shelf for books. Supplied flat-packed for assembly at the destination. The dimensions shown are for the shipping carton.",
    ],
    [
      "chairs",
      168,
      120,
      100,
      165,
      "A wholesale lot of 12 flat-packed office chairs for workspaces or resale. Each pallet is sold as one lot. Finishes may vary across the set. Request the packing list before accepting the quote to confirm the exact mix and assembly requirements.",
    ],
  ];
  for (const [
    i,
    [image, weight, length, width, height, longDescription],
  ] of packaging.entries()) {
    await client.query(
      "UPDATE freight.products SET data=$1::jsonb || (data-'image'),version=version+1 WHERE id=$2 AND data->>'sample'='true' AND NOT(data ? 'weight')",
      [
        {
          gallery: ["/products/" + image + ".webp"],
          weight,
          length,
          width,
          height,
          longDescription,
          estimated: true,
        },
        "9ad89207-e662-42da-9c4d-8458070a671" + i,
      ],
    );
  }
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
