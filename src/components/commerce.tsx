"use client";
import { fxLabel, productCurrency } from "@/lib/pricing";
import { useShipment } from "./shipment";
import { Furniture } from "./furniture";
import { CatalogueProduct } from "./catalogue";
import { Listing } from "./listing";
import { FxManager } from "./fx-manager";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  useEffect,
  useState,
  useTransition,
  useRef,
  type ReactNode,
} from "react";
import { submitCommerce } from "@/app/commerce-actions";
import { origins } from "@/lib/content";
import { money, modes } from "@/lib/freight";
import {
  currencies,
  steps,
  type Item,
  type Order,
  type Payment,
} from "@/lib/commerce";
import {
  FurnitureCover,
  GalleryEditor,
  ProductGallery,
} from "./product-gallery";
import { listingPath } from "@/lib/commerce";
import { Icon } from "./icon";

export function Save({
  action,
  label,
  row,
  children,
  onSave,
  beforeSubmit,
  disabled = false,
}: {
  disabled?: boolean;
  beforeSubmit?: (form: HTMLFormElement) => boolean;
  action: string;
  label: string;
  row?: { id: string; version: number };
  children?: ReactNode;
  onSave?: () => void;
}) {
  const [busy, start] = useTransition(),
    [result, setResult] = useState<{ message?: string; error?: string }>({});
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (beforeSubmit && !beforeSubmit(form)) return;
        const data = new FormData(form);
        setResult({});
        start(async () => {
          try {
            const r = await submitCommerce(data);
            setResult(r);
            if (r.message) {
              if (!row) form.reset();
              if (action.startsWith("fx-"))
                window.dispatchEvent(new Event("deltex-rates"));
              onSave?.();
            }
          } catch {
            setResult({
              error: "Check your connection and refresh before trying again.",
            });
          }
        });
      }}
    >
      <input type="hidden" name="action" value={action} />
      {row && (
        <>
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="version" value={row.version} />
        </>
      )}
      {children}
      <button
        className={
          action === "cancel" || action === "reject" ? "light" : "primary"
        }
        disabled={busy || disabled}
      >
        {busy ? "Saving…" : label}
      </button>
      {result.error && <p role="alert">{result.error}</p>}
      {result.message && (
        <p role="status">
          {result.message}{" "}
          {["source", "buy"].includes(action) && (
            <Link href="/orders">View orders →</Link>
          )}
        </p>
      )}
    </form>
  );
}
function Select({
  name,
  label,
  list,
  value,
}: {
  name: string;
  label: string;
  list: readonly string[];
  value?: string;
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value}>
        {list.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function Amount({
  name,
  label,
  value,
  min = 1,
  optional = false,
  price = false,
}: {
  name: string;
  label: string;
  value?: number;
  min?: number;
  optional?: boolean;
  price?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type="number"
        required={!optional}
        min={price ? 0.01 : min}
        max={price ? 1e8 : name === "stock" ? 1e6 : 1e4}
        step={price ? ".01" : "1"}
        defaultValue={value}
      />
    </label>
  );
}
function Mode() {
  return <Select name="mode" label="Delivery to Kenya" list={modes} />;
}
function Currency({ value = "KES" }: { value?: string }) {
  return (
    <Select name="currency" label="Currency" list={currencies} value={value} />
  );
}
function SignIn({ page }: { page: string }) {
  return (
    <Link className="primary" href={"/login?next=" + encodeURIComponent(page)}>
      Customer sign in <Icon name="arrow" />
    </Link>
  );
}
export function Source({ customer }: { customer: boolean }) {
  const token = useSearchParams().get("item");
  const [lines, setLines] = useState([1]);
  const serial = useRef(1);
  const formArea = useRef<HTMLElement>(null);
  const router = useRouter();
  const [draftError, warn] = useState("");
  const [links, setLinks] = useState("");
  const [prefill, fill] = useState<
    Record<number, { name: string; url: string }>
  >({});
  const [restore, setRestore] = useState<[string, string][]>([]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        if (token) {
          const incoming = sessionStorage.getItem("deltex-item-" + token);
          if (incoming) {
            const { value, origin, at } = JSON.parse(incoming);
            sessionStorage.removeItem("deltex-item-" + token);
            if (Date.now() - at < 3600000) {
              const isLink = /^https?:\/\//i.test(value);
              const name = isLink
                ? (
                    new URL(value).pathname.split("/").filter(Boolean).pop() ??
                    ""
                  )
                    .replace(/\.html?$/i, "")
                    .replace(/[-_]+/g, " ")
                : value;
              setRestore([
                ["name", name.slice(0, 120)],
                ["url", isLink ? value : ""],
                [
                  "origin",
                  origin ??
                    (isLink &&
                    /(?:taobao|1688|alibaba|aliexpress)\.com$/i.test(
                      new URL(value).hostname,
                    )
                      ? "China"
                      : "United Kingdom"),
                ],
              ]);
              return;
            }
          }
        }
        const saved = sessionStorage.getItem("deltex-sourcing");
        if (!saved) return;
        const draft = JSON.parse(saved);
        if (Date.now() - draft.at > 3600000) {
          sessionStorage.removeItem("deltex-sourcing");
          return;
        }
        serial.current = draft.count;
        setLines(Array.from({ length: draft.count }, (_, i) => i + 1));
        setRestore(draft.fields);
      } catch {
        warn("Unable to restore a draft in this browser.");
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [token]);
  useEffect(() => {
    if (!restore.length || !formArea.current) return;
    const entries = [...restore];
    if (token)
      formArea.current.scrollIntoView({ block: "start", behavior: "instant" });
    formArea.current
      .querySelectorAll<HTMLInputElement>(
        "input:not([type=hidden]),select,textarea",
      )
      .forEach((el) => {
        const index = entries.findIndex(([name]) => el.name === name);
        if (index >= 0) el.value = entries.splice(index, 1)[0][1];
      });
    if (customer && !token) sessionStorage.removeItem("deltex-sourcing");
  }, [restore, customer, token]);
  function addLinks() {
    const urls = Array.from(new Set(links.trim().split(/\s+/).filter(Boolean)));
    if (
      !urls.length ||
      urls.some(
        (url) =>
          !/^https?:\/\//i.test(url) || !URL.canParse(url) || url.length > 1200,
      )
    ) {
      warn("Enter a valid product link on each line.");
      return;
    }
    const empty =
      lines.length === 1 &&
      Array.from(
        formArea.current!.querySelectorAll<HTMLInputElement>(
          "[name=url],[name=name],[name=details]",
        ),
      ).every((el) => !el.value);
    if (urls.length + (empty ? 0 : lines.length) > 20) {
      warn("Use up to 20 items per request.");
      return;
    }
    const values = { ...prefill };
    const added = urls.map((url) => {
      const parsed = new URL(url);
      const slug = parsed.pathname.split("/").filter(Boolean).pop() ?? "";
      const id = ++serial.current;
      values[id] = {
        url,
        name: slug
          .replace(/\.(html?|aspx)$/i, "")
          .replace(/[-_]+/g, " ")
          .slice(0, 120),
      };
      return id;
    });
    fill(values);
    setLines(empty ? added : [...lines, ...added]);
    setLinks("");
    warn("");
  }
  return (
    <div className="shop-split">
      <section ref={formArea} className="sheet sourcing-list" id="list">
        <h2>Your sourcing list</h2>
        <p>
          Use one list per country. Check the product name, quantity and options
          before you submit.
        </p>
        <details className="bulk-links">
          <summary>Add multiple links</summary>
          <label>
            Product links
            <textarea
              placeholder="One product link per line"
              value={links}
              onChange={(e) => setLinks(e.target.value)}
            />
          </label>
          <button type="button" className="light" onClick={addLinks}>
            Add links to list
          </button>
        </details>
        {draftError && <p role="alert">{draftError}</p>}

        <Save
          action="source"
          label={customer ? "Submit sourcing request" : "Save draft & sign in"}
          beforeSubmit={(form) => {
            if (links.trim()) {
              warn("Add the pasted links to your list first.");
              return false;
            }
            if (customer) return true;
            try {
              sessionStorage.setItem(
                "deltex-sourcing",
                JSON.stringify({
                  at: Date.now(),
                  count: lines.length,
                  fields: Array.from(new FormData(form)),
                }),
              );
              router.push("/login?next=sourcing");
            } catch {
              warn("Enable session storage to save a draft, or sign in first.");
            }
            return false;
          }}
          onSave={() => {
            setLines([++serial.current]);
            fill({});
            warn("");
          }}
        >
          <fieldset>
            <div className="shop-fields">
              <Select name="origin" label="Buy from" list={origins} />
              <Mode />
            </div>
            {lines.map((id, i) => (
              <div className="source-item" key={id}>
                <div className="row">
                  <h3>Item {i + 1}</h3>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      className="light"
                      onClick={() => setLines(lines.filter((k) => k !== id))}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <label>
                  Product link (optional)
                  <input
                    type="url"
                    placeholder="https://…"
                    name="url"
                    defaultValue={prefill[id]?.url}
                    maxLength={1200}
                  />
                </label>
                <div className="shop-fields">
                  <label>
                    Product name
                    <input
                      required
                      name="name"
                      maxLength={120}
                      defaultValue={prefill[id]?.name}
                    />
                  </label>
                  <Amount name="quantity" label="Quantity" value={1} />
                </div>
                <label>
                  Size, colour or alternatives
                  <textarea name="details" maxLength={900} />
                </label>
              </div>
            ))}
            <button
              type="button"
              className="light"
              disabled={lines.length >= 20}
              onClick={() => setLines([...lines, ++serial.current])}
            >
              + Add another item
            </button>
            <div className="shop-fields">
              <Amount
                name="budget"
                optional
                price
                label="Total budget (optional)"
              />
              <Currency />
            </div>
            <label>
              Delivery location in Kenya and special requests
              <textarea name="notes" maxLength={900} />
            </label>
          </fieldset>
          {!customer && (
            <small>
              Sign in to submit your list. We’ll keep this draft in this tab for
              one hour.
            </small>
          )}
        </Save>
      </section>
      <aside className="sheet">
        <div className="tag">How it works</div>
        <h3>01 · Share your list</h3>
        <p>
          Group products from the same origin. Include links or describe what
          you need.
        </p>
        <h3>02 · Review your offer</h3>
        <p>Check the total, currency and delivery terms before accepting.</p>
        <h3>03 · Follow your order</h3>
        <p>
          Submit your payment reference, then track purchase, warehouse receipt
          and delivery.
        </p>
        <Link href="/orders">My orders ↗</Link>
      </aside>
    </div>
  );
}
function categoryOf({ data: p }: Item) {
  return p.category || p.catalogue?.section || "Other";
}
function makerOf({ data: p }: Item) {
  const maker = p.manufacturer || p.catalogue?.brand;
  return !maker || maker === "UK range" ? "Unspecified" : maker;
}
function Facet({
  label,
  items,
  matching,
  field,
  selected,
  onChange,
}: {
  label: string;
  items: Item[];
  matching: Item[];
  field: (row: Item) => string;
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  const counts = new Map<string, number>();
  for (const item of matching)
    counts.set(field(item), (counts.get(field(item)) ?? 0) + 1);
  return (
    <fieldset>
      <legend>{label}</legend>
      {Array.from(new Set(items.map(field)))
        .sort()
        .map((k) => {
          const checked = selected.includes(k),
            count = counts.get(k) ?? 0;
          return (
            <label key={k}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && !count}
                onChange={() =>
                  onChange(
                    checked
                      ? selected.filter((x) => x !== k)
                      : [...selected, k],
                  )
                }
              />
              {k}
              <small>{count}</small>
            </label>
          );
        })}
    </fieldset>
  );
}
export function Shop({
  items,
  customer,
}: {
  items: Item[];
  customer: boolean;
}) {
  const [filter, setFilter] = useState("All"),
    [query, search] = useState("");
  const [limit, show] = useState(24);
  const initial = useSearchParams().get("category");
  const [sections, setSections] = useState<string[]>(
      initial && items.some((i) => categoryOf(i) === initial) ? [initial] : [],
    ),
    [makers, setMakers] = useState<string[]>([]),
    [expanded, expand] = useState(false);
  const listing = useSearchParams().get("listing");
  const { format } = useShipment();
  if (listing) {
    const row = items.find((i) => i.id === listing);
    if (!row)
      return (
        <div className="sheet">
          <h2>Listing unavailable</h2>
          <Link href="/marketplace">Browse products →</Link>
        </div>
      );
    const Detail = row.data.catalogue?.stockType
      ? Furniture
      : row.data.catalogue
        ? CatalogueProduct
        : Listing;
    return (
      <Detail
        key={row.id}
        row={row}
        others={items.filter(
          (i) =>
            i.id !== row.id &&
            (row.data.catalogue?.stockType
              ? !!i.data.catalogue?.stockType &&
                i.data.catalogue.lotId === row.data.catalogue.lotId
              : !i.data.catalogue),
        )}
        checkout={(fields, disabled, selection) =>
          customer ? (
            <Save
              disabled={disabled}
              action="buy"
              row={row}
              label={
                row.data.catalogue?.stockType
                  ? "Request a price"
                  : "Request sourcing quote"
              }
            >
              {fields}
            </Save>
          ) : (
            <SignIn page={listingPath(row.id).slice(1) + selection} />
          )
        }
      />
    );
  }
  const matched = items.filter((row) => {
    const p = row.data;
    return (
      (filter === "All" || p.kind === filter) &&
      (
        (p.origin === "China" ? "China" : "UK United Kingdom") +
        " " +
        p.name +
        " " +
        categoryOf(row) +
        " " +
        makerOf(row) +
        " " +
        p.description +
        " " +
        (p.catalogue?.variants
          .map((v) => [v.label, v.code, v.finish, v.collection].join(" "))
          .join(" ") ?? "")
      )
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  });
  const byCategory = (i: Item) =>
    !sections.length || sections.includes(categoryOf(i));
  const byMaker = (i: Item) => !makers.length || makers.includes(makerOf(i));
  const list = matched.filter(byCategory).filter(byMaker);
  const clear = () => {
    setSections([]);
    setMakers([]);
    setFilter("All");
    search("");
    show(24);
  };
  const active = sections.length + makers.length;
  return (
    <div className="store-layout">
      <aside className="shop-filters">
        <div>
          <strong>Filters</strong>
          <button
            type="button"
            aria-controls="facets"
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            Filters {active ? "(" + active + ")" : ""} {expanded ? "−" : "+"}
          </button>
          <button type="button" onClick={clear}>
            Clear all
          </button>
        </div>
        <div id="facets" data-open={expanded}>
          <Facet
            label="Category"
            items={items}
            matching={matched.filter(byMaker)}
            field={categoryOf}
            selected={sections}
            onChange={(v) => {
              setSections(v);
              show(24);
            }}
          />
          <Facet
            label="Manufacturer"
            items={items}
            matching={matched.filter(byCategory)}
            field={makerOf}
            selected={makers}
            onChange={(v) => {
              setMakers(v);
              show(24);
            }}
          />
        </div>
      </aside>
      <div className="shop-results">
        <div className="shop-tools">
          <strong role="status">
            {list.length} {list.length === 1 ? "product" : "products"}
          </strong>
          <div>
            {(items.some((i) => i.data.kind === "Pallet")
              ? ["All", "Single", "Pallet"]
              : []
            ).map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
              >
                {k === "Single"
                  ? "Single items"
                  : k === "Pallet"
                    ? "Bulk lots"
                    : "All products"}
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label="Search products or origin"
            placeholder="Search products, brands or variants"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              show(24);
            }}
          />
        </div>
        <div className="shop-grid">
          {list.slice(0, limit).map((row) => {
            const p = row.data;
            if (p.catalogue?.stockType) {
              const whole = p.catalogue.stockType === "parcel";
              const options = p.catalogue.variants;
              const match =
                query.trim() &&
                options.find(
                  (v) => v.code.toLowerCase() === query.trim().toLowerCase(),
                );
              const href =
                listingPath(row.id) +
                (match && !whole ? "&variant=" + match.code : "");
              return (
                <article
                  className={
                    p.catalogue.lotId === "shower-boards"
                      ? "sheet board-card"
                      : p.catalogue.lotId === "kitchen-taps"
                        ? "sheet tap-card"
                        : p.catalogue.specifications
                          ? "sheet tool-card"
                          : "sheet furniture-card"
                  }
                  key={row.id}
                >
                  <Link href={href} prefetch={false}>
                    <FurnitureCover
                      product={p}
                      code={match ? match.code : undefined}
                    />
                    <h2>{p.name}</h2>
                  </Link>
                  <p className="listing-description">{p.description}</p>
                  <strong>Price on request</strong>
                  <small>
                    {!row.stock
                      ? "Currently unavailable"
                      : whole
                        ? "One complete lot"
                        : row.stock +
                          (p.catalogue.lotId === "kitchen-taps" &&
                          p.catalogue.brand === "Lamona"
                            ? " pairs in stock"
                            : " in stock")}
                  </small>
                  <Link href={href} prefetch={false}>
                    {whole
                      ? "Explore the parcel"
                      : p.catalogue.lotId === "shower-boards"
                        ? "View panel"
                        : p.catalogue.lotId === "kitchen-taps"
                          ? options.length > 1
                            ? "Choose an option"
                            : "View item"
                          : options.length > 1
                            ? "Choose a design"
                            : p.catalogue.specifications
                              ? "View details"
                              : "View piece"}{" "}
                    →
                  </Link>
                </article>
              );
            }
            if (p.catalogue) {
              const vs = p.catalogue.variants;
              return (
                <article key={row.id} className="sheet catalogue">
                  <Link href={listingPath(row.id)} prefetch={false}>
                    <ProductGallery product={p} />
                    <h2>{p.name}</h2>
                  </Link>
                  <p className="listing-description">{p.description}</p>
                  <strong>From {format(p.price, "KES")} / unit</strong>
                  <small>
                    {vs[0].retail
                      ? "Retail · Wholesale from 51"
                      : "Wholesale · 51 units minimum"}{" "}
                    · Sea freight included
                  </small>
                  <Link prefetch={false} href={listingPath(row.id)}>
                    {vs.length > 1
                      ? "Explore " + vs.length + " variants"
                      : "Details & pricing"}{" "}
                    →
                  </Link>
                </article>
              );
            }
            return (
              <article key={row.id} className="sheet">
                <ProductGallery product={p} />
                <h2>
                  <Link href={listingPath(row.id)}>{p.name}</Link>
                </h2>
                {p.description && (
                  <p className="listing-description">{p.description}</p>
                )}
                <strong>
                  {format(p.price, productCurrency(p))} /{" "}
                  {p.kind === "Pallet" ? "pallet" : "item"}
                </strong>
                <Link href={listingPath(row.id)}>
                  View details &amp; delivery →
                </Link>
                {!row.stock ? (
                  <p>Sold out</p>
                ) : !customer ? (
                  <SignIn page={listingPath(row.id).slice(1)} />
                ) : (
                  <Save action="buy" row={row} label="Request sourcing quote">
                    <div className="shop-fields">
                      <Amount
                        name="quantity"
                        label={p.kind === "Pallet" ? "Pallets" : "Quantity"}
                        value={1}
                      />
                      <Mode />
                    </div>
                    <label>
                      Delivery town in Kenya
                      <input
                        name="notes"
                        required
                        maxLength={120}
                        placeholder="e.g. Nairobi"
                      />
                    </label>
                  </Save>
                )}
              </article>
            );
          })}
        </div>
        {limit < list.length && (
          <button
            type="button"
            className="primary"
            onClick={() => show(limit + 24)}
          >
            See more products
          </button>
        )}
        {!list.length && (
          <div className="sheet">
            <h2>No matching listings</h2>
            <button type="button" className="light" onClick={clear}>
              Reset filters
            </button>
            <Link href="/sourcing">Ask us to source an item →</Link>
          </div>
        )}
      </div>
    </div>
  );
}
function ProductFields({
  item,
  onBusy,
}: {
  item?: Item;
  onBusy: (value: boolean) => void;
}) {
  const p = item?.data;
  const [origin, setOrigin] = useState(p?.origin ?? "United Kingdom");
  const currency = productCurrency({ origin });
  const [kind, change] = useState(p?.kind ?? "Single");
  const bulk = kind === "Pallet";
  const [basis, choose] = useState(p?.purchaseBasis ?? (bulk ? "lot" : "item"));
  return (
    <>
      <label>
        Buy from
        <select
          name="origin"
          value={origin}
          onChange={(e) =>
            setOrigin(e.target.value === "China" ? "China" : "United Kingdom")
          }
        >
          {origins.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
      <label>
        Category
        <input
          name="category"
          maxLength={60}
          defaultValue={p?.category}
          placeholder="e.g. Sports nutrition"
        />
      </label>
      <label>
        Manufacturer
        <input
          name="manufacturer"
          maxLength={80}
          defaultValue={p?.manufacturer}
        />
      </label>
      <label>
        Sale unit
        <select
          name="kind"
          value={kind}
          onChange={(e) => {
            const v = e.target.value === "Pallet" ? "Pallet" : "Single";
            change(v);
            choose(v === "Pallet" ? "lot" : "item");
          }}
        >
          <option value="Single">Single item</option>
          <option value="Pallet">Bulk pallet</option>
        </select>
      </label>
      {bulk ? (
        <Amount
          name="pack"
          label="Items per lot"
          min={2}
          value={p?.kind === "Pallet" ? p.pack : undefined}
        />
      ) : (
        <input type="hidden" name="pack" value="1" />
      )}
      <Amount
        label={bulk ? "Lots available" : "Items available"}
        name="stock"
        min={0}
        value={item?.stock}
      />
      {bulk ? (
        <label>
          Purchase basis
          <select
            name="purchaseBasis"
            value={basis}
            onChange={(e) => choose(e.target.value === "lot" ? "lot" : "item")}
          >
            <option value="lot">Per lot</option>
            <option value="item">Per item</option>
          </select>
        </label>
      ) : (
        <input type="hidden" name="purchaseBasis" value="item" />
      )}
      <Amount
        label={"Purchase price per " + basis + " (" + currency + ")"}
        price
        name="purchasePrice"
        value={p?.purchasePrice}
      />
      <Amount
        label={
          "Selling price per " + (bulk ? "lot" : "item") + " (" + currency + ")"
        }
        price
        name="price"
        value={p?.price}
      />
      <small className="price-hint">
        Only the selling price is shown to customers.
      </small>
      <fieldset className="packing">
        <legend>Packed measurements per {bulk ? "lot" : "item"}</legend>
        <div className="shop-fields">
          {(["weight", "length", "width", "height"] as const).map((k) => (
            <label key={k}>
              {k[0].toUpperCase() + k.slice(1)} ({k === "weight" ? "kg" : "cm"})
              <input
                type="number"
                step="0.001"
                min="0.001"
                max={k === "weight" ? 50000 : 3000}
                required
                name={k}
                defaultValue={p?.[k]}
              />
            </label>
          ))}
        </div>
        <label>
          <input
            type="checkbox"
            name="estimated"
            defaultChecked={p?.estimated}
          />{" "}
          Estimated measurements
        </label>
      </fieldset>
      <GalleryEditor product={p} onBusy={onBusy} />
    </>
  );
}
function Editor({
  product,
  method,
  type,
}: {
  product?: Item;
  method?: Payment;
  type: "product" | "method";
}) {
  const [busy, setBusy] = useState(false);
  const [revision, reset] = useState(0);
  const p = product?.data,
    m = method?.data,
    row = product ?? method;
  return (
    <details className="sheet">
      <summary>
        {row
          ? row.data.name + " · " + (row.active ? "Active" : "Inactive")
          : type === "product"
            ? "+ Add product"
            : "+ Add payment method"}
      </summary>
      <Save
        disabled={busy}
        onSave={() => reset((v) => v + 1)}
        row={row}
        action={type}
        label="Save changes"
      >
        <div className="shop-fields">
          <label>
            Display name
            <input
              name="name"
              required
              maxLength={120}
              defaultValue={row?.data.name}
            />
          </label>
          {type === "product" ? (
            <>
              <ProductFields key={revision} item={product} onBusy={setBusy} />
              <label>
                Short description
                <textarea
                  required
                  name="description"
                  maxLength={900}
                  defaultValue={p?.description}
                />
              </label>
              <label>
                Full product description
                <textarea
                  rows={5}
                  required
                  name="longDescription"
                  maxLength={5000}
                  defaultValue={p?.longDescription}
                />
              </label>
            </>
          ) : (
            <>
              <Select
                label="Method type"
                name="kind"
                list={["Paybill", "Bank", "Other"]}
                value={m?.kind}
              />
              <Currency value={m?.currency} />
              <label>
                Paybill number or bank and branch
                <input
                  required
                  maxLength={120}
                  name="provider"
                  defaultValue={m?.provider}
                />
              </label>
              <label>
                Account or reference
                <input
                  required
                  maxLength={120}
                  name="account"
                  defaultValue={m?.account}
                />
              </label>
              <label>
                Beneficiary and instructions
                <textarea
                  name="instructions"
                  maxLength={900}
                  defaultValue={m?.instructions}
                />
              </label>
            </>
          )}
        </div>
        <label className="publish">
          <input type="checkbox" name="active" defaultChecked={row?.active} />{" "}
          {type === "product"
            ? "Publish listing"
            : "Enable for matching currency"}
        </label>
      </Save>
    </details>
  );
}
export function Manage({
  items,
  methods,
}: {
  items: Item[];
  methods: Payment[];
}) {
  return (
    <div className="shop-admin">
      <FxManager />
      <section>
        <h2>Product listings</h2>
        <p>Use one unit for a single item or the number of units per pallet.</p>
        <Editor type="product" />
        {items.map((p) =>
          p.data.catalogue ? (
            <details className="sheet" key={p.id + p.version}>
              <summary>
                {p.data.name} · {p.data.catalogue.variants.length} options ·{" "}
                {p.active ? "Published" : "Staff only"}
              </summary>
              {p.data.catalogue.staffOnly ? (
                <p>
                  Staff reference only · Air ·{" "}
                  {p.data.catalogue.minimum
                    ? "Minimum " + p.data.catalogue.minimum + " tins"
                    : "Minimum order unspecified"}
                </p>
              ) : (
                <Save action="catalogue-status" row={p} label="Save visibility">
                  <label>
                    <input
                      type="checkbox"
                      name="active"
                      defaultChecked={p.active}
                    />{" "}
                    Publish listing
                  </label>
                </Save>
              )}
              {p.data.catalogue.variants.map((v) => (
                <div key={v.code} className="source-item">
                  <strong>{v.label}</strong>
                  {p.data.catalogue?.stockType ? (
                    <p>
                      {v.code} · {v.remaining} of {v.quantity} remaining · Price
                      on request
                    </p>
                  ) : v.air ? (
                    <p>
                      KES {v.air} per tin · KES {v.casePrice} per six tins
                    </p>
                  ) : (
                    <p>
                      KES · Sea / Air ·{" "}
                      {v.retail && "Retail " + v.retail.join(" / ") + " · "}
                      Wholesale {v.wholesale?.join(" / ")}
                    </p>
                  )}
                  {v.source && (
                    <a
                      href={v.source}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Manufacturer ↗
                    </a>
                  )}
                </div>
              ))}
            </details>
          ) : (
            <Editor key={p.id + p.version} type="product" product={p} />
          ),
        )}
      </section>
      <section>
        <h2>Payment methods</h2>
        <p>Verify details before enabling. Payments are reconciled manually.</p>
        <Editor type="method" />
        {methods.map((m) => (
          <Editor key={m.id + m.version} type="method" method={m} />
        ))}
      </section>
    </div>
  );
}
export function Orders({
  orders,
  methods,
  admin,
  staff,
}: {
  orders: Order[];
  methods: Payment[];
  admin: boolean;
  staff: boolean;
}) {
  const [query, search] = useState("");
  useEffect(() => {
    const reveal = () => {
      if (!location.hash.startsWith("#order-")) return;
      const entry = document.getElementById(location.hash.slice(1));
      if (entry instanceof HTMLDetailsElement) {
        entry.open = true;
        entry.scrollIntoView({ block: "start" });
      }
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [orders]);
  const list = orders.filter((o) =>
    [o.id, o.customer, o.data.status, ...o.data.items.map((i) => i.name)]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <section className="order-list">
      <div className="shop-tools">
        <Link href="/sourcing">Source a product ↗</Link>
        <input
          type="search"
          placeholder="Search orders"
          aria-label="Search orders"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {!list.length && (
        <div className="sheet order-empty">
          <Icon name={query ? "search" : "Specialist"} />
          <h2>{query ? "No matching orders" : "No orders yet"}</h2>
          {query ? (
            <button className="light" onClick={() => search("")}>
              Clear search
            </button>
          ) : staff ? (
            <p>New sourcing requests will appear here.</p>
          ) : (
            <Link href="/marketplace">
              Browse the marketplace <Icon name="arrow" />
            </Link>
          )}
        </div>
      )}
      {list.map((row) => {
        const d = row.data,
          s = d.status,
          idx = steps.findIndex((v) => v === s),
          available = methods.filter(
            (m) => m.data.currency === d.offer?.currency,
          );
        return (
          <details id={"order-" + row.id} key={row.id} className="sheet">
            <summary>
              <small>
                {row.id.slice(0, 8).toUpperCase()} ·{" "}
                {d.product ? "Marketplace sourcing" : "Sourcing"}{" "}
                {staff && " · " + row.customer}
              </small>
              {d.items[0].name}{" "}
              {d.items.length > 1 && " + " + (d.items.length - 1)} · {s}
            </summary>
            <p>
              {d.origin} → Kenya · {d.mode}
            </p>
            {d.items.map((item, i) => (
              <div className="source-item" key={i}>
                <strong>
                  {item.quantity} × {item.name}
                </strong>
                <p>{item.details}</p>
                {d.product ? (
                  <Link
                    href={
                      (d.product.tier ||
                        d.product.stockCode ||
                        d.product.furnitureCode) &&
                      item.url
                        ? item.url
                        : listingPath(d.product.id)
                    }
                  >
                    View listing ↗
                  </Link>
                ) : (
                  item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View on {new URL(item.url).hostname} ↗
                    </a>
                  )
                )}
              </div>
            ))}
            {d.product?.estimate && (
              <p>
                Estimated shipping ·{" "}
                {d.product.kes
                  ? money(d.product.kes.total - d.product.kes.goods, "KES")
                  : money(d.product.estimate.shipping, "GBP")}{" "}
                · {d.product.estimate.warehouse}
              </p>
            )}
            {d.product && d.product.subtotal !== undefined && (
              <p>
                {d.product.tier
                  ? "Total including freight · "
                  : "Goods subtotal · "}
                {d.product.kes
                  ? money(d.product.kes.goods, "KES")
                  : money(d.product.subtotal, "GBP")}
              </p>
            )}
            {d.product?.kes && (
              <div>
                {d.product.estimate && (
                  <p>Estimated total · {money(d.product.kes.total, "KES")}</p>
                )}
                {d.product.kes.fx && (
                  <small>At request · {fxLabel(d.product.kes.fx)}</small>
                )}
              </div>
            )}
            {d.product?.kes?.deliveryFx && (
              <small>Delivery · {fxLabel(d.product.kes.deliveryFx)}</small>
            )}
            {d.budget && <p>Budget · {money(d.budget, d.currency)}</p>}
            <p>{d.notes}</p>
            {d.offer && (
              <>
                <h3>
                  Delivered total · {money(d.offer.total, d.offer.currency)}
                </h3>
                {d.offer.fx && <small>{fxLabel(d.offer.fx)}</small>}
                <p>{d.offer.terms}</p>
              </>
            )}
            {staff && s === "Requested" && (
              <Save action="quote" row={row} label="Send offer">
                <div className="shop-fields">
                  <Amount name="total" label="Delivered price" price />
                  <Currency />
                </div>
                <small>
                  Enter the full delivered price. Foreign amounts convert to KES
                  at the current rate when sent.
                </small>
                <label>
                  Availability, costs and transit time
                  <textarea name="terms" required maxLength={900} />
                </label>
              </Save>
            )}
            {!staff && s === "Quoted" && (
              <Save
                action="accept"
                row={row}
                label={
                  d.offer
                    ? "Accept offer · " + money(d.offer.total, d.offer.currency)
                    : "Accept offer"
                }
              />
            )}
            {!staff &&
              s === "Awaiting payment" &&
              (available.length ? (
                <Save
                  action="payment"
                  row={row}
                  label="Submit payment reference"
                >
                  {available.map(({ data: m, id }) => (
                    <label className="source-item" key={id}>
                      <input type="radio" name="method" required value={id} />{" "}
                      {m.name} · {m.currency}
                      <small>
                        {m.kind} · {m.provider} · Account {m.account}
                      </small>
                      <small>{m.instructions}</small>
                    </label>
                  ))}
                  <label>
                    Transaction reference
                    <input required maxLength={120} name="reference" />
                  </label>
                </Save>
              ) : (
                <p>
                  No active method for this currency. Contact the team before
                  paying.
                </p>
              ))}
            {d.receipt && (
              <p>
                {d.receipt.name} · Reference {d.receipt.reference}
              </p>
            )}
            {staff &&
              idx >= 3 &&
              idx < steps.length - 1 &&
              (idx !== 3 || admin) && (
                <Save
                  action="next"
                  row={row}
                  label={
                    idx === 3
                      ? "Confirm cleared payment"
                      : "Mark as " + steps[idx + 1]
                  }
                >
                  <label>
                    {idx === 6 ? "Tracking reference" : "Update for customer"}
                    <input name="note" maxLength={500} required={idx === 6} />
                  </label>
                </Save>
              )}
            {admin && s === "Payment review" && (
              <Save action="reject" row={row} label="Return for correction">
                <label>
                  Reason
                  <input required name="note" maxLength={500} />
                </label>
              </Save>
            )}
            {["Requested", "Quoted", "Awaiting payment"].includes(s) && (
              <Save action="cancel" row={row} label="Cancel request" />
            )}
            <h3>Order history</h3>
            {d.history.map((h, i) => (
              <p key={i}>
                {h.at.slice(0, 16).replace("T", " ")} UTC · {h.status} {h.note}
              </p>
            ))}
          </details>
        );
      })}
    </section>
  );
}
