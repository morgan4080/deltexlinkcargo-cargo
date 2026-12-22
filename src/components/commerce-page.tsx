import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { workspace } from "@/lib/access";
import { db, roleFor } from "@/lib/operations";
import type { Item, Order, Payment } from "@/lib/commerce";
import { Shop, Source, Orders, Manage } from "./commerce";
import { Shell } from "./shell";
import { BackgroundRipple } from "./background-ripple";
import "@/app/commerce.css";
const tones = {
  marketplace: "market",
  sourcing: "source",
  orders: "sea",
  manage: "air",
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
  orders: [
    "Sourcing & orders",
    "Review offers, payment references and delivery updates.",
  ],
  manage: [
    "Products, payments & FX",
    "Manage UK and China listings and the payment instructions customers see after accepting a quote.",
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
  if (page === "manage" && !admin)
    redirect(!account ? "/login?area=staff" : staff ? "/staff" : "/portal");
  if (page === "orders" && !account) redirect("/login?next=orders");
  if (page === "orders" && staff && !operator) redirect("/staff");
  const links = [
    ["marketplace", "Marketplace"],
    ["shopping", "Shop by link"],
    ["sourcing", "Source a product"],
    ...(!staff || operator
      ? [["orders", staff ? "Manage orders" : "My orders"]]
      : []),
    ...(admin ? [["manage", "Products & payments"]] : []),
  ];
  const items =
    page === "marketplace" || page === "manage"
      ? (
          await db().query<Item>(
            (page === "manage"
              ? "SELECT * FROM freight.products WHERE data->>'sample' IS DISTINCT FROM 'true' "
              : "SELECT id,stock,active,version,data - 'purchasePrice' - 'purchaseBasis' AS data FROM freight.products WHERE active AND data->>'sample' IS DISTINCT FROM 'true' ") +
              "ORDER BY CASE data->>'name' WHEN 'Applied Nutrition Critical Whey Protein Powder' THEN 0 WHEN 'Myprotein Impact Whey Protein' THEN 1 WHEN 'Applied Nutrition BodyFuel Electrolyte Water' THEN 2 WHEN 'Halifax & Provence · Complete furniture parcel' THEN 3 ELSE 4 END, data#>>'{catalogue,section}', data->>'name'",
          )
        ).rows
      : [];
  for (const { data } of items) {
    if (data.catalogue?.furniture)
      data.catalogue.stockType = data.catalogue.furniture;
  }
  const methods =
    page === "manage"
      ? (
          await db().query<Payment>(
            "SELECT * FROM freight.payment_methods ORDER BY data->>'name'",
          )
        ).rows
      : [];
  const orders =
    page === "orders"
      ? (
          await db().query<Order>(
            "SELECT o.id,o.version,o.data,i.username AS customer FROM freight.orders o LEFT JOIN freight.identities i ON i.account=o.owner WHERE o.owner=$1 OR $2 ORDER BY updated DESC",
            [account?.accountId, operator],
          )
        ).rows
      : [];
  if (page === "orders" && !staff) {
    const currencies = orders
      .filter((o) => o.data.status === "Awaiting payment")
      .map((o) => o.data.offer?.currency);
    if (currencies.length)
      methods.push(
        ...(
          await db().query<Payment>(
            "SELECT * FROM freight.payment_methods WHERE active AND data->>'currency'=ANY($1::text[])",
            [currencies],
          )
        ).rows,
      );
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
      {page === "manage" ? (
        <Manage items={items} methods={methods} />
      ) : page === "orders" ? (
        <Orders orders={orders} methods={methods} admin={admin} staff={staff} />
      ) : page === "sourcing" ? (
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
