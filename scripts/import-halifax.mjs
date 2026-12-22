import { catalogueDatabase } from "./import-stock.mjs";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import pg from "pg";

const stock = JSON.parse(
  readFileSync(new URL("./halifax.json", import.meta.url), "utf8"),
);
const sum = (vs) => vs.reduce((a, v) => a + v.quantity, 0);
assert.equal(new Set(stock.map((v) => v.code)).size, 57);
assert.equal(sum(stock), 265);
const groups = new Map();
const pieces = stock.map(({ group, ...row }) => {
  const image = "/products/halifax/" + row.code + ".jpg";
  assert(
    existsSync("public" + image) &&
      Number.isInteger(row.quantity) &&
      row.quantity > 0,
  );
  const v = { ...row, image, remaining: row.quantity };
  if (!groups.has(group)) groups.set(group, []);
  groups.get(group).push(v);
  return v;
});
const title = "Halifax & Provence · Complete furniture parcel";
const records = [[title, pieces], ...groups].map(([name, variants]) => {
  const parcel = name === title;
  const key = parcel ? "parcel" : variants[0].code;
  const hex = createHash("sha256")
    .update("halifax-stock/" + key)
    .digest("hex");
  const id =
    hex.slice(0, 12) + "5" + hex.slice(13, 16) + "8" + hex.slice(17, 32);
  const data = {
    name,
    origin: "United Kingdom",
    category: "Furniture",
    kind: parcel ? "Pallet" : "Single",
    pack: parcel ? sum(pieces) : 1,
    image: parcel
      ? pieces.find((v) => v.code === "BCA599").image
      : variants[0].image,
    description: parcel
      ? "All 265 pieces across four collections, offered together as one lot."
      : variants.length === 1
        ? variants[0].label
        : variants.length +
          " designs in kiln-dried mahogany with a white satin finish.",
    longDescription:
      "The supplier describes kiln-dried solid mahogany construction, with other timbers used where needed. The range features traditional joinery and comes fully assembled.",
    catalogue: {
      section: "Furniture",
      brand: "UK range",
      furniture: parcel ? "parcel" : "piece",
      variants,
    },
  };
  return { id, data, stock: parcel ? 1 : sum(variants) };
});
if (!process.argv.includes("--check")) {
  const url = catalogueDatabase();
  const client = new pg.Client({ connectionString: url.href });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL deltex.actor='Halifax stock import'");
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
