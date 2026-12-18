import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { regions, type Mode } from "../src/lib/content";
import {
  calculate,
  milestones,
  place,
  rateSchema,
  requestSchema,
  warehouseSchema,
  type Warehouse,
  type Rate,
  type Quote,
} from "../src/lib/freight";

const sites: Record<string, [string, string, string]> = {
  NBO: ["Kenya", "Nairobi", "Airport Cargo Park"],
  MBA: ["Kenya", "Mombasa", "Port Logistics Centre"],
  DAR: ["Tanzania", "Dar es Salaam", "Harbour Depot"],
  KLA: ["Uganda", "Kampala", "Industrial Park"],
  LOS: ["Nigeria", "Lagos", "Apapa Distribution Centre"],
  ACC: ["Ghana", "Accra", "Airport Logistics Park"],
  DKR: ["Senegal", "Dakar", "Port Terminal"],
  ABJ: ["Ivory Coast", "Abidjan", "Lagoon Depot"],
  DLA: ["Cameroon", "Douala", "Port Logistics Park"],
  DXB: ["United Arab Emirates", "Dubai", "Airport Free Zone"],
  JEA: ["United Arab Emirates", "Jebel Ali", "Container Depot"],
  RUH: ["Saudi Arabia", "Riyadh", "Inland Logistics Centre"],
  JED: ["Saudi Arabia", "Jeddah", "Red Sea Terminal"],
  LHR: ["Europe", "London", "Heathrow Cargo Park"],
  RTM: ["Europe", "Rotterdam", "North Sea Depot"],
  SHA: ["Asia", "Shanghai", "Export Centre"],
  JFK: ["The Americas", "New York", "Queens Cargo Park"],
};
// Origin, destination, outbound and return prices, fixed fee, road distance.
const lanes: Record<
  Mode,
  [string, string, number, number, number?, number?][]
> = {
  Air: [
    ["DXB", "NBO", 4.25, 3.65],
    ["LHR", "NBO", 5.1, 4.7],
    ["DXB", "LOS", 5.55, 4.8],
    ["SHA", "DXB", 3.9, 3.5],
    ["JFK", "ACC", 6.4, 5.8],
    ["RUH", "DAR", 4.8, 4.3],
    ["LHR", "DKR", 4.9, 4.6],
  ],
  Sea: [
    ["JEA", "MBA", 84, 72],
    ["SHA", "DAR", 98, 80],
    ["RTM", "DLA", 122, 105],
    ["RTM", "ABJ", 108, 96],
    ["JED", "MBA", 89, 78],
    ["SHA", "LOS", 145, 128],
    ["DKR", "RTM", 93, 110],
  ],
  Road: [
    ["NBO", "KLA", 1.25, 1.1, 95, 660],
    ["MBA", "NBO", 1.4, 1.2, 80, 485],
    ["DAR", "NBO", 1.5, 1.35, 125, 825],
    ["ACC", "ABJ", 1.65, 1.5, 110, 530],
    ["DXB", "RUH", 1.3, 1.2, 140, 990],
    ["RUH", "JED", 1.05, 1, 85, 950],
  ],
  Specialist: [
    ["DXB", "NBO", 8.5, 7.4, 240],
    ["LHR", "ACC", 9.2, 8.8, 275],
    ["JFK", "LOS", 12, 11, 380],
    ["NBO", "KLA", 4.5, 4.2, 160],
    ["SHA", "DXB", 7.9, 6.8, 220],
    ["LHR", "DLA", 9.6, 8.9, 295],
  ],
};
type Example = [
  string,
  Quote["cargo"]["mode"],
  string,
  string,
  string,
  number,
  number,
  number,
];
// Negative stages are pre-booking states. Non-negative stages index the live tracker.
const requested = -1,
  quoted = -2,
  declined = -3,
  cancelled = -4;
