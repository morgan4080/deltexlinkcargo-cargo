import { currencies } from "./commerce";
import { z } from "zod";

const field = (n: number) =>
  z
    .string()
    .trim()
    .max(n)
    .regex(
      /^[ -~\u00a0-ÿ’‘“”–—…€]*$/u,
      "Use Latin text without special symbols.",
    );
const decimal = z
  .string()
  .regex(
    /^\d{1,7}(\.\d{1,2})?$/,
    "Enter up to seven digits and two decimal places.",
  );
const fields = z.object({
  awb: field(25),
  destination: field(50),
  description: field(100),
  pcs: z.string().regex(/^[1-9]\d{0,4}$/, "Enter 1 to 99,999 pieces."),
  kg: decimal,
  price: decimal,
  basis: z.enum(["kg", "piece", "flat"]),
});
const line = fields.refine(
  (r) =>
    Number(r.price) > 0 &&
    (r.basis !== "kg" || Number(r.kg) > 0) &&
    amount(r) > 0,
  "Enter a positive charge and weight for per-kg lines.",
);
export const invoiceSchema = z
  .object({
    currency: z.enum(currencies).default("KES"),
    exchangeRate: z
      .string()
      .regex(
        /^\d{1,7}(\.\d{1,8})?$/,
        "Enter a positive exchange rate with up to eight decimal places.",
      )
      .optional(),
    requestId: z.uuid(),
    customer: field(80).min(1, "Enter the customer name."),
    contact: field(90),
    address: field(120),
    rep: field(60),
    via: field(50),
    awb: field(40),
    terms: field(120),
    lines: z.array(line).min(1).max(100),
  })
  .refine(
    (v) =>
      v.currency === "KES"
        ? Number(v.exchangeRate ?? 1) === 1
        : Number(v.exchangeRate) > 0,
    "Enter a valid exchange rate for the invoice currency.",
  )
  .refine(
    (v) =>
      v.currency === "KES" ||
      !v.exchangeRate ||
      convertedCents(total(v.lines), v.exchangeRate) > 0,
    "The KES equivalent must be positive and within range.",
  )
  .refine(
    (v) => total(v.lines) <= 999999999999,
    "Invoice exceeds 9,999,999,999.99.",
  );
export type Line = z.infer<typeof fields>;
export type Invoice = z.infer<typeof invoiceSchema>;
export type Summary = {
  currency: Invoice["currency"];
  exchangeRate: string | null;
  contact: string;
  paid: string | null;
  method: string | null;
  reference: string | null;
  recipient: string | null;
  mailId: string | null;
  mailStatus: "Queued" | "Sent" | "Failed" | null;
  mailed: string | null;
  serial: string;
  customer: string;
  date: string;
  total: string;
  awb: string;
};
export const paymentMethods = [
  "M-PESA",
  "Bank transfer",
  "Cash",
  "Other",
] as const;
export function matchesFullAmount(input: unknown, expectedCents: number) {
  if (typeof input !== "string" || !/^\d{1,14}(\.\d{1,2})?$/.test(input))
    return false;
  const [whole, fraction = ""] = input.split(".");
  return (
    Number.isSafeInteger(expectedCents) &&
    expectedCents > 0 &&
    Number(whole + fraction.padEnd(2, "0")) === expectedCents
  );
}
export function cents(value: string) {
  return Math.round(Number(value) * 100);
}
export function amount(l: Line) {
  const quantity =
    l.basis === "kg"
      ? cents(l.kg)
      : l.basis === "piece"
        ? Number(l.pcs) * 100
        : 100;
  const product = quantity * cents(l.price);
  return Number.isSafeInteger(product)
    ? Math.floor((product + 50) / 100)
    : Infinity;
}
export function total(lines: Line[]) {
  return lines.reduce((sum, l) => sum + amount(l), 0);
}
// Round the invoice total once at the stored decimal rate.
export function convertedCents(value: number, rate: string) {
  if (!Number.isSafeInteger(value) || !/^\d{1,7}(\.\d{1,8})?$/.test(rate))
    return NaN;
  const [whole, fraction = ""] = rate.split(".");
  const scaled = BigInt(whole + fraction.padEnd(8, "0"));
  const result = Number(
    (BigInt(value) * scaled + BigInt(50000000)) / BigInt(100000000),
  );
  return Number.isSafeInteger(result) ? result : NaN;
}
export function invoiceMoney(n: number, currency = "KES") {
  return Number.isFinite(n)
    ? (currency === "KES" ? "KSh " : currency + " ") +
        (n / 100).toLocaleString("en-GB", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
    : "—";
}
