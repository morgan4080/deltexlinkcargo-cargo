import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { importStock } from "./import-stock.mjs";

const stock = JSON.parse(
  readFileSync(new URL("./dunelm.json", import.meta.url), "utf8"),
);
const groups = new Map();
const variants = stock.map((row) => {
  assert(
    existsSync("public" + row.image) &&
      Number.isInteger(row.quantity) &&
      row.quantity > 0,
  );
  const variant = { ...row, collection: "Dunelm", remaining: row.quantity };
  if (!groups.has(row.label)) groups.set(row.label, []);
  groups.get(row.label).push(variant);
  return variant;
});
const sum = (items) => items.reduce((n, x) => n + x.quantity, 0);
assert.equal(sum(variants), 593);
assert.equal(new Set(variants.map((v) => v.code)).size, 13);
assert.equal(groups.size, 9);
const title = "Dunelm furniture · Complete overstock parcel";
const records = [[title, variants], ...groups].map(([label, items]) => {
  const parcel = label === title;
  const hash = createHash("sha256")
    .update("dunelm/" + (parcel ? "parcel" : items[0].code))
    .digest("hex");
  const id =
    hash.slice(0, 12) + "5" + hash.slice(13, 16) + "8" + hash.slice(17, 32);
  const description = parcel
    ? "593 brand-new pieces across 13 stock lines, including armchairs, dining chairs, sofas and footstools."
    : "Brand-new overstock · " + items.map((v) => v.finish).join(" / ");
  const longDescription = parcel
    ? "The lot includes 353 armchairs, 139 dining chairs, 2 sofas, 6 sofa beds and 93 footstools. Browse the individual colours and sizes below."
    : "Brand-new Dunelm furniture from UK overstock. Choose the quantity you need and request a delivered price in KES. We can confirm measurements and packing details before you order.";
  const data = {
    name: parcel ? title : "Dunelm " + label,
    category: "Furniture",
    origin: "United Kingdom",
    kind: parcel ? "Pallet" : "Single",
    pack: parcel ? sum(items) : 1,
    image: items[0].image,
    description,
    longDescription,
    catalogue: {
      section: "Furniture",
      brand: "Dunelm",
      stockType: parcel ? "parcel" : "piece",
      lotId: "dunelm",
      variants: items,
    },
  };
  return { id, data, stock: parcel ? 1 : sum(items) };
});
await importStock(records, "Dunelm stock import");
