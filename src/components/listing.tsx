"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { ProductGallery } from "./product-gallery";
import type { Item } from "@/lib/commerce";
import { listingPath } from "@/lib/commerce";
import { converted, estimates, productCurrency } from "@/lib/pricing";
import { useShipment } from "./shipment";
import { Icon } from "./icon";
import type { ReactNode } from "react";

export function Listing({
  row,
  others,
  checkout,
}: {
  row: Item;
  others: Item[];
  checkout: (
    fields: ReactNode,
    disabled: boolean,
    selection: string,
  ) => ReactNode;
}) {
  const { format, market, currency } = useShipment();
  const p = row.data,
    bulk = p.kind === "Pallet",
    unit = bulk ? "pallet" : "item";
  const params = useSearchParams();
  const minimum = p.moq ?? 1;
  const [qty, setQty] = useState(() =>
    Math.max(
      minimum,
      Math.min(Math.floor(Number(params.get("qty"))) || 1, row.stock, 10000),
    ),
  );
  const [preferred, choose] = useState(
    params.get("mode") === "Air" ? "Air" : "Sea",
  );
  const options = estimates(p, qty, market.lanes);
  const selected = options.find((l) => l.mode === preferred) ?? options[0];
  const volume = (p.length * p.width * p.height) / 1e6;
  const base = productCurrency(p);
  const fx = market.fx.find((f) => f.currency === base);
  const feeRate =
    selected?.currency === "KES"
      ? 1
      : market.fx.find((f) => f.currency === selected?.currency)?.rate;
  const total =
    selected && fx && feeRate
      ? (Math.round(p.price * qty * fx.rate * 100) +
          Math.round(selected.shipping * feeRate * 100)) /
        100
      : undefined;
  const target = market.fx.find((f) => f.currency === currency);
  const complete = !!(p.weight && p.length && p.width && p.height);
  return (
    <div className="product-view">
      <div className="crumb">
        <Link href="/marketplace">Marketplace</Link>
        <span>/</span>
        {bulk ? "Bulk pallets" : "Single items"}
      </div>
      <div className="product-layout">
        <div className="product-media">
          <ProductGallery product={p} />
          <div className="product-spec">
            <h2>Product details</h2>
            <p>{p.longDescription || p.description}</p>
            {complete && (
              <>
                <h3>
                  {p.estimated
                    ? "Estimated packed measurements"
                    : "Packed measurements"}{" "}
                  per {unit}
                </h3>
                <dl>
                  <div>
                    <dt>Weight</dt>
                    <dd>{p.weight} kg</dd>
                  </div>
                  <div>
                    <dt>Length × width × height</dt>
                    <dd>
                      {p.length} × {p.width} × {p.height} cm
                    </dd>
                  </div>
                  <div>
                    <dt>Volume</dt>
                    <dd>{Number(volume.toFixed(5))} m³</dd>
                  </div>
                </dl>
              </>
            )}
          </div>
        </div>
        <div className="product-info">
          <div className="tag">
            {bulk ? p.pack + " items per pallet" : "Single item"}
          </div>
          <h1>{p.name}</h1>
          <p>{p.description}</p>
          {minimum > 1 && (
            <p>
              Wholesale · Minimum {minimum} {unit}s
            </p>
          )}
          <div className="product-price">
            {format(p.price, base)} <small>per {unit}</small>
          </div>
          {bulk && (
            <small>
              {format(p.price / p.pack, base)} per item · Sold by the pallet
            </small>
          )}
          <div className="buy-row">
            <strong>Quantity</strong>
            <div className="stepper">
              <button
                type="button"
                disabled={qty <= minimum}
                onClick={() => setQty(qty - 1)}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <input
                type="number"
                aria-label="Quantity"
                min={minimum}
                max={row.stock}
                value={qty || ""}
                disabled={!row.stock}
                onChange={(e) =>
                  setQty(
                    Math.max(
                      0,
                      Math.min(Math.floor(+e.target.value), row.stock, 10000),
                    ),
                  )
                }
                onBlur={() => {
                  if (qty < minimum) setQty(minimum);
                }}
              />
              <button
                type="button"
                disabled={qty >= Math.min(row.stock, 10000)}
                onClick={() => setQty(qty + 1)}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
            <span>
              {row.stock >= minimum
                ? qty * p.pack + " item" + (qty * p.pack === 1 ? "" : "s")
                : "Sold out"}
            </span>
          </div>
          <h2>Delivery to Kenya</h2>
          <small>
            Estimated delivery from warehouse receipt in{" "}
            {p.origin === "China" ? "China" : "the UK"}
          </small>
          {/* Scope the radio group to this listing while Next retains other route trees. */}
          <form
            className="delivery-options"
            onSubmit={(event) => event.preventDefault()}
          >
            {(["Air", "Sea"] as const).map((mode) => {
              const rate = options.find((o) => o.mode === mode);
              return (
                <label
                  key={mode}
                  data-tone={mode.toLowerCase()}
                  className={selected?.mode === mode ? "chosen" : ""}
                >
                  <input
                    type="radio"
                    name="delivery-mode"
                    value={mode}
                    checked={selected?.mode === mode}
                    disabled={!rate}
                    onChange={() => choose(mode)}
                  />
                  <span>
                    <b>
                      <Icon name={mode} />
                      {mode} delivery
                    </b>
                    <small>
                      {rate?.minDays && rate?.maxDays
                        ? rate.minDays + "–" + rate.maxDays + " days"
                        : "Timing on request"}
                    </small>
                  </span>
                  <span>
                    <b>
                      {rate
                        ? format(rate.shipping, rate.currency)
                        : "On request"}
                    </b>
                    <small>
                      {rate &&
                        format(rate.unit, rate.currency) + " / " + rate.basis}
                    </small>
                  </span>
                </label>
              );
            })}
          </form>
          <div className="totals" aria-live="polite">
            <div>
              Goods <span>{format(p.price * qty, base)}</span>
            </div>
            {selected && (
              <div>
                {selected.mode} delivery ·{" "}
                {selected.basis === "CBM"
                  ? Number((volume * qty).toFixed(3)) + " CBM"
                  : Number((p.weight * qty).toFixed(3)) + " kg"}
                <span>{format(selected.shipping, selected.currency)}</span>
              </div>
            )}
            <div>
              <strong>Estimated total</strong>
              <strong>
                {total !== undefined ? format(total, "KES") : "On request"}
              </strong>
            </div>
          </div>
          {currency !== "KES" && total !== undefined && fx && (
            <small>
              Estimated payment · {converted(total, "KES", "KES", market.fx)}
            </small>
          )}
          {currency !== base && fx && (
            <small>
              Indicative FX · 1 {base} ≈ {format(1, base)} · {fx.effective}
              {target && target.effective !== fx.effective
                ? " / " + target.effective
                : ""}
            </small>
          )}
          <small>
            Pay in KES via M-PESA or NCBA, or in GBP by UK bank transfer. The
            rate is fixed when we issue your offer. Includes goods and
            international delivery. We confirm duties, local delivery and the
            final price before payment.
          </small>
          {row.stock >= minimum &&
            checkout(
              <>
                <input type="hidden" name="quantity" value={qty} />
                <input
                  type="hidden"
                  name="mode"
                  value={selected?.mode ?? preferred}
                />
                {selected && (
                  <input
                    type="hidden"
                    name="rateRevision"
                    value={selected.revision}
                  />
                )}
                <label>
                  Delivery town in Kenya
                  <input
                    required
                    name="notes"
                    maxLength={120}
                    placeholder="e.g. Nairobi"
                  />
                </label>
              </>,
              qty < minimum || qty > row.stock,
              "&qty=" +
                Math.max(minimum, qty) +
                "&mode=" +
                (selected?.mode ?? preferred),
            )}
        </div>
      </div>
      {others.length > 0 && (
        <section className="related-items">
          <h2>More from the marketplace</h2>
          <div>
            {others.slice(0, 3).map((o) => (
              <div key={o.id}>
                <ProductGallery product={o.data} />
                <Link href={listingPath(o.id)}>{o.data.name} ↗</Link>
                <small>{format(o.data.price, productCurrency(o.data))}</small>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
