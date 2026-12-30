import { catalogueDatabase } from "./import-stock.mjs";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import pg from "pg";
const groups = JSON.parse(
  readFileSync(new URL("./uk-catalogue.json", import.meta.url), "utf8"),
);
const keys = new Set(),
  names = new Set();
const descriptions = [
  [
    /bodyfuel.*sticks|hydration\+ sachets/i,
    "Individual portions of powder in sealed sticks or sachets. The count is per box, and the weight beside it refers to each individual portion.",
  ],
  [
    /coleen rooney marine/i,
    "The strawberry marine collagen blend comes in fourteen single portions. Applied Nutrition lists 10 g of marine collagen per portion for this range.",
  ],
  [
    /complete breakfast smoothie/i,
    "A coconut and mango breakfast shake mix with protein and fibre. The 490 g pack contains fourteen portions, with 23 g of protein listed per serving.",
  ],
  [
    /cream of rice/i,
    "A rice-based carbohydrate mix in Toffee Biscuit flavour. Applied Nutrition lists 67 servings for the 2 kg pack.",
  ],
  [
    /creatine \+ hmb/i,
    "An unflavoured two-ingredient blend. The manufacturer lists 30 portions per 240 g pack, with 5 g of creatine and 3 g of HMB per portion.",
  ],
  [
    /creatine chews/i,
    "The chewable strawberry presentation contains 90 pieces. Applied Nutrition identifies 30 servings in this pack.",
  ],
  [
    /critical greens/i,
    "A powdered greens blend. Choose an individual flavour or the paired bundle. Only options explicitly labelled as a bundle include both flavours.",
  ],
  [
    /digestive enzyme/i,
    "A 60-capsule multi-enzyme product containing amylase, lactase and proteases. The supplier’s serving count corresponds to the manufacturer’s 60-serving presentation.",
  ],
  [
    /endurance post/i,
    "A chocolate drink powder made with protein, carbohydrate and electrolytes. The reference 1.5 kg pack contains 30 servings.",
  ],
  [
    /joint complex for/i,
    "An orange-flavoured powder from the over-40 range. The 300 g tub is listed as 30 servings.",
  ],
  [
    /l-arginine 1500|l-citrulline 1500/i,
    "An amino acid supplement in capsule form. The manufacturer lists 120 capsules for the 60-serving pack.",
  ],
  [
    /l-carnitine 3000 liquid/i,
    "A liquid L-carnitine formulation with green tea and vitamin C. This is the bottled presentation, separate from the individual shots.",
  ],
  [
    /liquid marine collagen|marine collagen stick/i,
    "A portioned marine collagen product. Check whether the listing specifies liquid gel or powder sticks. Each unit is a box of individual portions.",
  ],
  [
    /mct oil/i,
    "Medium-chain triglyceride oil with C8 and C10. The manufacturer lists 35 servings in the 490 ml bottle.",
  ],
  [
    /mushroom superblend/i,
    "An eight-mushroom powder including lion’s mane, maitake, reishi and shiitake. The 160 g pack contains 40 listed portions.",
  ],
  [
    /organ shield for/i,
    "A raspberry-flavoured powder from the over-40 range, supplied as a 300 g tub with 30 listed servings.",
  ],
  [
    /running and gym socks/i,
    "Training socks with a reflective heel tab. The manufacturer specifies a fabric blend of 90% cotton and 10% polyester.",
  ],
  [
    /shred x/i,
    "The Lemon Ice Tea powder contains L-carnitine and green tea. This 300 g presentation is listed as 30 servings.",
  ],
  [
    /sleep support for/i,
    "The mixed berry blend includes magnesium and glycine. The reference 300 g tub contains 30 servings.",
  ],
  [
    /trt for men/i,
    "Orange Burst powder in a 300 g tub from the manufacturer’s range for men over 40. Consult the current product label for the full blend.",
  ],
  [
    /zinc and magnesium|vitamin d3|cod liver oil|5-htp/i,
    "The selected pack is a capsule presentation. The count is for one container. Check the exact formulation and capsule material on the product label.",
  ],
  [
    /vegan carb crusher/i,
    "A plant-based snack bar in a multipack. Choose the flavour before setting how many full packs to order.",
  ],
  [
    /mouth wash/i,
    "A concentrated oral rinse supplied in a 60 ml bottle. Confirm the exact formulation and dilution instructions on the supplier’s label.",
  ],
  [
    /eyelid cleaning/i,
    "A pack of thirty eyelid cleansing wipes. The supplier has not specified the formulation or whether wipes are individually wrapped.",
  ],
  [
    /lefery/i,
    "A 50 ml skin-care cream in the Lefery range. Day and night creams are separate formulations. Confirm ingredients on the specific jar.",
  ],

  [
    /tornado electric/i,
    "A powered shaker that mixes powders using an electric mechanism. Check the manufacturer’s page for cleaning and charging details.",
  ],
  [
    /critical mass original/i,
    "The Original dairy-based mass gainer is sold by bag weight. Applied Nutrition lists a 240 g reference serving. It has a different formulation from Critical Mass Professional.",
  ],
  [
    /critical oats/i,
    "An oat-based breakfast product. Check the presentation carefully as individual porridge pots and larger bags are listed separately.",
  ],
  [
    /black stak/i,
    "A tub of individually packed supplement portions. Each unit contains 30 sachets. Check the manufacturer’s ingredient breakdown for each component.",
  ],
  [
    /bodyfuel energy gel|endurance.*gel|hydration.*gel/i,
    "These are individually portioned gel packs. The quantity field counts entire boxes, with the number and size of sachets shown in the pack details.",
  ],
  [
    /energy shot|carnitine shot/i,
    "A multipack of individual liquid shots. The stated volume is per bottle. Check the formulation and flavour before choosing your pack.",
  ],
  [
    /bodyfuel energy &|na11 electrolyte/i,
    "A ready-to-drink multipack. The listed volume is for each individual can or bottle.",
  ],
  [
    /citrulline malate/i,
    "A powdered blend of citrulline and malate. The selected pack lists its net weight and, where supplied, the ratio or serving count.",
  ],
  [
    /diet whey/i,
    "A dairy-based whey blend. The separate starter set includes samples and a steel shaker. The individual packs are powder only.",
  ],
  [
    /creatine hcl/i,
    "Creatine hydrochloride powder. This product uses the hydrochloride form rather than creatine monohydrate.",
  ],
  [
    /gym towel/i,
    "A cotton towel for gym use. The dimensions and colour refer to the selected towel.",
  ],
  [
    /drawstring gym bag/i,
    "A lightweight gym bag with a drawstring opening. One unit is a single bag in the colour shown in the specification.",
  ],
  [
    /gym backpack/i,
    "A 45-litre sports backpack. The capacity refers to the internal storage volume.",
  ],
  [
    /wrist wraps|lifting straps/i,
    "Gym accessories for weight training. Check the product photograph and manufacturer’s page for fastening style and dimensions.",
  ],
  [
    /pulling oil/i,
    "A coconut and mint oral-care set including a tongue scraper. The supplier lists three custom versions without specifying the differences. Confirm the version before purchase.",
  ],
  [
    /tongue scraper/i,
    "A copper oral-care tool. Compare the shape in the selected option before ordering.",
  ],
  [
    /ultrasoft brush/i,
    "An ultra-soft toothbrush offered individually or in a pack of three. The order quantity counts complete packs.",
  ],
  [
    /surgical handwash/i,
    "Liquid handwash supplied in two container sizes. Each unit represents the selected container, from a 500 ml bottle to a five-litre refill.",
  ],
  [
    /test strips/i,
    "The test type identifies the intended sample. The supplier does not specify the number of strips, measured parameters or compatible reader. Confirm these details before ordering.",
  ],
  [
    /bag cover|catheter|leg bag|urine bag|strap 3/i,
    "The specification identifies the collection accessory and any supplied dimensions. Confirm fit, connection type and exact model before purchase.",
  ],
  [
    /pill/i,
    "A pill organiser. Check the lid style and compartment arrangement for this option before purchase.",
  ],
  [
    /pet hair comb/i,
    "A pet grooming comb available with or without a cover. The selected variant identifies which version is supplied.",
  ],
  [
    /pet mat/i,
    "A long-pile pet mat. Dimensions are given in centimetres and refer to the selected shape.",
  ],
  [
    /cherries|maraschino/i,
    "Cherries for drinks and desserts. Each unit is a single container of the listed weight. Confirm drained weight and ingredients on the label.",
  ],
  [
    /plate|bowl|tray|heart shape|paper straw/i,
    "Tableware for food and drink service. Check the shape, dimensions and pack count against your requirements.",
  ],
  [
    /500 ml/i,
    "Liquid supplement supplied in a 500 ml container. The product name and volume are supplier specifications. Confirm the exact ingredient panel and concentrations before ordering.",
  ],

  [
    /garlicalm/i,
    "GarliCalm combines fermented black garlic with motherwort, iodine and vitamin E. This listing is for the 90-capsule pack.",
  ],
  [
    /cholessblack/i,
    "This 90-capsule blend pairs fermented black garlic with hawthorn, wild garlic and lemon balm leaf.",
  ],
  [
    /garlitus/i,
    "This fermented black garlic formulation includes Ceylon cinnamon bark, alpha-lipoic acid, zinc and B vitamins. The pack contains 90 capsules.",
  ],
  [
    /aquamari/i,
    "The selected 100 ml product is part of the Aquamarin nasal care range. Check the product name on the bottle to distinguish the rinse from spray formulations.",
  ],
  [
    /omega 3 6 9/i,
    "The supplier specifies tablets. Confirm the precise form and ingredient sources before ordering because the manufacturer’s current UK range also contains softgels.",
  ],
  [
    /vegan protein blend/i,
    "Plant-based protein powder from the Myvegan range. The current Myprotein reference range is called Impact Plant Protein. Confirm the exact blend and pack before purchase.",
  ],
  [
    /shaker bottle/i,
    "A mixing bottle for powdered drinks. Compare the mini and standard capacities using the selector.",
  ],
  [
    /bcaa energy drink/i,
    "A ready-to-drink BCAA beverage. Check the selected flavour and number of cans per case before ordering.",
  ],
  [
    /taurine powder|myprotein taurine/i,
    "A single-amino-acid powder. The supplier lists a 250 g pack with 250 servings, distinct from capsule versions.",
  ],
  [
    /flavdrops/i,
    "Liquid flavouring drops supplied in 50 ml bottles. Choose the flavour for each bottle, then combine quantities in one request.",
  ],

  [
    /bodyfuel electrolyte water/i,
    "Still, sugar-free flavoured water with electrolytes and vitamins. Each case contains twelve 500 ml bottles, giving six litres in total. Choose the flavour for each case.",
  ],
  [
    /clear protein isolate/i,
    "Applied Nutrition describes this clear drink mix as a hydrolysed beef protein formulation. It is distinct from the brand’s clear whey range.",
  ],
  [
    /clear whey/i,
    "A fruit-flavoured powder based on hydrolysed whey isolate. It mixes into a lighter drink than a creamy whey shake. Check the selected pack for its weight or serving count.",
  ],
  [
    /clear vegan protein/i,
    "A fruit-style protein drink mix made with pea protein isolate. The variety box contains individual portions in place of a single-flavour pack.",
  ],
  [
    /critical plant/i,
    "A plant protein powder combining pea protein isolate and brown rice protein. Check the chosen flavour for its full ingredients.",
  ],
  [
    /soy protein isolate/i,
    "A plant protein powder made from isolated soya protein. Check the selected flavour and bag size, particularly when mixing a wholesale order.",
  ],
  [
    /hydrolysed collagen peptide/i,
    "Myprotein identifies bovine collagen as the source of the hydrolysed peptides in this powder. Check the specific flavour on the pack.",
  ],
  [
    /amino fuel eaa/i,
    "A powdered amino acid blend. Applied Nutrition lists 11 g of amino acids including 9 g of essential amino acids per serving for the 390 g formulation. The bottle is included only in the named set.",
  ],
  [
    /bcaa amino hydrate/i,
    "A powdered blend of branched-chain amino acids and electrolytes. Applied Nutrition lists 7.2 g of BCAAs per serving. The accessory sets are separate pack options.",
  ],
  [
    /abe pre-workout powder/i,
    "The 375 g ABE pre-workout combines citrulline malate, creatine monohydrate, beta-alanine and caffeine. Accessory sets differ by flavour and the shaker, jug or additional powder included.",
  ],
  [
    /abe pump non stim/i,
    "A stimulant-free option in the ABE range. Check whether the chosen presentation is a ready-to-drink shot or a tub of powder.",
  ],
  [
    /carb x/i,
    "A flavoured carbohydrate powder. Applied Nutrition lists 24 g of carbohydrate per serving for its Carb X formulation. Select the flavour, pack size and any included accessories.",
  ],
  [
    /critical mass professional/i,
    "A powdered mass gainer combining protein and carbohydrate with creatine and amino acids. The Professional formulation is separate from Critical Mass Original.",
  ],
  [
    /advanced weight gainer/i,
    "A whey-based powdered shake with carbohydrate and creatine monohydrate. Myprotein lists 35 g of protein and 62 g of carbohydrate per serving for its reference formula.",
  ],
  [
    /impact diet whey/i,
    "A whey-based shake mix. The manufacturer lists 36 g of protein per serving for the reference formulation. Compare the selected flavour and net weight.",
  ],
  [
    /pancake mix/i,
    "A dry pancake mix combining whey, milk and egg proteins. Myprotein lists 31 g of protein per serving for its reference recipe.",
  ],
  [
    /layered protein bar/i,
    "A layered snack with a chocolate-style coating. Myprotein lists 20 g of protein per bar for its standard Layered Protein Bar. Check the selected recipe and pack count.",
  ],
  [
    /cookie dough/i,
    "A flavoured protein cookie dough product sold by net weight. Choose the flavour and container size together.",
  ],
  [
    /double dough/i,
    "A snack combining a brownie layer and cookie dough. Each unit is a multipack. The exact flavour and individual portion weight are shown above.",
  ],
  [
    /protein wafers/i,
    "Crisp layered wafers with a flavoured filling. Compare the pack count when choosing between the standard and plant-based options.",
  ],
  [
    /maltodextrin/i,
    "A starch-derived carbohydrate powder sold by net weight. The listed serving count refers to one bag.",
  ],
  [
    /creapure/i,
    "A powdered creatine monohydrate product using Creapure. Myprotein lists 3 g of creatine per serving for its reference formula.",
  ],

  [
    /critical whey/i,
    "This dairy blend combines whey concentrate, isolate and hydrolysed whey with milk protein. Sachets, tubs and shaker sets are distinct packs. A shaker is included only where named.",
  ],
  [
    /impact whey isolate|iso-xp/i,
    "A whey isolate powder made from milk. Choose the flavour and net weight together. Nutritional values and ingredients can differ by flavour.",
  ],
  [
    /impact whey protein/i,
    "A milk-based whey protein powder for shakes or mixing into food. Pouches are sold by net weight. A sample box is a separate option with multiple portions.",
  ],
  [
    /clear whey|clear vegan/i,
    "A clear-style protein drink mix with fruit-inspired flavours. Check the weight or serving count in the selected option, particularly for single portions and variety packs.",
  ],
  [
    /beef-xp/i,
    "Beef-XP uses beef protein isolate. Check whether the selected format is a powder or a multipack of ready-to-drink bottles.",
  ],
  [
    /micellar casein/i,
    "A milk-derived casein powder with a thicker texture than a clear protein drink. The listed weight applies to one pack.",
  ],
  [
    /bcaa 2:1:1/i,
    "An amino acid powder combining leucine, isoleucine and valine in a 2:1:1 ratio. Choose a flavoured or unflavoured pack by net weight.",
  ],
  [
    /creatine monohydrate powder/i,
    "Creatine monohydrate in powder form. Flavour, net weight and any included accessories are listed separately for each option.",
  ],
  [
    /electrolyte water|energy drink|pre workout cans|protein water/i,
    "A ready-to-drink product. The pack quantity counts individual cans or bottles and the volume refers to each drink.",
  ],
  [
    /pre[- ]workout/i,
    "Check the selected format carefully. Shots and gels are individual portions, while powder packs are sold by weight. Caffeine content varies across formulations.",
  ],
  [
    /gainer/i,
    "A powdered shake mix combining protein and carbohydrate. Select the flavour and pack weight before comparing delivered prices.",
  ],
  [
    /butter/i,
    "A nut-based product. The selected pack identifies the nut variety and texture or powder format. Check the package for allergen information.",
  ],
  [
    /cookie|brownie|wafer|protein bar/i,
    "One order unit is the listed snack pack. Where a count and weight are shown together, the weight is per piece. Check flavour-specific ingredients and allergens on the pack.",
  ],
  [
    /shaker|tumbler|jug|bottle|flask/i,
    "Drinkware supplied in the size and finish shown in the selected option. Multipacks are identified separately from individual bottles.",
  ],
  [
    /dressing/i,
    "Compare the pad dimensions and the number of pieces supplied per pack. Each quantity ordered refers to a complete pack of the selected size.",
  ],
  [
    /spacer/i,
    "The chamber options distinguish mask type and colour. Confirm the exact model, fit and compatibility with the intended inhaler before ordering.",
  ],
  [
    /saline solution/i,
    "Compare the concentration, individual container volume and number of containers per pack. Confirm the exact label with the sourcing team before ordering.",
  ],
  [
    /gumm/i,
    "Chewable supplement in gummy form. The count, where shown, is the number of gummies per pack. Ingredients and dietary suitability depend on the specific formulation.",
  ],
  [
    /syrup|flavoured concentrate/i,
    "A flavoured drink ingredient sold by container. Choose the flavour and check the listed volume before adding quantities.",
  ],
  [
    /plates|bowls|trays/i,
    "Choose the dimensions and pack count for your table setting. Each order unit is the specified pack, rather than an individual piece.",
  ],
  [
    /capsul|softgel|tablet/i,
    "The option identifies the supplement and its presentation. Where a count is listed it refers to the contents of one pack. Confirm the exact formulation on the label before use.",
  ],
  [
    /powder|isolate|protein/i,
    "Compare the selected format, net contents and any listed flavour. Serving counts refer to the specified pack and may differ between formulations.",
  ],
  [
    /pet bed|cat bed|cat igloo/i,
    "Compare the listed dimensions with your available floor space. Colour and fabric finish are subject to supplier confirmation.",
  ],
];
function dataFor(g) {
  const { name, ...catalogue } = g;
  assert(name && name.length <= 120 && !names.has(name));
  names.add(name);
  const milk = !!g.staffOnly;
  const labels = new Set();
  for (const v of catalogue.variants) {
    assert(!keys.has(v.code) && !labels.has(v.label), v.label);
    keys.add(v.code);
    labels.add(v.label);
    if (milk)
      assert(
        v.air > 0 && Math.round(v.air * 600) === Math.round(v.casePrice * 100),
      );
    else {
      assert(existsSync("public" + v.image));
      assert(v.wholesale && !!v.retail === !!g.variants[0].retail);
      for (const pair of [v.wholesale, v.retail].filter(Boolean))
        assert(
          pair.length === 2 && pair.every((n) => Number.isFinite(n) && n > 0),
        );
    }
    delete v.photoSource;
  }
  const first = g.variants[0],
    label = first.label;
  const summary = descriptions.find(([re]) => re.test(name + " " + label))?.[1];
  const description =
    g.variants.length === 1
      ? label === name
        ? g.section + " · UK sourcing"
        : label
      : g.variants.length + " options · " + g.section;
  const longDescription =
    summary ||
    "UK sourcing specification · " +
      name +
      ". " +
      (g.variants.length > 1
        ? "Compare the listed options before requesting a quote. "
        : "") +
      (first.source
        ? "See the manufacturer’s page for the current specification."
        : "The supplier has not specified a manufacturer. Request the exact brand and pack details before confirming your order.");
  const price = Math.min(
    ...g.variants.map((v) => (milk ? v.air : (v.retail ?? v.wholesale)[0])),
  );
  return {
    name,
    catalogue,
    origin: "United Kingdom",
    kind: "Single",
    pack: 1,
    price,
    description,
    longDescription,
    image: first.image,
  };
}
const milkProducts = ["aptamil", "kendamil"].flatMap((name) =>
  JSON.parse(readFileSync(new URL(`./${name}.json`, import.meta.url), "utf8")),
);
const publishedCodes = new Set(
  milkProducts.map((p) => p.catalogue.variants[0].code),
);
const data = groups
  .filter((g) => !publishedCodes.has(g.variants[0].code))
  .map(dataFor);
