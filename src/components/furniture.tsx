"use client";
import { ProductGallery } from "./product-gallery";
import { pricingRule } from "@/lib/catalogue";
import { useShipment } from "./shipment";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { type Item, listingPath } from "@/lib/commerce";

export function Furniture({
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
  const params = useSearchParams();
  const p = row.data,
    c = p.catalogue!,
    lot = c.stockType === "parcel";
  const boards = c.lotId === "shower-boards";
  const dunelm = c.lotId === "dunelm";
  const taps = c.lotId === "kitchen-taps";
  const pairs = taps && c.brand === "Lamona";
  const { format } = useShipment();
  const { minimum } = pricingRule(c);
  const variants = c.variants;
  const singleModel = variants.length === 1 && !!c.specifications;
  const [code, select] = useState(params.get("variant"));
  const v =
    variants.find((x) => x.code === code) ??
    variants.find((x) => x.image === p.image && x.remaining) ??
    variants.find((x) => x.remaining) ??
    variants[0];
  const [qty, setQty] = useState(
    lot
      ? 1
      : Math.min(
          v.remaining!,
          Math.max(minimum, Math.floor(Number(params.get("qty"))) || 1),
        ),
  );
  const [mode, setMode] = useState(
    params.get("mode") === "Air" ? "Air" : "Sea",
  );
  const [query, search] = useState("");
  const matches = variants.filter((x) =>
    [x.code, x.label, x.collection, x.finish]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const parcel = others.find((i) => i.data.catalogue?.stockType === "parcel");
  const available = lot ? row.stock : v.remaining!;
  const valid =
    available > 0 &&
    Number.isInteger(qty) &&
    qty >= minimum &&
    qty <= available;
  return (
    <div className="product-view furniture">
      <div className="crumb">
        <Link href={"/marketplace?category=" + encodeURIComponent(c.section)}>
          {c.section}
        </Link>{" "}
        / {lot ? "Complete parcel" : taps ? v.code : v.collection}
      </div>
      <div className="product-layout">
        <div className="product-media">
          {singleModel ? (
            <ProductGallery product={p} />
          ) : (
            <div className="furniture-photo">
              <Image
                unoptimized
                fill
                src={v.image}
                alt={v.label + " · " + v.code}
              />
            </div>
          )}
          <div className="furniture-caption">
            <strong>{v.label}</strong>
            {v.photoNote && <small>{v.photoNote}</small>}
            {boards && (
              <small>
                {v.generated
                  ? "AI-generated illustration"
                  : "Supplier reference swatch"}{" "}
                · Confirm the actual finish before ordering.
              </small>
            )}
            <span>
              {v.code} · {v.finish}
            </span>
          </div>
        </div>
        <div className="product-info">
          <div className="tag">
            {singleModel
              ? (lot ? p.pack + " units · " : "") + c.brand + " · " + v.code
              : lot
                ? dunelm
                  ? p.pack + " pieces · " + variants.length + " stock lines"
                  : taps
                    ? p.pack + " units · " + variants.length + " stock codes"
                    : boards
                      ? "1,147 boards · 61 stock codes"
                      : "265 pieces · 57 designs"
                : v.collection + " · " + v.code}
          </div>
          <h1>{p.name}</h1>
          <div className="product-price">
            {p.price
              ? format(p.price, "KES") +
                (lot ? " per parcel" : pairs ? " per pair" : " per item")
              : "Price on request"}
          </div>
          {minimum > 1 && <p>Wholesale · Minimum {minimum} units</p>}
          {p.price && !lot && valid && (
            <p>Goods subtotal · {format(qty * p.price, "KES")}</p>
          )}
          <p>
            {taps || singleModel || dunelm
              ? p.description
              : lot
                ? boards
                  ? "The full parcel contains 701 Bushboard and 446 Wilsonart Shore bathroom wall panels. Browse the 42 finishes below to check sizes, edges and part numbers."
                  : "The complete lot includes 240 Halifax, 6 Halifax Grand, 3 Halifax Contrast and 16 Provence pieces. Three pieces have black-painted tops."
                : boards
                  ? "A bathroom wall panel for a tile-free finish. Check the size, material and edge profile against the supplier specification below."
                  : v.finish + ". " + v.label + "."}
          </p>
          {boards && !lot && (
            <div className="board-spec">
              <strong>Supplier specification · {v.code}</strong>
              <p>{v.finish}</p>
              {/delist/i.test(v.finish ?? "") && (
                <small>
                  Delisted range. Matching replacements may be limited.
                </small>
              )}
            </div>
          )}
          {!lot && variants.length > 1 && (
            <fieldset
              className={
                boards || taps || dunelm ? "designs board-options" : "designs"
              }
            >
              <legend>
                {dunelm
                  ? "Choose a colour or size"
                  : taps
                    ? pairs
                      ? "Choose handles"
                      : "Choose finish"
                    : boards
                      ? "Select a part number"
                      : "Select a design"}
              </legend>
              {variants.map((x) => (
                <button
                  type="button"
                  key={x.code}
                  aria-pressed={v.code === x.code}
                  aria-label={
                    boards || taps || dunelm
                      ? undefined
                      : x.label + " " + x.code
                  }
                  onClick={() => {
                    select(x.code);
                    setQty(Math.min(x.remaining ?? 0, minimum));
                  }}
                >
                  <Image
                    src={x.image}
                    width={72}
                    height={72}
                    unoptimized
                    alt=""
                  />
                  {boards || taps || dunelm ? (
                    <span>
                      <strong>{dunelm ? x.finish : x.code}</strong>
                      {dunelm ? x.remaining + " available" : x.finish}
                    </span>
                  ) : (
                    x.code
                  )}
                </button>
              ))}
            </fieldset>
          )}
          {!lot && (
            <label>
              {pairs ? "Quantity in pairs" : "Quantity"} · {available} available
              <input
                type="number"
                min={minimum}
                max={available}
                value={qty || ""}
                disabled={!available}
                onChange={(e) => setQty(Number(e.target.value))}
              />
            </label>
          )}
          <label>
            Preferred delivery to Kenya
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option>Sea</option>
              <option>Air</option>
            </select>
          </label>
          <p>
            We’ll confirm availability, transport options and the delivered
            price in KES before you pay.
          </p>
          {available < minimum ? (
            <strong>
              {lot
                ? "The full parcel is currently unavailable. Browse individual pieces below."
                : available
                  ? "Insufficient stock for the wholesale minimum."
                  : "This design is currently unavailable."}
            </strong>
          ) : valid ? (
            checkout(
              <>
                <input
                  type="hidden"
                  name="variant"
                  value={lot ? "PARCEL" : v.code}
                />
                <input type="hidden" name="mode" value={mode} />
                <input type="hidden" name="quantity" value={qty} />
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
              false,
              "&qty=" +
                qty +
                "&mode=" +
                mode +
                "&variant=" +
                (lot ? "PARCEL" : v.code),
            )
          ) : (
            <small role="alert">
              Enter a whole quantity between {minimum} and {available}.
            </small>
          )}
          {parcel && (
            <Link href={listingPath(parcel.id)}>
              Explore the complete parcel →
            </Link>
          )}
        </div>
      </div>
      <div className="product-spec">
        <h2>
          {dunelm
            ? "Overstock details"
            : singleModel
              ? "Specifications"
              : taps
                ? "Ordering details"
                : "Materials & finish"}
        </h2>
        <p>{p.longDescription}</p>
        {c.specifications && (
          <dl>
            {Object.entries(c.specifications).map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {dunelm && !lot && v.source && (
          <a href={v.source} target="_blank" rel="noopener noreferrer">
            View this design at Dunelm ↗
          </a>
        )}
        {singleModel && v.source && (
          <a href={v.source} target="_blank" rel="noopener noreferrer">
            Manufacturer specifications ↗
          </a>
        )}
      </div>
      {lot &&
        singleModel &&
        others
          .filter((i) => i.data.catalogue?.stockType === "piece")
          .map((i) => (
            <Link className="primary" key={i.id} href={listingPath(i.id)}>
              Request individual units →
            </Link>
          ))}
      {lot && !singleModel && (
        <section className="parcel-list">
          <h2>What’s in the parcel</h2>
          <input
            type="search"
            placeholder="Search designs or stock codes"
            aria-label="Find a piece"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div>
            {matches.map((x) => {
              const group = others.find(
                (i) =>
                  i.data.catalogue?.stockType === "piece" &&
                  i.data.catalogue.variants.some((y) => y.code === x.code),
              );
              return (
                <article key={x.code}>
                  <Image
                    src={x.image}
                    width={260}
                    height={260}
                    alt={x.label}
                    unoptimized
                  />
                  <small>
                    {x.code} · {x.quantity}{" "}
                    {taps && x.label.includes("(pair)") ? "pairs " : ""}in
                    parcel
                  </small>
                  <strong>{x.label}</strong>
                  <small>{x.finish}</small>
                  {x.photoNote && <small>{x.photoNote}</small>}
                  {boards && (
                    <small>
                      {x.generated ? "AI illustration" : "Reference swatch"}
                    </small>
                  )}
                  {group && (
                    <Link
                      prefetch={false}
                      href={listingPath(group.id) + "&variant=" + x.code}
                    >
                      {taps
                        ? "View item →"
                        : boards
                          ? "View panel →"
                          : "View individual piece →"}
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
          {!matches.length && <p>No matching designs.</p>}
        </section>
      )}
    </div>
  );
}
