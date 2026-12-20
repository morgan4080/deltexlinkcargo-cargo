import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { Icon } from "@/components/icon";
import { BackgroundRipple } from "@/components/background-ripple";
import { QuoteLink } from "@/components/shipment";
import { ServicePlanner } from "@/components/service-planner";
import { services } from "@/lib/content";
import { details } from "@/lib/service-details";
import { publicConfig } from "@/lib/mail";
import "./services.css";

type Props = PageProps<"/services/[slug]">;
export function generateStaticParams() {
  return services.map(({ slug }) => ({ slug }));
}
function lookup(slug: string) {
  const service = services.find((s) => s.slug === slug);
  if (!service) notFound();
  return service;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const service = lookup((await params).slug);
  return {
    title: service.name + " | Deltex Link Cargo",
    description: details[service.slug].intro,
  };
}
function Equipment() {
  return (
    <section className="wrap equipment">
      <div className="tag">Equipment guide</div>
      <h2>
        Standard <em>dry containers</em>
      </h2>
      <div>
        {[
          [20, "5.900", "33.2"],
          [40, "12.032", "67.7"],
        ].map(([size, length, volume]) => (
          <figure key={size}>
            <svg
              viewBox="0 0 310 96"
              aria-hidden="true"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.5"
            >
              <g transform="translate(6 7)">
                <rect width={Number(size) * 7} height="76" rx="3" />
                {Array.from({ length: Number(size) / 2 }, (_, i) => (
                  <path key={i} d={`M${7 + i * 14} 7v62h6V7z`} />
                ))}
              </g>
            </svg>
            <figcaption>
              <h3>
                {size} ft · {volume} m³
              </h3>
              <p>
                Inside dimensions
                <br />
                {length} × 2.352 × 2.395 m
              </p>
              <a
                href={
                  "https://www.hapag-lloyd.com/en/services-information/cargo-fleet/container/" +
                  size +
                  "-standard.html"
                }
              >
                Hapag-Lloyd specifications <Icon name="diagonal" />
              </a>
            </figcaption>
          </figure>
        ))}
      </div>
      <p>
        Example equipment only. Both models have a 2.340 × 2.292 m door opening.
        Confirm the assigned unit and loading clearance before packing.
      </p>
    </section>
  );
}
export default async function ServicePage({ params }: Props) {
  const service = lookup((await params).slug);
  const info = details[service.slug];
  const [first, ...rest] = service.name.split(" ");
  const aog = publicConfig().aog;
  return (
    <Shell>
      <main className="service-page" data-tone={service.mode.toLowerCase()}>
        <section className="hero service-hero">
          <BackgroundRipple />
          <div className="wrap">
            <div className="service-lead">
              <div className="crumb">
                <Link href="/">Home</Link>
                <span>/</span>
                <Link href="/#services">Services</Link>
              </div>
              <div className="tag service-tag">
                <Icon name={service.mode} /> UK & China to Kenya
              </div>
              <h1>
                {first} <em>{rest.join(" ")}</em>
              </h1>
              <p>{info.intro}</p>
              <div className="service-actions">
                <QuoteLink className="primary">
                  Request a quote <Icon name="arrow" />
                </QuoteLink>
                <a href="#options">Compare options ↓</a>
              </div>
              {aog && service.mode === "Air" && (
                <a href={"tel:" + aog}>24/7 AOG support · {aog}</a>
              )}
            </div>
            <Image
              src={info.image}
              alt={info.alt}
              sizes="(max-width: 900px) 100vw, 52vw"
              preload
            />
          </div>
        </section>
        <ServicePlanner
          key={service.slug}
          service={service}
          options={info.options}
        />
        <section className="white checklist">
          <div className="wrap">
            <div className="tag">Shipment planning</div>
            <h2>
              What to <em>prepare</em>
            </h2>
            <div className="checks">
              {info.prepare.map(([title, text], i) => (
                <div key={title}>
                  <span>0{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        {service.mode === "Sea" && <Equipment />}
        <section className="white questions">
          <div className="wrap split">
            <div>
              <div className="tag">{service.name}</div>
              <h2>
                Common <em>questions</em>
              </h2>
              <QuoteLink className="link">
                Request a quote <Icon name="arrow" />
              </QuoteLink>
            </div>
            <div>
              {info.faq.map(([q, a], i) => (
                <details key={q} open={i === 0}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="mist related">
          <BackgroundRipple variant="mist" />
          <div className="wrap">
            <div className="tag">Related services</div>
            <div>
              {info.related.map((slug) => {
                const other = lookup(slug);
                return (
                  <Link key={slug} href={"/services/" + slug}>
                    <Image
                      src={details[slug].image}
                      alt=""
                      sizes="(max-width: 700px) 90vw, 45vw"
                    />
                    <span>
                      {other.name}
                      <Icon name="diagonal" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      </main>
    </Shell>
  );
}
