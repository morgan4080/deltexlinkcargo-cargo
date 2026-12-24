import { roles, type Member, type Role } from "./permissions";
import { z } from "zod";
import { markets, origins } from "./content";

export const units = {
  Air: "kg",
  Sea: "CBM",
  Road: "km",
  Specialist: "kg",
} as const;
export const modes = ["Air", "Sea"] as const;
const short = z.string().trim().min(1).max(300);
const positive = z.number().positive().max(1e7);
const amount = z.coerce.number().positive().max(1e8).multipleOf(0.01);
const cargo = z
  .object({
    product: short,
    origin: short,
    destination: short,
    mode: z.enum([...modes, "Road", "Specialist", "Warehousing", "Customs"]),
    weight: positive.optional(),
    mass: z.enum(["kg", "lb"]).optional(),
    packages: z
      .array(
        z.object({
          pieces: positive.int(),
          unit: z.enum(["cm", "in"]),
          size: z.tuple([positive, positive, positive]),
        }),
      )
      .max(60)
      .optional(),
  })
  .refine(
    (c) =>
      !(c.mode in units) ||
      (c.weight &&
        c.mass &&
        c.packages?.length &&
        c.origin.toLowerCase() !== c.destination.toLowerCase()),
  );
export const requestSchema = z.object({
  cargo: cargo.refine(
    (c) =>
      (c.mode === "Air" || c.mode === "Sea") &&
      origins.some((o) => o === c.origin) &&
      c.destination === "Kenya",
  ),
  email: z.email().max(254),
  body: z.string().trim().min(1).max(14000),
  requestId: z.uuid(),
});
export type Cargo = z.infer<typeof cargo>;
export function totals(c: Cargo) {
  let pieces = 0,
    volume = 0;
  for (const p of c.packages ?? []) {
    pieces += p.pieces;
    volume +=
      p.pieces *
      p.size.reduce((v, d) => v * d * (p.unit === "in" ? 0.0254 : 0.01), 1);
  }
  const kg = (c.weight ?? 0) * (c.mass === "lb" ? 0.45359237 : 1);
  return { pieces, kg, volume };
}
export const warehouseSchema = z.object({
  name: short,
  market: z.enum(markets),
  address: short,
});
export type Warehouse = z.infer<typeof warehouseSchema> & {
  id: string;
  active: boolean;
  allowed_modes?: string[];
};
export const rateSchema = z
  .object({
    origin: z.uuid(),
    destination: z.uuid(),
    mode: z.enum(modes),
    unit: amount,
    minDays: z.coerce.number().int().min(1).max(365).optional(),
    maxDays: z.coerce.number().int().min(1).max(365).optional(),
    base: z.coerce.number().nonnegative().max(1e8).multipleOf(0.01).default(0),
  })
  .refine(
    (r) =>
      r.origin !== r.destination &&
      ((!r.minDays && !r.maxDays) ||
        !!(r.minDays && r.maxDays && r.minDays <= r.maxDays)),
  );
export type Rate = z.infer<typeof rateSchema> & {
  id: string;
  revision: string;
  currency: string;
  basis: "kg" | "CBM";
};
export const place = (w: Warehouse) => w.name + " · " + w.market;
export function tariff(origin: string, mode: Rate["mode"]) {
  return origin === "United Kingdom"
    ? { currency: "GBP", basis: "kg" as const }
    : mode === "Air"
      ? { currency: "USD", basis: "kg" as const }
      : { currency: "KES", basis: "CBM" as const };
}
export function matches(
  r: Pick<Rate, "origin" | "destination" | "mode">,
  items: Warehouse[],
  market?: string,
) {
  const from = items.find((w) => w.id === r.origin),
    to = items.find((w) => w.id === r.destination);
  return !!(
    from &&
    to &&
    origins.some((o) => o === from.market) &&
    (!market || market === from.market) &&
    to.market === "Kenya" &&
    [from, to].every(
      (w) => !w.allowed_modes || w.allowed_modes.includes(r.mode),
    ) &&
    modes.includes(r.mode)
  );
}
export const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    currencyDisplay: "code",
  }).format(n);
