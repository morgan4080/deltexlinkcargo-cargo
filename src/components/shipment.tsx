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
import type { ContactInfo } from "@/lib/content";
import { LocationProvider } from "./direct";
import { Icon } from "./icon";
import { Inquiry, Review, type Submission, type Draft } from "./inquiry";

type Panel =
  | { kind: "contact" | "menu" | "success" }
  | { kind: "review"; submission: Submission };
import { converted, type Prices } from "@/lib/pricing";
type Store = {
  market: Prices;
  currency: string;
  setCurrency: (s: string) => void;
  format: (value: number, from?: string) => string;
  open: (panel: Panel | null) => void;
};
const Context = createContext<Store | null>(null);
export function useShipment() {
  const store = useContext(Context);
  if (!store) throw new Error("ShipmentProvider missing");
  return store;
}
export function ShipmentProvider({
  children,
  config,
}: {
  children: ReactNode;
  config: ContactInfo;
}) {
  const [market, setMarket] = useState<Prices>({ lanes: [], fx: [] });
  const [preferred, choose] = useState("KES");
  const currency = market.fx.some((f) => f.currency === preferred)
    ? preferred
    : "KES";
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
          choose(localStorage.getItem("deltex-currency") || "KES");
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
  const [panel, open] = useState<Panel | null>(null);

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
  function renderPanel(p: Panel): [string, ReactNode] {
    switch (p.kind) {
      case "menu":
        return [
          "Menu",
          <>
            {["Sourcing", "Shopping", "Marketplace", "Orders"].map((label) => (
              <Link
                key={label}
                className="option"
                href={"/" + label.toLowerCase()}
                onClick={() => open(null)}
              >
                {label === "Orders" ? "My orders" : label}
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
            <Link href="/portal" onClick={() => open(null)}>
              Customer portal
            </Link>
          </>,
        ];
      case "contact":
        return [
          "Contact Deltex",
          <Inquiry
            key="contact"
            config={config}
            draft={contact}
            save={setContact}
            review={(submission) => open({ kind: "review", submission })}
          />,
        ];
      case "review":
        return [
          "Review inquiry",
          <Review
            key="review"
            submission={p.submission}
            live={config.contact}
            busy={busy}
            setBusy={setBusy}
            edit={() => open({ kind: "contact" })}
            done={() => {
              setContact({});
              open({ kind: "success" });
            }}
          />,
        ];
      case "success":
        return [
          "Inquiry received",
          <p key="success">
            Thank you. Our team will respond to your inquiry.
          </p>,
        ];
    }
  }
  const [title, contents] = panel ? renderPanel(panel) : ["", null];
  return (
    <Context
      value={{
        market,
        currency,
        setCurrency,
        format,
        open,
      }}
    >
      <LocationProvider contactOpen={panel?.kind === "contact"}>
        {children}
        <dialog
          ref={dialog}
          aria-labelledby="modal-title"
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
      </LocationProvider>
    </Context>
  );
}
