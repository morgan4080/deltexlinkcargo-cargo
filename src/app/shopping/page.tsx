import { Shell } from "@/components/shell";
import { StartList } from "@/components/start-list";
import { Icon } from "@/components/icon";
import { BackgroundRipple } from "@/components/background-ripple";
import Link from "next/link";
export const metadata = { title: "Shop the UK & China | Deltex Link Cargo" };
const destinations = [
  {
    origin: "United Kingdom",
    name: "UK",
    shops: [
      ["Amazon UK", "amazon.co.uk"],
      ["John Lewis", "johnlewis.com"],
      ["Argos", "argos.co.uk"],
      ["Next", "next.co.uk"],
    ],
  },
  {
    origin: "China",
    name: "China",
    shops: [
      ["Alibaba", "alibaba.com"],
      ["AliExpress", "aliexpress.com"],
      ["Taobao", "taobao.com"],
      ["1688", "1688.com"],
    ],
  },
];
export default function Shopping() {
  return (
    <Shell>
      <main className="retail" id="route" data-tone="air">
        <section className="hero">
          <BackgroundRipple />
          <div className="wrap">
            <div className="tag">UK & China to Kenya</div>
            <h1>
              Shop by <em>link.</em>
            </h1>
            <p>
              Find an item at a store below or any other UK or Chinese retailer.
              Paste the link here and we’ll check the price and availability
              before you pay.
            </p>
          </div>
        </section>
        <div className="wrap store-grid">
          {destinations.map(({ origin, name, shops }) => (
            <section key={origin} id={name.toLowerCase()}>
              <h2>Shop {name === "UK" ? "the UK" : "China"}</h2>
              {shops.map(([title, domain]) => (
                <a
                  key={domain}
                  href={"https://www." + domain + "/"}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {title}
                  <Icon name="diagonal" />
                </a>
              ))}
              <StartList origin={origin} />
            </section>
          ))}
        </div>
        <div className="wrap shop-invite">
          Ordering more than one item?{" "}
          <Link href="/sourcing">
            Create a shopping list <Icon name="arrow" />
          </Link>
        </div>
      </main>
    </Shell>
  );
}
