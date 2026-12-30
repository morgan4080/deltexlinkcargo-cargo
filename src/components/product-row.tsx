"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Amount, Editor, Save } from "./commerce";
import { listingPath, type Item } from "@/lib/commerce";
import { pricingRule } from "@/lib/catalogue";
import { money } from "@/lib/freight";
import { productCurrency } from "@/lib/pricing";

function CatalogueFields({ row, done }: { row: Item; done: () => void }) {
  const p = row.data,
    c = p.catalogue!,
    stock = c.stockType ?? c.furniture,
    rule = pricingRule(c);
  const [sale, choose] = useState<string>(rule.sale);
  return (
    <Save row={row} action="catalogue-edit" label="Save listing" onSave={done}>
      <div className="shop-fields">
        <label>
          Display name
          <input name="name" required maxLength={160} defaultValue={p.name} />
        </label>
        <label>
          Manufacturer
          <input
            name="manufacturer"
            required
            maxLength={100}
            defaultValue={p.manufacturer || c.brand}
          />
        </label>
        <label>
          Category
          <input
            name="category"
            required
            maxLength={80}
            defaultValue={p.category || c.section}
          />
        </label>
        {!c.staffOnly && (
          <label>
            Pricing
            <select
              name="sale"
              value={sale}
              onChange={(e) => choose(e.target.value)}
            >
              {stock && <option value="request">Price on request</option>}
              <option value="single">
                {stock === "parcel" ? "Single parcel" : "Single item"}
              </option>
              {stock !== "parcel" && (
                <option value="wholesale">Wholesale</option>
              )}
              {!stock && !c.airOnly && (
                <option value="tiered">Single item + wholesale</option>
              )}
            </select>
          </label>
        )}
        <label>
          Short description
          <textarea
            required
            name="description"
            maxLength={900}
            defaultValue={p.description}
          />
        </label>
        <label>
          Full description
          <textarea
            required
            name="longDescription"
            maxLength={5000}
            defaultValue={p.longDescription}
          />
        </label>
        {!c.staffOnly && (sale === "wholesale" || sale === "tiered") && (
          <Amount
            name="moq"
            label="Minimum wholesale quantity (MOQ)"
            min={2}
            value={rule.threshold}
          />
        )}
        {stock && sale !== "request" && (
          <Amount
            price
            label={
              stock === "parcel"
                ? "Whole parcel price (KES)"
                : "Price per sale unit (KES)"
            }
            name="price"
            value={p.price}
          />
        )}
      </div>
      {stock ? (
        <p>
          {stock === "parcel"
            ? "Price covers the complete parcel."
            : "The same price applies to each variant, before transport."}{" "}
          Stock is shared with the linked listings.
        </p>
      ) : c.staffOnly ? (
        <p>Internal reference only. These prices are not published.</p>
      ) : c.boxOnly ? (
        <p>
          Enter the delivered KES price per box of six tins, including air
          freight.
        </p>
      ) : c.airOnly ? (
        <p>
          Air only · Enter the delivered KES price per pack. The six-pack total
          is calculated automatically.
        </p>
      ) : (
        <p>
          Enter delivered KES prices per unit. Quantities combine across
          variants of this product.
        </p>
      )}
      <div className="variant-prices">
        {c.variants.map((v, i) => (
          <div key={v.code}>
            {c.airOnly && (
              <Image
                src={v.image}
                width={112}
                height={112}
                unoptimized
                style={{ objectFit: "contain", display: "block" }}
                alt={v.label}
              />
            )}
            <strong>{v.label}</strong>{" "}
            <small>
              {v.code} · {v.finish}
            </small>
            {stock ? (
              <small>
                {v.remaining} of {v.quantity} remaining
              </small>
            ) : c.staffOnly || c.airOnly ? (
              <div className="shop-fields">
                <Amount
                  price
                  name={"air" + i}
                  label={c.boxOnly ? "Air per box" : "Air per tin"}
                  value={c.boxOnly ? v.casePrice : v.air}
                />
                {!c.airOnly && (
                  <Amount
                    price
                    name={"case" + i}
                    label="Per six tins"
                    value={v.casePrice}
                  />
                )}
              </div>
            ) : (
              <div className="shop-fields">
                {(["retail", "wholesale"] as const).map(
                  (t) =>
                    (t === "retail"
                      ? sale !== "wholesale"
                      : sale !== "single") && (
                      <fieldset key={t}>
                        <legend>
                          {t === "retail" ? "Single item" : "Wholesale"}
                        </legend>
                        <div className="shop-fields">
                          <Amount
                            price
                            label="Sea · KES"
                            name={t + i + "sea"}
                            value={v[t]?.[0]}
                          />
                          <Amount
                            price
                            label="Air · KES"
                            name={t + i + "air"}
                            value={v[t]?.[1]}
                          />
                        </div>
                      </fieldset>
                    ),
                )}
              </div>
            )}
            {v.source && (
              <a href={v.source} target="_blank" rel="noopener noreferrer">
                Product reference ↗
              </a>
            )}
          </div>
        ))}
      </div>
      {!c.staffOnly && (
        <label className="publish">
          <input name="active" type="checkbox" defaultChecked={row.active} />{" "}
          Publish listing
        </label>
      )}
    </Save>
  );
}
export function ProductRow({ row }: { row: Item & { kes: string | null } }) {
  const p = row.data,
    c = p.catalogue;
  const [open, setOpen] = useState(false),
    [saved, save] = useState(false);
  const photo = p.gallery?.[0] || p.image || c?.variants[0]?.image;
  const rule = c ? pricingRule(c) : null;
  const unit = c?.staffOnly
    ? "Reference"
    : (c?.stockType ?? c?.furniture) === "parcel"
      ? "Parcel"
      : rule?.sale === "tiered"
        ? "Wholesale from " + rule.threshold
        : (rule?.minimum ?? p.moq ?? 1) > 1
          ? "MOQ " + (rule?.minimum ?? p.moq)
          : p.kind === "Pallet"
            ? "Pallet"
            : "Single";
  return (
    <article className="sheet product-row">
      <button
        type="button"
        className="product-summary"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          save(false);
        }}
      >
        {photo ? (
          <Image alt="" src={photo} unoptimized width={56} height={56} />
        ) : (
          <span />
        )}
        <span>
          <strong>{p.name}</strong>
          <small>
            {p.category || c?.section || "Other"} · {unit}
          </small>
        </span>
        <span className="row-price">
          {p.price
            ? money(p.price, c ? "KES" : productCurrency(p))
            : "Price on request"}
          {!c && row.kes && <small>{money(Number(row.kes), "KES")}</small>}
        </span>
        <span className="row-status" data-active={row.active}>
          {row.active ? "Published" : "Staff only"}
        </span>
        <span className="row-edit">{open ? "Close" : "Edit"}</span>
      </button>
      {saved && <p role="status">Changes saved.</p>}
      {open && (
        <div className="product-form" key={row.version}>
          {row.active && (
            <Link href={listingPath(row.id)} target="_blank">
              View listing ↗
            </Link>
          )}
          {c ? (
            <CatalogueFields row={row} done={() => save(true)} />
          ) : (
            <Editor
              type="product"
              product={row}
              inline
              onSaved={() => save(true)}
            />
          )}
        </div>
      )}
    </article>
  );
}
