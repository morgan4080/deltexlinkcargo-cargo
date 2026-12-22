import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { importStock } from "./import-stock.mjs";
const stock = JSON.parse(
  readFileSync(new URL("./taps.json", import.meta.url), "utf8"),
);
const groups = new Map();
const variants = stock.map(({ code, quantity, model, finish }) => {
  const image = "/products/taps/" + code + ".webp";
  assert(
    existsSync("public" + image) && Number.isInteger(quantity) && quantity > 0,
  );
  const variant = {
    code,
    quantity,
    remaining: quantity,
    label: model,
    finish,
    image,
    collection: code === "AB2450" ? "Bathroom accessories" : "Kitchen taps",
  };
  if (!groups.has(model)) groups.set(model, []);
  groups.get(model).push(variant);
  return variant;
});
const count = (vs) => vs.reduce((n, v) => n + v.quantity, 0);
assert.equal(new Set(variants.map((v) => v.code)).size, 19);
assert.equal(count(variants), 638);
assert.equal(groups.size, 17);
assert.equal(count(groups.get("Lamona pillar taps (pair)")), 8);
assert.equal(count(groups.get("Square shower arm")), 2);
const title = "Premium kitchen taps · Complete parcel";
const records = [[title, variants], ...groups].map(([name, items]) => {
  const parcel = name === title,
    first = items[0],
    pair = name.startsWith("Lamona"),
    arm = first.code === "AB2450";
  const section = parcel ? "Kitchen taps" : first.collection;
  const hash = createHash("sha256")
    .update("kitchen-taps/" + (parcel ? "parcel" : first.code))
    .digest("hex")
    .slice(0, 32);
  const id = hash.slice(0, 12) + "5" + hash.slice(13, 16) + "8" + hash.slice(17);
  const description = parcel
    ? "628 single taps, 8 pairs of pillar taps and 2 shower arms across 19 stock codes."
    : pair
      ? "Two chrome taps per pair. Choose standard or lever handles."
      : arm
        ? "Square wall-mounted shower arm. Shower head not included in the listing."
        : items.length > 1
          ? "Available in chrome and brushed nickel."
          : first.finish + " finish · " + first.code;
  const longDescription = parcel
    ? "Each pair counts as one unit. Browse the supplier photographs and stock codes below to request individual items."
    : pair
      ? "Enter the number of pairs required. Each pair includes two matching pillar taps."
      : arm
        ? "Check the wall connection and shower head fitting with our team before ordering."
        : "The photo shows the supplier’s stock for the selected model. Ask us to confirm fitting dimensions and included accessories for your sink before ordering.";
  const data = {
    name,
    category: section,
    origin: "United Kingdom",
    kind: parcel ? "Pallet" : "Single",
    pack: parcel ? count(items) : 1,
    image: first.image,
    description,
    longDescription,
    catalogue: {
      section,
      stockType: parcel ? "parcel" : "piece",
      lotId: "kitchen-taps",
      brand: pair ? "Lamona" : "UK range",
      variants: items,
    },
  };
  return { id, data, stock: parcel ? 1 : count(items) };
});
await importStock(records, "Kitchen tap stock import");
