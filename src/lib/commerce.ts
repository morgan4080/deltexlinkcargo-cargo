import { z } from "zod";
import { origins } from "./content";
import { modes } from "./freight";

const label = z.string().trim().min(1).max(120);
const note = z.string().trim().max(900);
const count = z.coerce.number().int().positive().max(10000);
const amount = z.coerce.number().positive().max(1e8).multipleOf(0.01);
export const currencies = ["KES", "GBP", "USD", "CNY", "EUR"] as const;
const currency = z.enum(currencies);
const link = z.url({ protocol: /^https?$/ }).max(1200);
export const methodSchema = z.object({
  name: label,
  kind: z.enum(["Paybill", "Bank", "Other"]),
  provider: label,
  account: label,
  instructions: note,
  currency,
});
export const productSchema = z
  .object({
    name: label,
    origin: z.enum(origins).default("United Kingdom"),
    category: z.string().trim().max(60).optional(),
    manufacturer: z.string().trim().max(80).optional(),
    kind: z.enum(["Single", "Pallet"]),
    moq: count.min(2).optional(),
    price: amount,
    purchasePrice: amount,
    purchaseBasis: z.enum(["item", "lot"]),
    pack: count,
    description: note.min(1),
    longDescription: z.string().trim().min(1).max(5000),
    estimated: z.preprocess((v) => v === "on", z.boolean()),
    weight: z.coerce.number().positive().max(50000).multipleOf(0.001),
    length: z.coerce.number().positive().max(3000),
    width: z.coerce.number().positive().max(3000),
    height: z.coerce.number().positive().max(3000),
    gallery: z
      .array(
        z.union([
          z.string().regex(/^\/api\/product-photos\/[a-f0-9-]{36}$/),
          z.string().regex(/^\/products\/[a-z-]+\.webp$/),
          link.refine((u) => u.startsWith("https://")),
        ]),
      )
      .max(10),
  })
  .refine((p) =>
    p.kind === "Pallet"
      ? p.pack > 1
      : p.pack === 1 && p.purchaseBasis === "item",
  );
export const sourceSchema = z.object({
  origin: z.enum(origins),
  mode: z.enum(modes),
  currency,
  budget: z.union([z.literal(""), amount]),
  notes: note,
  items: z
    .array(
      z.object({
        name: label,
        url: z.union([z.literal(""), link]),
        quantity: count,
        details: note,
      }),
    )
    .min(1)
    .max(20),
});
export const buySchema = z.object({ quantity: count, mode: z.enum(modes) });
export const offerSchema = z.object({
  total: amount,
  currency,
  terms: note.min(1),
});
export const receiptSchema = z.object({ method: z.uuid(), reference: label });
export type Method = z.infer<typeof methodSchema>;
export type Product = Omit<
  z.infer<typeof productSchema>,
  "origin" | "purchasePrice" | "purchaseBasis" | "gallery"
> & {
  origin?: (typeof origins)[number];
  catalogue?: import("./catalogue").Catalogue;
  sample?: boolean;
  image?: string;
  gallery?: string[];
  purchasePrice?: number;
  purchaseBasis?: "item" | "lot";
};
export const listingPath = (id: string) => "/marketplace?listing=" + id;
export type Listing<T> = {
  id: string;
  active: boolean;
  version: number;
  data: T;
};
export type Item = Listing<Product> & { stock: number };
export type Payment = Listing<Method>;
export const termsVersion = "2026-12-29-dual-currency";
export const steps = [
  "Requested",
  "Quoted",
  "Awaiting payment",
  "Payment review",
  "Paid",
  "Purchased",
  "At warehouse",
  "Shipped",
  "Delivered",
] as const;
export type OrderData = Omit<z.infer<typeof sourceSchema>, "budget"> & {
  site?: import("./site").Site;
  acceptedTerms?: string;
  budget?: number | "";
  product?: {
    stockCode?: string;
    lotId?: string;
    furnitureCode?: string;
    tier?: "retail" | "wholesale";
    estimate?: import("./pricing").Lane & { shipping: number; total?: number };
    id: string;
    pack: number;
    quantity: number;
    subtotal?: number;
    kes?: import("./pricing").Settlement & {
      goods: number;
      deliveryFx?: import("./pricing").Settlement["fx"];
    };
  };
  status: (typeof steps)[number] | "Cancelled";
  offer?: z.infer<typeof offerSchema> & {
    gbp?: import("./pricing").Settlement["fx"];
    fx?: import("./pricing").Settlement["fx"];
  };
  receipt?: {
    name: string;
    reference: string;
    clearedCents?: number;
    methodId?: string;
    methodVersion?: number;
    provider?: string;
    account?: string;
    currency?: "KES" | "GBP";
    total?: number;
  };
  history: { status: string; at: string; note: string }[];
};
export function paymentDue(offer: OrderData["offer"], method: Method) {
  if (!offer) return;
  if (method.currency === "KES" && offer.currency === "KES")
    return { currency: method.currency, total: offer.total };
  if (method.currency === "GBP" && method.kind === "Bank") {
    const total = offer.currency === "GBP" ? offer.total : offer.gbp?.amount;
    if (total) return { currency: method.currency, total };
  }
}
export type Order = {
  id: string;
  version: number;
  data: OrderData;
  customer: string;
};
