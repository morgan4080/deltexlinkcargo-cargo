"use client";
import { NavigationLink as Link } from "./navigation-link";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  emptyRoute,
  regions,
  services,
  type Route,
  type ContactInfo,
  type ServiceRequest,
} from "@/lib/content";
import { Icon } from "./icon";
import {
  Inquiry,
  Review,
  type Submission,
  type Draft,
  type Receipt,
} from "./inquiry";

type Panel =
  | { kind: "quote"; request?: ServiceRequest }
  | { kind: "country"; country: string; global: boolean }
  | { kind: "contact"; topic?: string }
  | { kind: "review"; submission: Submission; request?: ServiceRequest }
  | { kind: "success"; receipt?: Receipt }
  | { kind: "help" | "all" | "menu" };
import { converted, type Prices } from "@/lib/pricing";
type Store = {
  market: Prices;
  currency: string;
  setCurrency: (s: string) => void;
  format: (value: number, from?: string) => string;
  prices: Record<string, string[]>;
  route: Route;
  setRoute: (route: Route) => void;
  region: number;
  expanded: boolean;
  collapseRegion: () => void;
  setRegion: (index: number) => void;
  open: (panel: Panel | null) => void;
  begin: (change?: Partial<Route>) => void;
};
const Context = createContext<Store | null>(null);
export function useShipment() {
  const store = useContext(Context);
  if (!store) throw new Error("ShipmentProvider missing");
  return store;
}
export function QuoteLink({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { begin } = useShipment();
  return (
    <Link
      className={className}
      href="/#route"
      onClick={(e) => {
        if (document.querySelector("form.quote")) {
          e.preventDefault();
          begin();
        }
      }}
    >
      {children}
    </Link>
  );
}
export function Countries({ index }: { index: number }) {
  const { open, prices } = useShipment();
  return regions[index][1].map((country) => (
    <button
      key={country}
      className="option"
      onClick={() => open({ kind: "country", country, global: index === 3 })}
    >
      <span>
        <strong>
          <span>{country}</span> → Kenya
        </strong>
        {prices[country]?.map((p) => (
          <small key={p} data-tone={p.startsWith("Air") ? "air" : "sea"}>
            <Icon name={p.startsWith("Air") ? "Air" : "Sea"} />
            {p}
          </small>
        ))}
      </span>
      <Icon name="diagonal" />
    </button>
  ));
}

export function ShipmentProvider({
  children,
  config,
}: {
  children: ReactNode;
  config: ContactInfo;
}) {
  const [market, setMarket] = useState<Prices>({ lanes: [], fx: [] });
  const [preferred, choose] = useState("GBP");
  const options = ["KES", "GBP", ...market.fx.map((f) => f.currency)];
  const currency =
    market.fx.some((f) => f.currency === "GBP") && options.includes(preferred)
      ? preferred
      : "GBP";
  function setCurrency(value: string) {
    choose(value);
    try {
      localStorage.setItem("deltex-currency", value);
    } catch {}
  }
  useEffect(() => {
    const ctrl = new AbortController();
    function refresh() {
      fetch("/api/rates", { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.fx && data?.lanes) setMarket(data);
          choose(localStorage.getItem("deltex-currency") || "GBP");
        })
        .catch(() => {});
    }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("deltex-rates", refresh);
    return () => {
      ctrl.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("deltex-rates", refresh);
    };
  }, []);
  const format = (value: number, from = "GBP") =>
    converted(value, from, currency, market.fx);
  const prices: Record<string, string[]> = {};
  for (const lane of market.lanes) {
    const label =
      lane.mode + " · " + format(lane.unit, lane.currency) + " / " + lane.basis;
    const group = (prices[lane.market] ??= []);
    if (!group.includes(label)) group.push(label);
  }
  const [route, setRoute] = useState(emptyRoute);
  const [region, selectRegion] = useState(0);
  const [expanded, setExpanded] = useState(true);
  function setRegion(index: number) {
    selectRegion(index);
    setExpanded(true);
  }
  const [panel, open] = useState<Panel | null>(null);
  const [quote, setQuote] = useState<Draft>({});
  const [contact, setContact] = useState<Draft>({});
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    if (panel) {
      el.showModal();
      el.scrollTop = 0;
      el.querySelector<HTMLElement>("h2")?.focus();
    } else el.close();
  }, [panel]);
  function begin(change: Partial<Route> = {}) {
    const next = { ...route, ...change };
    setRoute(next);
    open(null);
    requestAnimationFrame(() => {
      const form = Array.from(
        document.querySelectorAll<HTMLFormElement>("form.quote"),
      ).find((el) => el.getClientRects().length > 0);
      form?.scrollIntoView({ block: "start" });
      if (!form) return;
      const target =
        form.querySelector<HTMLInputElement>("input:invalid,select:invalid") ??
        form.querySelector<HTMLElement>(".primary");
      target?.focus({ preventScroll: true });
    });
  }
  function renderPanel(p: Panel): [string, ReactNode] {
    switch (p.kind) {
      case "menu":
        return [
          "Menu",
          <>
            <h3>Services</h3>
            {services.map((service) => (
              <Link
                className="option"
                key={service.slug}
                href={"/services/" + service.slug}
                onClick={() => open(null)}
              >
                {service.name}
                <Icon name="diagonal" />
              </Link>
            ))}
            {["Sourcing", "Marketplace"].map((label) => (
              <Link
                key={label}
                className="option"
                onClick={() => open(null)}
                href={"/" + label.toLowerCase()}
              >
                {label}
                <Icon name="diagonal" />
              </Link>
            ))}
            {["Destinations", "About"].map((label) => (
              <Link
                key={label}
                className="option"
                href={"/#" + label.toLowerCase()}
                onClick={() => open(null)}
              >
                {label}
                <Icon name="diagonal" />
              </Link>
            ))}
            <button
              className="option"
              onClick={() => open({ kind: "contact" })}
            >
              Contact
              <Icon name="diagonal" />
            </button>
            <QuoteLink className="primary">Request a quote</QuoteLink>
            <Link href="/portal" onClick={() => open(null)}>
              Customer portal
            </Link>
          </>,
        ];
      case "help":
        return [
          "Choose a freight mode",
          services.map(
            ({ name, description, mode }) =>
              mode && (
                <button
                  key={name}
                  className="option"
                  onClick={() => begin({ mode })}
                >
                  <span>
                    <strong>{name}</strong>
                    <small>{description}</small>
                  </span>
                  <Icon name="diagonal" />
                </button>
              ),
          ),
        ];
      case "all":
        return [
          "All routes",
          regions.map(([name], i) => (
            <div key={name}>
              <h3>{name}</h3>
              <Countries index={i} />
            </div>
          )),
        ];
      case "country":
        return [
          p.country + " to Kenya",
          <>
            <p key="receipt">
              Tell us the collection point and delivery city. We’ll compare
              routing options and coordinate customs clearance and final
              delivery with local agents.
            </p>
            <button
              className="primary"
              onClick={() => begin({ origin: p.country, destination: "Kenya" })}
            >
              Use this route
              <Icon name="arrow" />
            </button>
          </>,
        ];
      case "quote":
      case "contact": {
        const isQuote = p.kind === "quote";
        const request = p.kind === "quote" ? p.request : undefined;
        return [
          isQuote ? "Cargo and contact" : "Contact Deltex",
          <Inquiry
            key={p.kind}
            kind={p.kind}
            route={route}
            request={request}
            config={config}
            draft={
              isQuote
                ? quote
                : p.kind === "contact" && p.topic
                  ? { ...contact, topic: p.topic }
                  : contact
            }
            save={isQuote ? setQuote : setContact}
            editRoute={() => begin()}
            review={(submission) =>
              open({ kind: "review", submission, request })
            }
          />,
        ];
      }
      case "review": {
        const key = p.submission.key;
        return [
          key === "quote" ? "Review quote request" : "Review inquiry",
          <Review
            key={key}
            submission={p.submission}
            live={config[key]}
            busy={busy}
            setBusy={setBusy}
            edit={() =>
              open(
                key === "quote"
                  ? { kind: key, request: p.request }
                  : { kind: key },
              )
            }
            done={(receipt) => {
              if (key === "quote") {
                setQuote({});
                setRoute(emptyRoute);
              } else setContact({});
              open({ kind: "success", receipt });
            }}
          />,
        ];
      }
      case "success":
        return [
          "Request received",
          p.receipt ? (
            <div key="receipt">
              <strong>{p.receipt.ref}</strong>
              <p>
                We’ll reply within two business hours with routing options,
                transit times and pricing.
              </p>
              {p.receipt.code && (
                <p>
                  Save this private, single-use code now. Sign in to your
                  customer portal and choose “Add a guest request”. Contact
                  Deltex if you need an account.
                  <br />
                  <code style={{ overflowWrap: "anywhere" }}>
                    {p.receipt.code}
                  </code>
                </p>
              )}
              {p.receipt.mailed ? (
                <small>Confirmation email queued.</small>
              ) : (
                <small>
                  Saved in the portal. No confirmation email was sent.
                </small>
              )}
              <a className="primary" href="/portal">
                Customer portal
              </a>
            </div>
          ) : (
            <p key="receipt">
              Thank you. Our team will respond to your inquiry.
            </p>
          ),
        ];
    }
  }
  const [title, contents] = panel ? renderPanel(panel) : ["", null];
  return (
    <Context
      value={{
        prices,
        market,
        currency,
        setCurrency,
        format,
        route,
        setRoute,
        region,
        setRegion,
        expanded,
        collapseRegion: () => setExpanded(false),
        open,
        begin,
      }}
    >
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="modal-title"
        className={panel?.kind === "quote" ? "wide" : ""}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) open(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) open(null);
        }}
      >
        <div className="dialog-inner">
          <div className="row">
            <h2 id="modal-title" tabIndex={-1}>
              {title}
            </h2>
            <button
              className="close"
              disabled={busy}
              aria-label="Close dialog"
              onClick={() => open(null)}
            >
              <Icon name="x" />
            </button>
          </div>
          {contents}
        </div>
      </dialog>
    </Context>
  );
}
