import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { Hero } from "@/components/hero";
import { Icon } from "@/components/icon";
import { Picks } from "@/components/picks";
import { BackgroundRipple } from "@/components/background-ripple";
import { db } from "@/lib/operations";

async function Featured() {
  await connection();
  if (!process.env.FREIGHT_DATABASE_URL) return null;
  const { rows } = await db().query(
    `SELECT id, data->>'name' AS name, data->>'origin' AS origin,
       data->'price' AS price, data ? 'catalogue' AS imported,
       coalesce(data#>>'{catalogue,section}',nullif(data->>'category',''),'Other') AS category,
       coalesce(data#>>'{gallery,0}',data->>'image') AS photo
     FROM freight.products WHERE active AND (stock>0 OR (data ? 'catalogue' AND coalesce(data#>>'{catalogue,stockType}',data#>>'{catalogue,furniture}') IS NULL))
       AND data->>'sample' IS DISTINCT FROM 'true'
     ORDER BY CASE data->>'name' WHEN 'Applied Nutrition Critical Whey Protein Powder' THEN 0 WHEN 'Myprotein Impact Whey Protein' THEN 1 WHEN 'Applied Nutrition BodyFuel Electrolyte Water' THEN 2 WHEN 'Halifax & Provence · Complete furniture parcel' THEN 3 ELSE 4 END, md5(id::text)`,
  );
  return rows.length ? <Picks items={rows} /> : null;
}
export default function Home() {
  return (
    <Shell>
      <main id="route">
        <Hero />
        <section className="discover wrap">
          <div className="row">
            <h2>
              Marketplace <em>picks</em>
            </h2>
            <Link href="/marketplace">
              View all products <Icon name="arrow" />
            </Link>
          </div>
          <Suspense fallback={<p>Loading products…</p>}>
            <Featured />
          </Suspense>
          <div className="shop-invite">
            <Icon name="search" />
            <span>Have a product in mind?</span>{" "}
            <Link href="/sourcing">
              Send us your list <Icon name="diagonal" />
            </Link>
          </div>
        </section>
        <section id="about" data-tone="air">
          <BackgroundRipple variant="contours" />
          <div className="wrap">
            <div className="tag">How Deltex works</div>
            <h2>
              From your wishlist <em>to Kenya.</em>
            </h2>
            <p>
              One team handles your purchase, from checking the seller’s offer
              to arranging local delivery.
            </p>
            <ol>
              <li>
                <h3>Choose an item</h3>Share a link, describe what you need or
                choose a marketplace listing.
              </li>
              <li>
                <h3>Review the offer</h3>Check availability, the cost in KES and
                the estimated delivery time.
              </li>
              <li>
                <h3>Pay in KES or GBP</h3>Choose M-PESA or NCBA for KES, or a UK
                bank transfer for GBP, and submit your reference.
              </li>
              <li>
                <h3>Follow your order</h3>See when your items are purchased,
                received and on their way to you.
              </li>
            </ol>
          </div>
        </section>
        <section className="wrap buying-help">
          <div>
            <div className="tag">Before you order</div>
            <h2>
              Shopping <em>questions</em>
            </h2>
          </div>
          <div>
            {[
              [
                "Can I order without a product link?",
                "Yes. Start a sourcing request with the product name, quantity and any specifications. Tell us your budget and where in Kenya you’d like delivery.",
              ],
              [
                "Can I buy from several stores?",
                "Add up to 20 products from the same country to one request. Create separate lists for the UK and China.",
              ],
              [
                "What does the estimate include?",
                "The marketplace estimate includes the goods and international delivery. We confirm duties, local delivery and the final KES total in your offer before you pay.",
              ],
              [
                "Where do I see my order?",
                "Sign in and open My orders to review offers, submit your payment reference and check progress.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </Shell>
  );
}
