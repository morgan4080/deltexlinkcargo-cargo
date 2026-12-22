import { importStock } from "./import-stock.mjs";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

const gallery = ["saw", "table", "bag"].map(
  (view) => "/products/sip/01513-" + view + ".webp",
);
for (const image of gallery) assert(existsSync("public" + image), image);
const section = "Power tools";
const quantity = 150;
const label = "SIP 01513 2-in-1 table saw";
const variant = {
  code: "01513",
  label,
  collection: "SIP",
  finish: "Integrated dust extractor and removable collection bag",
  image: gallery[0],
  quantity,
  remaining: quantity,
  source:
    "https://www.sip-group.com/sip-2-in-1-table-saw-with-integrated-dust-extractor",
};
const records = [true, false].map((parcel) => ({
  id: parcel
    ? "f10b128d-09f9-4127-996a-f7627549095c"
    : "b7d86989-75d6-46ba-bf7e-87d6b066f650",
  stock: parcel ? 1 : quantity,
  data: {
    name: label + (parcel ? " · Parcel of 150" : " with dust extractor"),
    origin: "United Kingdom",
    category: section,
    kind: parcel ? "Pallet" : "Single",
    pack: parcel ? quantity : 1,
    image: gallery[0],
    gallery,
    description: parcel
      ? "One wholesale lot of 150 identical saws, each with a built-in dust extractor."
      : "A compact saw for home woodworking projects, with an extendable aluminium table and a removable dust bag.",
    longDescription:
      "Use the adjustable fence for straight cuts and the mitre gauge for angled work. The table extends by 175 mm to support wider boards. SIP reports that the integrated extractor collects up to 95% of the sawdust produced.",
    catalogue: {
      section,
      brand: "SIP",
      stockType: parcel ? "parcel" : "piece",
      lotId: "sip-01513",
      variants: [variant],
      specifications: {
        Model: "SIP 01513",
        "Blade speed": "5,300 rpm",
        "Maximum cut at 90°": "40 mm",
        "Maximum cut at 45°": "24 mm",
        "Standard table": "550 × 475 mm",
        "Extended table": "550 × 650 mm",
      },
    },
  },
}));
await importStock(records, "SIP 01513 stock import");
