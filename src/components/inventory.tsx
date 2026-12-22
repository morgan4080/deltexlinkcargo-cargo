import Link from "next/link";
import Form from "next/form";
import { db } from "@/lib/operations";
import type { Item } from "@/lib/commerce";
import type { Query } from "./portal-commerce";
import { Editor } from "./commerce";
import { ProductRow } from "./product-row";

const category =
  "COALESCE(NULLIF(data->>'category',''),data#>>'{catalogue,section}','Other')";
const available = "data->>'sample' IS DISTINCT FROM 'true'";
const catalogue = `WITH inventory AS (
 SELECT p.*, ${category} AS category,
 round((data->>'price')::numeric * CASE WHEN data ? 'catalogue' THEN 1 ELSE f.rate END,2) AS kes
 FROM freight.products p LEFT JOIN freight.fx f ON f.currency=CASE WHEN data->>'origin'='China' THEN 'CNY' ELSE 'GBP' END AND f.effective<=CURRENT_DATE WHERE ${available}
), matches AS (
 SELECT * FROM inventory WHERE ($1='' OR strpos(lower(concat_ws(' ',data->>'name',data->>'manufacturer',data#>>'{catalogue,brand}',data#>>'{catalogue,variants}')),lower($1))>0)
 AND ($2='' OR category=$2)
 AND ($3::numeric IS NULL OR kes>=$3)
 AND ($4::numeric IS NULL OR kes<=$4)
 AND ($5='' OR ($5='request' AND data->>'price' IS NULL) OR ($5='published' AND active) OR ($5='hidden' AND NOT active))
)`;
export async function Inventory({ query }: { query: Query }) {
  const get = (key: string) => {
    const v = query[key];
    return typeof v === "string" ? v.trim().slice(0, 150) : "";
  };
  const amount = (key: string) =>
    /^\d{1,12}(\.\d{1,2})?$/.test(get(key)) ? get(key) : null;
  const q = get("q"),
    cat = get("category"),
    min = amount("min"),
    max = amount("max"),
    status = get("status"),
    sort = get("sort");
  const args = [q, cat, min, max, status];
  const [categories, count] = await Promise.all([
    db().query<{ category: string }>(
      `SELECT DISTINCT ${category} AS category FROM freight.products WHERE ${available} ORDER BY category`,
    ),
    db().query<{ total: number }>(
      catalogue + " SELECT count(*)::int total FROM matches",
      args,
    ),
  ]);
  const size = 15,
    total = count.rows[0].total,
    pages = Math.max(1, Math.ceil(total / size)),
    page = Math.min(pages, Math.max(1, Math.floor(Number(get("page"))) || 1)),
    offset = (page - 1) * size;
  const order =
    sort === "low"
      ? "kes ASC NULLS LAST,"
      : sort === "high"
        ? "kes DESC NULLS LAST,"
        : "";
  const { rows } = await db().query<Item & { kes: string | null }>(
    catalogue +
      ` SELECT id,version,active,stock,data,kes FROM matches ORDER BY ${order} lower(data->>'name'),id LIMIT $6 OFFSET $7`,
    [...args, size, offset],
  );
  const url = (n: number) => {
    const params = new URLSearchParams();
    for (const key of ["q", "category", "min", "max", "status", "sort"])
      if (get(key)) params.set(key, get(key));
    params.set("page", String(n));
    return "/manage/products?" + params;
  };
  return (
    <section className="inventory">
      <Editor type="product" />
      <Form
        key={url(page)}
        action="/manage/products"
        className="catalogue-filters"
      >
        <label>
          Search listings
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Name, brand or SKU"
          />
        </label>
        <label className="filter-toggle">
          <input
            type="checkbox"
            defaultChecked={!!(cat || min || max || sort || status)}
          />{" "}
          More filters
        </label>
        <label>
          Category
          <select name="category" defaultValue={cat}>
            <option value="">All categories</option>
            {categories.rows.map((r) => (
              <option key={r.category}>{r.category}</option>
            ))}
          </select>
        </label>
        <label>
          Min KES
          <input
            type="number"
            min="0"
            step=".01"
            name="min"
            defaultValue={min ?? ""}
            placeholder="0"
          />
        </label>
        <label>
          Max KES
          <input
            type="number"
            min="0"
            step=".01"
            name="max"
            defaultValue={max ?? ""}
            placeholder="Any"
          />
        </label>
        <label>
          Listing status
          <select name="status" defaultValue={status}>
            <option value="">All listings</option>
            <option value="published">Published</option>
            <option value="hidden">Staff only</option>
            <option value="request">Price on request</option>
          </select>
        </label>
        <label>
          Sort by
          <select name="sort" defaultValue={sort}>
            <option value="">Name A–Z</option>
            <option value="low">Price ↑</option>
            <option value="high">Price ↓</option>
          </select>
        </label>
        <button className="primary">Apply filters</button>
        <Link href="/manage/products">Reset</Link>
      </Form>
      <div className="activity-heading">
        <strong role="status">
          {total ? offset + 1 : 0}–{offset + rows.length} of {total} products
        </strong>
        <small>Filter by starting price in KES. Open a listing to edit.</small>
      </div>
      {!rows.length && (
        <div className="sheet">
          {min && max && Number(min) > Number(max)
            ? "Minimum price exceeds maximum."
            : "No products match your filters."}{" "}
          <Link href="/manage/products">Clear filters</Link>
        </div>
      )}
      {rows.map((r) => (
        <ProductRow key={r.id} row={r} />
      ))}
      {pages > 1 && (
        <nav className="pager" aria-label="Product pages">
          {page > 1 && <Link href={url(page - 1)}>← Previous</Link>}
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1)
            .map((n) => (
              <Link
                aria-label={"Page " + n}
                key={n}
                href={url(n)}
                aria-current={n === page ? "page" : undefined}
              >
                {n}
              </Link>
            ))}
          {page < pages && <Link href={url(page + 1)}>Next →</Link>}
        </nav>
      )}
    </section>
  );
}
