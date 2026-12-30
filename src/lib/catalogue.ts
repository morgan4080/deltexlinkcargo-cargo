export interface Variant {
  generated?: boolean;
  photoNote?: string;
  collection?: string;
  finish?: string;
  quantity?: number;
  remaining?: number;
  code: string;
  label: string;
  image: string;
  gallery?: string[];
  source?: string;
  retail?: [number, number];
  wholesale?: [number, number];
  air?: number;
  casePrice?: number;
}
export type Catalogue = {
  specifications?: Record<string, string>;
  stockType?: "parcel" | "piece";
  lotId?: string;
  furniture?: "parcel" | "piece";
  section: string;
  brand: string;
  variants: Variant[];
  staffOnly?: boolean;
  airOnly?: boolean;
  boxOnly?: boolean;
  advancedRevision?: string;
  minimum?: number;
  edited?: boolean;
  sale?: "single" | "wholesale" | "tiered" | "request";
};
export function pricingRule(c: Catalogue) {
  const stock = c.stockType ?? c.furniture;
  const sale =
    c.sale ??
    (stock ? "request" : c.variants[0]?.retail ? "tiered" : "wholesale");
  const threshold = c.minimum ?? (stock ? 2 : 51);
  return { sale, threshold, minimum: sale === "wholesale" ? threshold : 1 };
}
export type Mix = Record<string, number>;
export function quoteMix(c: Catalogue, quantities: Mix, mode: "Sea" | "Air") {
  if (
    c.staffOnly ||
    (c.airOnly && mode !== "Air") ||
    !quantities ||
    typeof quantities !== "object" ||
    Array.isArray(quantities)
  )
    return;
  const entries = Object.entries(quantities);
  if (!entries.length || entries.length > c.variants.length) return;
  const quantity = entries.reduce((sum, [, n]) => sum + n, 0);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000)
    return;
  const { sale, threshold, minimum } = pricingRule(c);
  if (quantity < minimum || sale === "request") return;
  const tier =
    sale === "wholesale" || (sale === "tiered" && quantity >= threshold)
      ? "wholesale"
      : "retail";
  let cents = 0;
  const lines = [];
  for (const [code, n] of entries) {
    const variant = c.variants.find((v) => v.code === code);
    const unit = c.airOnly
      ? c.boxOnly
        ? variant?.casePrice
        : variant?.air
      : variant?.[tier]?.[mode === "Sea" ? 0 : 1];
    if (!variant || !unit || !Number.isSafeInteger(n) || n < 1) return;
    cents += Math.round(unit * 100) * n;
    lines.push({ variant, quantity: n, unit });
  }
  return { quantity, tier, lines, total: cents / 100 };
}

// Preserve the supplier’s units. Never infer a missing unit or a dose.
export function packDetails(label: string) {
  const rows: [string, string][] = [];
  const pack = label.match(
    /\b(\d+)\s*[×x]\s*(\d+(?:\.\d+)?)\s*(ml|kg|g|tablets?)\b/i,
  );
  if (pack) {
    const [, count, each, unit] = pack;
    rows.push(
      ["Pack", count + " × " + each + " " + unit],
      ["Total per pack", Number((+count * +each).toFixed(2)) + " " + unit],
    );
  } else {
    const sizes = label.match(
      /\b\d+(?:\.\d+)?\s*(?:kg|ml|g|litres?|l|capsules?|tablets?|softgels?|gummies|chews|sachets?|pcs|tins?)\b/gi,
    );
    if (sizes) rows.push(["Pack contents", sizes.join(" · ")]);
  }
  const servings = label.match(/\b(\d+)\s*(?:servings?|serves?)\b/i);
  if (servings) rows.push(["Listed servings", servings[1]]);
  return rows;
}
