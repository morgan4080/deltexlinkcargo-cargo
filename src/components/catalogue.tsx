"use client";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { type Item } from "@/lib/commerce";
import { money } from "@/lib/freight";
import { pricingRule, packDetails, quoteMix, type Mix } from "@/lib/catalogue";
import { ProductGallery } from "./product-gallery";
import { useShipment } from "./shipment";

export function CatalogueProduct({
  row,
  checkout,
}: {
  row: Item;
  checkout: (
    fields: ReactNode,
    disabled: boolean,
    selection: string,
  ) => ReactNode;
}) {
  const { format, currency } = useShipment();
  const p = row.data,
    c = p.catalogue!,
    options = c.variants;
  const { sale, threshold, minimum } = pricingRule(c);
  const params = useSearchParams();
  const [mode, choose] = useState<"Air" | "Sea">(
    c.airOnly || params.get("mode") === "Air" ? "Air" : "Sea",
  );
  const [focus, select] = useState(
    options.find(
      (x) =>
        x.code === (params.get("variant") || params.get("mix")?.split(":")[0]),
    ) ?? options[0],
  );
  const [adding, add] = useState(false);
  const [amounts, set] = useState<Mix>(() => {
    const initial: Mix = {};
    for (const part of (params.get("mix") || "").split(",")) {
      const [code, q] = part.split(":");
      if (
        options.some((v) => v.code === code) &&
        Number.isInteger(+q) &&
        +q > 0 &&
        +q <= 10000
      )
        initial[code] = +q;
    }
    return Object.keys(initial).length ? initial : { [focus.code]: minimum };
  });
  const quantities = Object.fromEntries(
    Object.entries(amounts).filter(([, n]) => n > 0),
  );
  const total = Object.values(quantities).reduce((a, b) => a + b, 0);
  const result = quoteMix(c, quantities, mode);
  const selection =
    "&mode=" +
    mode +
    "&mix=" +
    Object.entries(quantities)
      .map(([code, n]) => code + ":" + n)
      .join(",");
  const tier =
    sale === "wholesale" || (sale === "tiered" && total >= threshold)
      ? "wholesale"
      : "retail";
  const update = (code: string, n: number) =>
    set({ ...amounts, [code]: Math.max(0, Math.min(10000, Math.floor(n))) });
  function pick(code: string) {
    const next = options.find((o) => o.code === code)!;
    if (!quantities[next.code])
      set(
        adding
          ? { ...amounts, [next.code]: 1 }
          : {
              ...amounts,
              [focus.code]: 0,
              [next.code]: amounts[focus.code] || 1,
            },
      );
    select(next);
    add(false);
  }
  const price = (sum: number) => format(sum, "KES");
  return (
    <div className="product-view catalogue">
      <div className="crumb">
        <Link href="/marketplace">Marketplace</Link> / {c.section}
      </div>
      <div className="product-layout">
        <div className="product-media">
          <ProductGallery
            key={focus.code}
            product={{
              ...p,
              image: focus.image,
              gallery: focus.gallery ?? p.gallery,
              name: c.airOnly ? p.name + " · " + focus.label : p.name,
            }}
          />
          <small>
            {c.airOnly
              ? "Manufacturer image · " + focus.label
              : focus.source
                ? "Manufacturer reference photo. Pack size or flavour may differ."
                : "AI illustration of the category. Actual packaging may differ."}
          </small>
          <div className="product-spec">
            <h2>Product details</h2>
            <strong>{focus.label}</strong>
            <dl>
              <div>
                <dt>Origin</dt>
                <dd>United Kingdom</dd>
              </div>
              <div>
                <dt>Collection</dt>
                <dd>{c.section}</dd>
              </div>
              {packDetails(focus.label).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
              {sale !== "wholesale" && focus.retail && (
                <div>
                  <dt>
                    {sale === "tiered"
                      ? "Retail · 1–" + (threshold - 1) + " units"
                      : "Single item"}
                  </dt>
                  <dd>
                    {money(focus.retail[0], "KES")} sea ·{" "}
                    {money(focus.retail[1], "KES")} air
                  </dd>
                </div>
              )}
              {c.airOnly ? (
                <>
                  <div>
                    <dt>
                      {c.boxOnly ? "Per tin (equivalent)" : "Air · per pack"}
                    </dt>
                    <dd>{money(focus.air!, "KES")}</dd>
                  </div>
                  <div>
                    <dt>Box of six</dt>
                    <dd>{money(focus.casePrice!, "KES")}</dd>
                  </div>
                </>
              ) : (
                sale !== "single" && (
                  <div>
                    <dt>Wholesale · {threshold}+ units</dt>
                    <dd>
                      {money(focus.wholesale![0], "KES")} sea ·{" "}
                      {money(focus.wholesale![1], "KES")} air
                    </dd>
                  </div>
                )
              )}
            </dl>
            <p>{p.longDescription}</p>
            {focus.source && (
              <a href={focus.source} target="_blank" rel="noopener noreferrer">
                Manufacturer’s product information ↗
              </a>
            )}
          </div>
        </div>
        <div className="product-info">
          <div className="tag">
            UK to Kenya ·{" "}
            {sale === "single"
              ? "Single item"
              : sale === "tiered"
                ? "Retail & wholesale"
                : "Wholesale only"}
          </div>
          <h1>{p.name}</h1>
          <div className="product-price">
            {price(
              c.boxOnly
                ? focus.casePrice!
                : c.airOnly
                  ? focus.air!
                  : focus[tier]![mode === "Sea" ? 0 : 1],
            )}{" "}
            <small>
              per {c.boxOnly ? "box" : "unit"} · {tier}
            </small>
          </div>
          <p>
            {sale === "single"
              ? c.boxOnly
                ? "Minimum order of 1 box (6 × 800 g). Enter quantities in whole boxes."
                : "Available individually."
              : sale === "tiered"
                ? "Retail for 1–" +
                  (threshold - 1) +
                  " units. Wholesale from " +
                  threshold +
                  "."
                : "Minimum order of " + minimum + " units."}{" "}
            {options.length > 1 &&
              sale !== "single" &&
              "Mix variants of this product to reach the threshold."}
          </p>
          {c.airOnly && (
            <div className="stage-picker" role="group" aria-label="Pack stages">
              {options.map((v, i) => (
                <button
                  type="button"
                  key={v.code}
                  aria-pressed={v === focus}
                  disabled={adding && !!quantities[v.code]}
                  onClick={() => pick(v.code)}
                >
                  <Image
                    src={v.image}
                    width={88}
                    height={88}
                    alt=""
                    unoptimized
                  />
                  Stage {i + 1}
                </button>
              ))}
            </div>
          )}
          <label>
            {adding ? "Add a variant" : "Choose a variant"}
            <select
              value={adding ? "" : focus.code}
              onChange={(e) => pick(e.target.value)}
            >
              {adding && (
                <option disabled value="">
                  Choose another option
                </option>
              )}
              {options.map((v) => (
                <option
                  key={v.code}
                  disabled={adding && !!quantities[v.code]}
                  value={v.code}
                >
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <div className="mix-options">
            {options
              .filter((v) => v === focus || quantities[v.code])
              .map((v) => (
                <label key={v.code}>
                  <span>
                    {v.label}
                    <small>
                      {price(
                        c.boxOnly
                          ? v.casePrice!
                          : c.airOnly
                            ? v.air!
                            : v[tier]![mode === "Sea" ? 0 : 1],
                      )}{" "}
                      each
                    </small>
                  </span>
                  <input
                    aria-label={"Quantity for " + v.label}
                    type="number"
                    min={0}
                    max={10000}
                    value={amounts[v.code] || ""}
                    placeholder="0"
                    onChange={(e) => update(v.code, Number(e.target.value))}
                  />
                </label>
              ))}
          </div>
          {options.length > 1 && (
            <>
              <button
                type="button"
                className="light"
                disabled={
                  !adding && Object.keys(quantities).length === options.length
                }
                onClick={() => add(!adding)}
              >
                {adding ? "Cancel addition" : "+ Add another variant"}
              </button>
              <small>Set a quantity to zero to remove it.</small>
            </>
          )}
          <div className="delivery-options">
            {(["Sea", "Air"] as const).map((m, i) => {
              if (c.airOnly && m === "Sea") return null;
              const sum = quoteMix(c, quantities, m);
              return (
                <label key={m}>
                  <input
                    type="radio"
                    name="transit"
                    checked={mode === m}
                    onChange={() => choose(m)}
                  />
                  <span>
                    {m} · {i ? "7–10 days" : "45 days"}
                  </span>
                  <strong>{sum ? price(sum.total) : "—"}</strong>
                </label>
              );
            })}
          </div>
          <div className="totals" aria-live="polite">
            <div>
              {total}{" "}
              {c.boxOnly
                ? total === 1
                  ? "box"
                  : "boxes"
                : total === 1
                  ? "unit"
                  : "units"}{" "}
              · {tier} <span>Freight included</span>
            </div>
            <div>
              Order total{" "}
              <strong>{result ? money(result.total, "KES") : "—"}</strong>
            </div>
          </div>
          {!result && (
            <p role="alert">
              Choose between {minimum} and 10,000{" "}
              {c.boxOnly ? "boxes" : "units"}.
            </p>
          )}
          <small>
            {currency !== "KES" && "Display conversions are indicative. "}We
            confirm availability and delivery to your town before payment in KES
            or GBP.
          </small>
          {!adding &&
            checkout(
              <>
                <input type="hidden" name="mode" value={mode} />
                <input
                  type="hidden"
                  name="mix"
                  value={JSON.stringify(quantities)}
                />
                <input type="hidden" name="quantity" value={total} />
                <label>
                  Delivery town in Kenya
                  <input
                    name="notes"
                    required
                    maxLength={120}
                    placeholder="e.g. Nairobi"
                  />
                </label>
              </>,
              !result,
              selection,
            )}
        </div>
      </div>
    </div>
  );
}
