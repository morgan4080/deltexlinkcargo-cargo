import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { importStock } from "./import-stock.mjs";

const stock = JSON.parse(
  readFileSync(new URL("./boards.json", import.meta.url), "utf8"),
);
const sum = (vs) => vs.reduce((n, v) => n + v.quantity, 0);
assert.equal(new Set(stock.map((x) => x.code)).size, 61);
assert.equal(sum(stock.filter((x) => x.brand === "Bushboard")), 701);
assert.equal(sum(stock.filter((x) => x.brand === "Wilsonart Shore")), 446);
const section = "Bathroom wall panels";
const groups = new Map();
const pieces = stock.map(
  ({ code, spec, quantity, brand, decor, generated, image }) => {
    assert(
      existsSync("public" + image) &&
        Number.isInteger(quantity) &&
        quantity > 0,
    );
    const variant = {
      code,
      quantity,
      remaining: quantity,
      image,
      generated,
      collection: brand,
      label: decor,
      finish: spec,
    };
    const name = brand + " · " + decor;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(variant);
    return variant;
  },
);
assert.equal(groups.size, 42);
const title = "Bushboard & Wilsonart Shore · Complete wet board parcel";
const records = [[title, pieces], ...groups].map(([name, variants]) => {
  const parcel = name === title;
  const hash = createHash("sha256")
    .update("shower-boards/" + (parcel ? "parcel" : variants[0].code))
    .digest("hex");
  const id =
    hash.slice(0, 12) + "5" + hash.slice(13, 16) + "8" + hash.slice(17, 32);
  const v = parcel ? pieces.find((x) => x.code === "812003") : variants[0];
  const data = {
    name,
    category: section,
    origin: "United Kingdom",
    kind: parcel ? "Pallet" : "Single",
    pack: parcel ? sum(pieces) : 1,
    image: v.image,
    description: parcel
      ? "1,147 bathroom wall panels in 42 finishes. One complete lot."
      : variants.length === 1
        ? "Shower wall panel · " + v.finish
        : "Shower wall panels · " +
          variants.length +
          " specifications available",
    longDescription:
      "An alternative to tiles for bathroom walls. Match the part number, panel size and edge profile to your installation. Swatches are illustrative. Ask us to confirm the finish, availability and compatibility before purchase.",
    catalogue: {
      section,
      stockType: parcel ? "parcel" : "piece",
      lotId: "shower-boards",
      brand: parcel ? "Bushboard & Wilsonart Shore" : v.collection,
      variants,
    },
  };
  return { id, data, stock: parcel ? 1 : sum(variants) };
});
await importStock(records, "Shower board stock import");