export function calculate(
  c: Cargo,
  r: Pick<Rate, "basis" | "currency" | "unit" | "base">,
) {
  const { kg, volume } = totals(c);
  const raw = r.basis === "CBM" ? volume : kg;
  const quantity = Math.max(0.001, Math.ceil(raw * 1000 - 1e-9) / 1000);
  return {
    quantity,
    unit: r.basis,
    currency: r.currency,
    price: r.unit,
    base: r.base,
    total:
      Math.max(
        1,
        Math.round(r.base * 100 + quantity * Math.round(r.unit * 100)),
      ) / 100,
  };
}
export function milestones(mode: Cargo["mode"]) {
  if (mode === "Warehousing")
    return ["Booked", "Received", "Stored", "Released", "Completed"];
  if (mode === "Customs")
    return ["Booked", "Documents checked", "Filed", "Cleared", "Released"];
  return [
    "Booked",
    "Documents checked",
    "Cargo received",
    "Manifested",
    "Departed",
    "Arrived",
    "Received at destination",
    "Delivered",
  ];
}
export type Quote = {
  ref: string;
  version: number;
  email: string;
  body: string;
  cargo: Cargo;
  status:
    | "Requested"
    | "Quoted"
    | "Confirmed"
    | "Declined"
    | "Cancelled"
    | "Completed";
  offer?: {
    from?: string;
    to?: string;
    originCode?: string;
    destinationCode?: string;
    total: number;
    currency?: "KES";
    fx?: import("./pricing").Settlement["fx"];
    calculation?: ReturnType<typeof calculate>;
    terms: string;
    transit: string;
  };
  tracking?: { number?: string; leg?: string; step: number };
  history: {
    title: string;
    at: string;
    note: string;
    step?: number;
    station?: string;
    leg?: string;
  }[];
};
// Older quotes used the tariff currency, or USD for a fixed fee.
export function offerCurrency(offer: Quote["offer"]) {
  return offer?.currency ?? offer?.calculation?.currency ?? "USD";
}
const station = z.string().trim().max(12).toUpperCase().optional();
export const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("assign"),
    account: short,
    role: z.enum(roles),
    reason: short,
  }),
  z.object({
    action: z.literal("warehouse"),
    accepts: z.enum(["Both", "Air", "Sea"]).default("Both"),
    ...warehouseSchema.shape,
    instructions: z.string().trim().max(600).default(""),
  }),
  z.object({
    action: z.literal("warehouse-address"),
    id: z.uuid(),
    previous: z.string().max(5000),
    address: warehouseSchema.shape.address,
    instructions: z.string().trim().max(600).default(""),
  }),
  z.object({
    action: z.literal("availability"),
    id: z.uuid(),
    active: z.enum(["true", "false"]),
  }),
  z.object({ action: z.literal("rate"), rate: rateSchema }),
  z.object({ action: z.literal("claim"), code: short }),
  z.object({
    action: z.literal("offer"),
    originCode: station,
    destinationCode: station,
    revision: z.uuid().optional(),
    total: amount.optional(),
    terms: short,
    transit: short,
  }),
  z.object({ action: z.enum(["confirm", "decline", "cancel"]) }),
  z.object({
    action: z.literal("advance"),
    station,
    number: short.max(80).optional(),
    leg: z.string().trim().max(300).optional(),
    note: short,
  }),
]);
export type Desk = {
  role: Role | null;
  members: Member[];
  queues: {
    pending: number;
    failed: number;
    sent: number;
    enabled: boolean;
  } | null;
  payments?: import("./commerce").Method[];
  quotes: Quote[];
  warehouses: Warehouse[];
  rates: Rate[];
};