for (const product of milkProducts) {
  for (const v of product.catalogue.variants) {
    assert(
      !keys.has(v.code) &&
        v.air > 0 &&
        Math.round(v.air * 600) === Math.round(v.casePrice * 100) &&
        existsSync("public" + v.image),
    );
    keys.add(v.code);
  }
  data.push(product);
}
console.log(data.length, "products", keys.size, "variants");
if (process.argv.includes("--check")) process.exit(0);
const url = catalogueDatabase();
const db = new pg.Client({ connectionString: url.href });
await db.connect();
try {
  await db.query("BEGIN");
  await db.query("SET LOCAL deltex.actor='UK catalogue import'");
  await db.query(
    "UPDATE freight.products SET active=false, version=version+1 WHERE active AND data->>'sample'='true' AND id::text ~ '^9ad89207-e662-42da-9c4d-8458070a671[0-3]$'",
  );
  for (const p of data) {
    const hex = createHash("sha256")
      .update("uk-price-list/" + p.catalogue.variants[0].code)
      .digest("hex");
    const id =
      hex.slice(0, 12) + "5" + hex.slice(13, 16) + "8" + hex.slice(17, 32);
    await db.query(
      "INSERT INTO freight.products AS p (id,data,active,stock) VALUES($1,$2,$3,0) ON CONFLICT(id) DO UPDATE SET data=excluded.data,active=CASE WHEN p.data#>>'{catalogue,staffOnly}'='true' THEN excluded.active ELSE p.active END,version=p.version+1 WHERE p.data ? 'catalogue' AND p.data#>>'{catalogue,edited}' IS DISTINCT FROM 'true' AND p.data IS DISTINCT FROM excluded.data",
      [id, p, !p.catalogue.staffOnly],
    );
  }
  await db.query("COMMIT");
} catch (e) {
  await db.query("ROLLBACK");
  throw e;
} finally {
  await db.end();
}
