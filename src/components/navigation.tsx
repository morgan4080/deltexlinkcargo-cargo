"use client";
import { FadingBar } from "@/components/fading-bar";
import { BackgroundRipple } from "@/components/background-ripple";
import { NavigationLink as Link } from "./navigation-link";
import { useEffect, useRef, useState } from "react";
import { services, regions } from "@/lib/content";
import { Icon, Brand } from "./icon";
import { Countries, QuoteLink, useShipment } from "./shipment";

export function ContactButton() {
  const { open } = useShipment();
  return <button onClick={() => open({ kind: "contact" })}>Contact us</button>;
}
export function ServiceLinks() {
  return services.map(({ slug, name }) => (
    <Link key={slug} href={"/services/" + slug}>
      {name}
    </Link>
  ));
}
export function RegionLinks() {
  const { setRegion } = useShipment();
  return regions.map(([title], i) => (
    <Link key={title} href="/#destinations" onClick={() => setRegion(i)}>
      {title}
    </Link>
  ));
}
export function Header() {
  const { market, currency, setCurrency } = useShipment();
  const { open } = useShipment();
  const [menu, setMenu] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setScrolled(!entry.isIntersecting),
    );
    const hero = nav.current
      ?.closest("header")
      ?.nextElementSibling?.querySelector(".hero");
    if (hero) observer.observe(hero);
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !nav.current?.contains(e.target))
        setMenu("");
    }
    document.addEventListener("pointerdown", outside);
    return () => {
      observer.disconnect();
      document.removeEventListener("pointerdown", outside);
    };
  }, []);
  return (
    <FadingBar className={scrolled ? "scrolled" : ""}>
      <div className="wrap">
        <Brand />
        <nav
          aria-label="Main"
          ref={nav}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setMenu("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              nav.current
                ?.querySelector<HTMLButtonElement>("[aria-expanded=true]")
                ?.focus();
              setMenu("");
            }
          }}
        >
          {["Services", "Routes"].map((title) => (
            <div key={title} className="drop">
              <button
                aria-expanded={menu === title}
                aria-controls={title + "-menu"}
                onClick={() => setMenu(menu === title ? "" : title)}
              >
                {title}
                <Icon name="down" />
              </button>
              <div
                id={title + "-menu"}
                hidden={menu !== title}
                onClick={() => setMenu("")}
              >
                {title === "Services" ? <ServiceLinks /> : <RegionLinks />}
                <Link
                  href={
                    "/#" + (title === "Routes" ? "destinations" : "services")
                  }
                >
                  All {title.toLowerCase()} ↓
                </Link>
              </div>
            </div>
          ))}
          <Link href="/sourcing">Sourcing</Link>
          <Link href="/marketplace">Marketplace</Link>
          <button onClick={() => open({ kind: "contact" })}>Contact</button>
          <Link href="/portal">Portal</Link>
        </nav>
        <div className="actions">
          <select
            className="currency-switch"
            aria-label="Display currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {Array.from(
              new Set([
                "GBP",
                ...(market.fx.some((f) => f.currency === "GBP")
                  ? ["KES", ...market.fx.map((f) => f.currency)]
                  : []),
              ]),
            ).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <QuoteLink className="outline">
            <span>Request a </span>quote <Icon name="arrow" />
          </QuoteLink>
          <button
            id="menu"
            aria-label="Open menu"
            onClick={() => open({ kind: "menu" })}
          >
            <Icon name="menu" />
          </button>
        </div>
      </div>
    </FadingBar>
  );
}
export function Services() {
  return (
    <div id="service-list">
      {services.map((service) => (
        <Link
          data-tone={service.mode.toLowerCase()}
          key={service.slug}
          href={"/services/" + service.slug}
        >
          <Icon name={service.mode} />
          <span>
            <strong>{service.name}</strong>
            <small>{service.description}</small>
          </span>
          <Icon name="diagonal" />
        </Link>
      ))}
      <Link data-tone="source" href="/sourcing">
        <Icon name="search" />
        <span>
          <strong>Product sourcing</strong>
          <small>
            Share a shopping list or product links from the UK or China.
          </small>
        </span>
        <Icon name="diagonal" />
      </Link>
      <Link data-tone="market" href="/marketplace">
        <Icon name="Specialist" />
        <span>
          <strong>UK marketplace</strong>
          <small>Browse individual products and bulk pallets for Kenya.</small>
        </span>
        <Icon name="diagonal" />
      </Link>
    </div>
  );
}
export function Directory() {
  const {
    region,
    setRegion,
    open,
    expanded: regionOpen,
    collapseRegion,
  } = useShipment();

  return (
    <section className="mist" id="destinations">
      <BackgroundRipple variant="mist" />
      <div className="wrap">
        <div className="tag">Trade lanes</div>
        <div className="row">
          <h2>
            Two routes to <em>Kenya.</em>
          </h2>
          <button
            className="link"
            id="all"
            onClick={() => open({ kind: "all" })}
          >
            All routes <Icon name="diagonal" />
          </button>
        </div>
        <div className="directory">
          <div
            id="regions"
            role="tablist"
            aria-label="Regions"
            aria-orientation="vertical"
          >
            {regions.map(([name], i) => (
              <button
                key={name}
                role="tab"
                id={"region-" + i}
                aria-controls="countries"
                tabIndex={i === region ? 0 : -1}
                aria-selected={i === region}
                onClick={() => {
                  setRegion(i);
                }}
                onKeyDown={(e) => {
                  const count = regions.length;
                  const next: Record<string, number> = {
                    ArrowDown: (i + 1) % count,
                    ArrowUp: (i + count - 1) % count,
                    Home: 0,
                    End: count - 1,
                  };
                  if (next[e.key] !== undefined) {
                    e.preventDefault();
                    setRegion(next[e.key]);

                    document.getElementById("region-" + next[e.key])?.focus();
                  }
                }}
              >
                {name}
                <Icon name="arrow" />
              </button>
            ))}
          </div>
          <div
            id="countries"
            role="tabpanel"
            aria-labelledby={"region-" + region}
          >
            <Countries index={region} />
          </div>
        </div>
        <div id="mobile-regions">
          {regions.map(([name], i) => {
            const expanded = region === i && regionOpen;
            return (
              <section key={name}>
                <button
                  aria-expanded={expanded}
                  aria-controls={"group-" + i}
                  onClick={() => {
                    if (expanded) collapseRegion();
                    else setRegion(i);
                  }}
                >
                  {name}
                  <Icon name="down" />
                </button>
                <div id={"group-" + i} hidden={!expanded}>
                  <Countries index={i} />
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