const examples: Example[] = [
  ["101", "Air", "DXB", "NBO", "Aircraft spares", 150, 7, requested],
  ["102", "Sea", "SHA", "DAR", "Solar inverter cabinets", 860, 12, requested],
  ["103", "Road", "NBO", "KLA", "Retail fixtures", 1200, 16, requested],
  [
    "104",
    "Specialist",
    "LHR",
    "ACC",
    "Temperature-controlled clinical supplies",
    48,
    4,
    requested,
  ],
  ["201", "Air", "LHR", "NBO", "Precision instruments", 92, 6, quoted],
  ["202", "Sea", "JEA", "MBA", "Ceramic tiles", 3200, 8, quoted],
  ["203", "Road", "ACC", "ABJ", "Packaging materials", 1800, 20, quoted],
  ["204", "Specialist", "DXB", "NBO", "Cold-chain reagents", 36, 3, quoted],
  ["301", "Air", "DXB", "LOS", "Network switches", 108, 9, 0],
  ["302", "Road", "MBA", "NBO", "Cotton textiles", 2400, 24, 1],
  ["303", "Specialist", "JFK", "LOS", "Medical monitoring kits", 85, 5, 2],
  ["304", "Sea", "RTM", "DLA", "Water pumps", 1550, 10, 3],
  ["305", "Air", "DXB", "NBO", "Industrial sensors", 126, 7, 4],
  ["306", "Air", "LHR", "NBO", "General cargo", 245, 7, 5],
  ["307", "Road", "DXB", "RUH", "Display equipment", 740, 8, 6],
  ["308", "Sea", "RTM", "ABJ", "Machinery parts", 3100, 14, 7],
  ["309", "Air", "JFK", "ACC", "Laboratory instruments", 90, 6, 7],
  ["401", "Air", "NBO", "DXB", "Cut flowers", 220, 20, declined],
  ["402", "Road", "RUH", "JED", "Display stands", 500, 5, cancelled],
  ["501", "Customs", "DKR", "", "Machine accessories", 0, 0, requested],
  ["502", "Warehousing", "JEA", "", "E-commerce inventory", 0, 0, quoted],
  ["503", "Customs", "MBA", "", "Vehicle parts", 0, 0, 2],
  ["504", "Warehousing", "NBO", "", "Retail stock", 0, 0, 2],
];

async function customerId() {
  assert.equal(process.env.CUSTOMER_EMAIL, "customer@deltex.test");
  const base = "http://127.0.0.1:1337/api";
  const auth = await fetch(base + "/auth/local", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: process.env.CUSTOMER_EMAIL,
      password: process.env.CUSTOMER_PASSWORD,
    }),
  });
  assert(auth.ok, "Start local Strapi and check development credentials");
  const response = await fetch(base + "/workspace", {
    redirect: "error",
    headers: { Authorization: "Bearer " + (await auth.json()).jwt },
  });
  assert(response.ok);
  const account = await response.json();
  assert(
    account.username === "dev-customer" &&
      account.role === "authenticated" &&
      account.accountId,
  );
  return account.accountId as string;
}

