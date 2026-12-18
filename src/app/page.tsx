import { BackgroundRipple } from "@/components/background-ripple";
import Image from "next/image";
import handling from "../../assets/handling.jpg";
import terminal from "../../assets/terminal.jpg";
import { Icon } from "@/components/icon";
import { Services, Directory } from "@/components/navigation";
import { Shell } from "@/components/shell";
import { QuoteLink } from "@/components/shipment";
import { Hero } from "@/components/hero";
import { publicConfig } from "@/lib/mail";

function Contours() {
  return (
    <svg
      className="chart"
      viewBox="0 0 1440 820"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <g stroke="#b7bbff" strokeWidth=".8" opacity=".32">
        {Array.from({ length: 42 }, (_, i) => (
          <path
            key={i}
            d={`M-20 ${640 + 7 * i} C345 ${875 + 3 * i} 472 ${530 + 12 * i} 810 ${688 + 7 * i} S1220 ${390 + 14 * i} 1460 ${204 + 8 * i}`}
          />
        ))}
      </g>
    </svg>
  );
}
export default function Home() {
  const config = publicConfig();
  return (
    <Shell>
      <main>
        <Hero>
          <article>
            <div className="tag">International freight forwarding</div>
            <h1>
              One contact <br />
              from pickup{" "}
              <em className="delivery">
                to delivery.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 360 18"
                  preserveAspectRatio="none"
                >
                  <path d="M-120 9 Q-90 1 -60 9 T0 9 T60 9 T120 9 T180 9 T240 9 T300 9 T360 9" />
                </svg>
              </em>
            </h1>
            <p>
              We coordinate air, sea and road freight between Africa, the Middle
              East and markets worldwide, including customs clearance and final
              delivery.
            </p>
            <a className="explore" href="#destinations">
              Explore destinations <Icon name="diagonal" />
            </a>
            {config.aog && (
              <a href={"tel:" + config.aog}>24/7 AOG support · {config.aog}</a>
            )}
          </article>
        </Hero>
        <section className="white" id="services">
          <div className="wrap split">
            <div>
              <div className="tag">Our services</div>
              <h2>
                What are you <em>shipping?</em>
              </h2>
              <Image
                className="portrait"
                loading="lazy"
                src={handling}
                sizes="(max-width: 1023px) 95vw, 45vw"
                alt="Warehouse team moving goods between storage racks"
              />
            </div>
            <Services />
          </div>
        </section>
        <Directory />
        <section id="about">
          <Contours />
          <BackgroundRipple variant="contours" />
          <div className="wrap">
            <div className="tag">About Deltex Link Cargo</div>
            <h2>
              One team, <em>door to door.</em>
            </h2>
            <p>
              We’re an independent freight forwarder. Your Deltex contact
              coordinates each handoff with our network of vetted local agents.
            </p>
            <ol>
              <li>
                <h3>Collect</h3>We arrange pickup and storage near the departure
                hub.
              </li>
              <li>
                <h3>Clear for export</h3>We coordinate export documents and
                customs clearance.
              </li>
              <li>
                <h3>Transport</h3>We move your cargo by air, sea or road along
                your agreed route.
              </li>
              <li>
                <h3>Deliver</h3>Our local agents handle import clearance and
                final delivery.
              </li>
            </ol>
          </div>
        </section>
        <section className="white">
          <div className="wrap split faq">
            <Image
              loading="lazy"
              src={terminal}
              sizes="(max-width: 1023px) 95vw, 45vw"
              alt="Aerial view of a container ship being loaded at a terminal"
            />
            <div>
              <div className="tag">Within two business hours</div>
              <h2>
                What’s in <em>your quote?</em>
              </h2>
              <details open>
                <summary>Routing options</summary>
                <p>
                  We compare routes and freight modes for your pickup point,
                  destination and cargo requirements.
                </p>
              </details>
              <details>
                <summary>Transit times</summary>
                <p>
                  We include estimated transit times for each option so you can
                  weigh delivery dates against cost.
                </p>
              </details>
              <details>
                <summary>Pricing</summary>
                <p>
                  We price the requested services for each route, including
                  collection, customs support and delivery where required.
                </p>
              </details>
            </div>
          </div>
        </section>
        <section className="mist closing">
          <BackgroundRipple variant="mist" />
          <div className="wrap row">
            <h2>
              Have your shipment details <em>ready?</em>
            </h2>
            <QuoteLink className="primary">
              Request a quote <Icon name="arrow" />
            </QuoteLink>
          </div>
        </section>
      </main>
    </Shell>
  );
}
