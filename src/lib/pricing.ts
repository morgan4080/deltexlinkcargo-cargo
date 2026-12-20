import { money, calculate, type Rate } from "./freight";
import type { Product } from "./commerce";
export type Fx = {
  currency: string;
  rate: number;
  effective: string;
  version: string;
};
export type Lane = Pick<
  Rate,
  | "mode"
  | "unit"
  | "currency"
  | "basis"
  | "base"
  | "minDays"
  | "maxDays"
  | "revision"
> & { market: string; warehouse: string };
export type Settlement = {
  total: number;
  currency: "KES";
  fx?: { amount: number; currency: string; rate: number; effective: string };
};
export function fxLabel(fx: NonNullable<Settlement["fx"]>) {
  return (
    money(fx.amount, fx.currency) +
    " · 1 " +
    fx.currency +
    " = " +
    fx.rate +
    " KES · " +
    fx.effective
  );
}
export type Prices = { fx: Fx[]; lanes: Lane[] };
export function converted(value: number, from: string, to: string, fx: Fx[]) {
  const factor = (code: string) =>
    code === "KES" ? 1 : fx.find((r) => r.currency === code)?.rate;
  const source = factor(from),
    target = factor(to);
  if (to === from) return money(value, from);
  if (!source || !target) return "Rate unavailable";
  return money((value * source) / target, to);
}
export const productCurrency = (product: Pick<Product, "origin">) =>
  product.origin === "China" ? "CNY" : "GBP";
export function estimates(p: Product, qty: number, lanes: Lane[]) {
  if (
    !p.weight ||
    !p.length ||
    !p.width ||
    !p.height ||
    !Number.isInteger(qty) ||
    qty <= 0
  )
    return [];
  return lanes
    .filter((l) => l.market === (p.origin ?? "United Kingdom"))
    .map((l) => {
      const calc = calculate(
        {
          product: p.name,
          origin: l.market,
          destination: "Kenya",
          mode: l.mode,
          weight: p.weight * qty,
          mass: "kg",
          packages: [
            { pieces: qty, unit: "cm", size: [p.length, p.width, p.height] },
          ],
        },
        l,
      );
      return {
        ...l,
        shipping: calc.total,
        total:
          l.currency !== productCurrency(p)
            ? undefined
            : (Math.round(p.price * 100) * qty + Math.round(calc.total * 100)) /
              100,
      };
    })
    .sort(
      (a, b) =>
        a.shipping - b.shipping || a.warehouse.localeCompare(b.warehouse),
    );
}