async function seed() {
  const url = new URL(process.env.FREIGHT_DATABASE_URL!);
  assert(
    process.env.NODE_ENV !== "production" &&
      ["localhost", "127.0.0.1"].includes(url.hostname) &&
      url.pathname === "/deltex_cms" &&
      url.username === "deltex_freight_app" &&
      !url.search,
    "Local development only",
  );
  const owner = await customerId();
  const db = new Client({ connectionString: url.href });
  await db.connect();
  const added = { warehouses: 0, rates: 0, quotes: 0 };
  try {
    await db.query("BEGIN");
    const warehouses: Record<string, Warehouse> = {};
    for (const [code, [market, city, zone]] of Object.entries(sites)) {
      const w = warehouseSchema.parse({
        market,
        name: city + " · " + code + " (Demo)",
        address: "Unit " + code + "-01, " + zone + ", " + city,
      });
      const result = await db.query(
        "INSERT INTO freight.warehouses(market,name,address) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
        [market, w.name, w.address],
      );
      added.warehouses += result.rowCount ?? 0;
      warehouses[code] = (
        await db.query<Warehouse>(
          "SELECT * FROM freight.warehouses WHERE market=$1 AND name=$2",
          [market, w.name],
        )
      ).rows[0];
    }
    for (const [, markets] of regions)
      for (const m of markets)
        assert(Object.values(warehouses).some((w) => w.market === m));
    const rates = new Map<string, Rate>();
    for (const [mode, pairs] of Object.entries(lanes)) {
      for (const [a, b, out, back, base = 0, km] of pairs) {
        for (const [from, to, unit] of [
          [a, b, out],
          [b, a, back],
        ] as const) {
          const origin = warehouses[from].id,
            destination = warehouses[to].id;
          const price = { base, unit, km, revision: randomUUID() };
          const result = await db.query(
            "INSERT INTO freight.rates(origin,destination,mode,price) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
            [origin, destination, mode, price],
          );
          added.rates += result.rowCount ?? 0;
          const {
            rows: [row],
          } = await db.query(
            "SELECT id,price FROM freight.rates WHERE origin=$1 AND destination=$2 AND mode=$3",
            [origin, destination, mode],
          );
          rates.set([mode, from, to].join("/"), {
            ...rateSchema.parse({ mode, origin, destination, ...row.price }),
            id: row.id,
            revision: row.price.revision,
          });
        }
      }
    }
    const now = Date.now();
    for (const [
      idx,
      [id, mode, from, to, product, weight, pieces, stage],
    ] of examples.entries()) {
      const ref = "DEMO-" + id;
      const origin = sites[from][1],
        destination = to ? sites[to][1] : "Service only";
      const size =
        mode === "Sea"
          ? [120, 100, 100]
          : mode === "Road"
            ? [100, 80, 90]
            : [60, 40, 40];
      const body = [
        "Development sample · " + ref,
        mode + " · " + origin + (to ? " → " + destination : ""),
        "Cargo: " + product,
        ...(to
          ? [
              pieces + " × " + size.join(" × ") + " cm per piece",
              "Total gross weight: " + weight + " kg",
              "Incoterm: DAP · " + destination,
            ]
          : [
              mode === "Customs"
                ? "Import entry and release"
                : "Storage for 30 days · 12 pallets",
            ]),
        ...(mode === "Specialist"
          ? ["Handling: monitored 2–8°C transport"]
          : []),
        "Demo Trading Ltd",
        "Test Customer",
        process.env.CUSTOMER_EMAIL,
      ].join("\n");
      const { cargo, email } = requestSchema.parse({
        requestId: randomUUID(),
        body,
        email: process.env.CUSTOMER_EMAIL,
        cargo: {
          product,
          mode,
          origin,
          destination,
          ...(to
            ? { weight, mass: "kg", packages: [{ pieces, unit: "cm", size }] }
            : {}),
        },
      });
      const q: Omit<Quote, "ref" | "version"> = {
        cargo,
        body,
        email,
        status: "Requested",
        history: [],
      };
      const steps = milestones(mode);
      const latest = now - (idx + 1) * 1800000;
      const gap = (mode === "Sea" ? 36 : 4) * 3600000;
      const voyage = stage >= 5 && mode === "Sea" ? 14 * 86400000 : 0;
      const booked = latest - Math.max(stage, 0) * gap - voyage;
      const event = (title: string, note: string, at: number, step?: number) =>
        q.history.push({ title, note, at: new Date(at).toISOString(), step });
      event(
        "Request received",
        "Response due within two business hours.",
        booked - 5400000,
      );
      if (stage === cancelled) {
        q.status = "Cancelled";
        event("Cancelled by customer", "", latest);
      } else if (stage !== requested) {
        const transit = {
          Air: "2–3 days",
          Sea: "18–28 days",
          Road: "1–3 days",
          Specialist: "24–48 hours",
          Customs: "1–2 days",
          Warehousing: "30 days",
        }[mode];
        const terms =
          "Sample pricing · " +
          (to
            ? "Warehouse to warehouse, excluding duties and taxes."
            : "Fixed service fee excluding taxes.");
        if (to) {
          const rate = rates.get([mode, from, to].join("/"))!;
          const calculation = calculate(cargo, rate);
          const label = (code: string) =>
            place(warehouses[code]) + " · " + warehouses[code].address;
          q.offer = {
            transit,
            terms,
            calculation,
            total: calculation.total,
            from: label(from),
            to: label(to),
          };
        } else
          q.offer = { transit, terms, total: mode === "Customs" ? 180 : 450 };
        q.status = "Quoted";
        event("Quote issued", transit, booked - 1800000);
        if (stage === declined) {
          q.status = "Declined";
          event("Customer declined", "", latest);
        }
        if (stage >= 0) {
          q.status = stage === steps.length - 1 ? "Completed" : "Confirmed";
          event("Customer confirmed", "", booked - 60000);
          const leg =
            "Demo " +
            (mode === "Air"
              ? "flight"
              : mode === "Sea"
                ? "vessel"
                : "vehicle") +
            " " +
            id;
          q.tracking = {
            step: stage,
            ...(to && stage > 0
              ? {
                  number:
                    "DEMO-" +
                    (mode === "Air" ? "AWB" : mode === "Sea" ? "BL" : "REF") +
                    "-" +
                    id,
                  leg,
                }
              : {}),
          };
          for (let i = 0; i <= stage; i++) {
            const city = i >= 5 ? destination : origin;
            const note =
              i === 0
                ? ""
                : city + " · " + (to ? pieces + " pcs · " + leg : product);
            event(steps[i], note, booked + (i >= 5 ? voyage : 0) + gap * i, i);
          }
        }
      }
      const result = await db.query(
        "INSERT INTO freight.quotes(ref,owner,data,updated) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
        [ref, owner, q, q.history.at(-1)!.at],
      );
      added.quotes += result.rowCount ?? 0;
    }
    await db.query("COMMIT");
    console.log("Added development samples", added);
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    await db.end();
  }
}
seed().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
