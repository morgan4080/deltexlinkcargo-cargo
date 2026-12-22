import { Suspense } from "react";
import Link from "next/link";

import { connection } from "next/server";
import { workspace } from "@/lib/access";
import { db, roleFor } from "@/lib/operations";
import type { Item } from "@/lib/commerce";
import { Shop, Source } from "./commerce";
import { Shell } from "./shell";
import { BackgroundRipple } from "./background-ripple";
import "@/app/commerce.css";
const tones = {
  marketplace: "market",
  sourcing: "source",
};
const pages = {
  marketplace: [
    "Product marketplace",
    "Find individual products and bulk lots for delivery to Kenya. Check the estimated total before requesting an offer.",
  ],
  sourcing: [
    "Product sourcing",
    "Send your shopping list from the UK or China. We’ll check availability and quote delivery to Kenya.",
  ],
};
type Section = keyof typeof pages;
async function Content({ page }: { page: Section }) {
  await connection();
  const account = await workspace();
  const staff = account?.role === "staff";
  const role = account ? await roleFor(account) : null;
  const admin = role === "administrator",
    operator = admin || role === "operations";
  const links = [
    ["marketplace", "Marketplace"],
    ["shopping", "Shop by link"],
    ["sourcing", "Source a product"],
    ...(!staff || operator
      ? [["orders", staff ? "Manage orders" : "My orders"]]
      : []),
  ];
  const items =
    page === "marketplace"
      ? (
          await db().query<Item>(
            "SELECT id,stock,active,version,data - 'purchasePrice' - 'purchaseBasis' AS data FROM freight.products WHERE active AND data->>'sample' IS DISTINCT FROM 'true' " +
              "ORDER BY CASE data->>'name' WHEN 'Applied Nutrition Critical Whey Protein Powder' THEN 0 WHEN 'Myprotein Impact Whey Protein' THEN 1 WHEN 'Applied Nutrition BodyFuel Electrolyte Water' THEN 2 WHEN 'Halifax & Provence · Complete furniture parcel' THEN 3 ELSE 4 END, data#>>'{catalogue,section}', data->>'name'",
          )
        ).rows
      : [];
  for (const { data } of items) {
    if (data.catalogue?.furniture)
      data.catalogue.stockType = data.catalogue.furniture;
  }
  return (
    <>
      {account && (
        <div className="shop-nav">
          {links.map(([slug, title]) => (
            <Link
              key={slug}
              aria-current={page === slug ? "page" : undefined}
              href={"/" + slug}
            >
              {title}
            </Link>
          ))}
          <Link href={staff ? "/staff" : "/portal"}>
            {staff ? "Staff" : "Customer"} portal ↗
          </Link>
        </div>
      )}
      {page === "sourcing" ? (
        <Source customer={!!account && !staff} />
      ) : (
        <Shop items={items} customer={!!account && !staff} />
      )}
    </>
  );
}
export function CommercePage({ page }: { page: Section }) {
  const [title, desc] = pages[page];
  return (
    <Shell>
      <main className="commerce" data-tone={tones[page]}>
        <section className="hero">
          <BackgroundRipple />
          <div className="wrap">
            <div className="tag">
              {page === "marketplace"
                ? "UK & China to Kenya"
                : page === "sourcing"
                  ? "UK & China to Kenya"
                  : "Deltex Link Cargo"}
            </div>
            <h1>
              {title.slice(0, title.lastIndexOf(" "))}{" "}
              <em>{title.slice(title.lastIndexOf(" ") + 1)}</em>
            </h1>
            <p>{desc}</p>
          </div>
        </section>
        <div className="wrap" id="route">
          <Suspense fallback={<p>Loading…</p>}>
            <Content page={page} />
          </Suspense>
        </div>
      </main>
    </Shell>
  );
}
