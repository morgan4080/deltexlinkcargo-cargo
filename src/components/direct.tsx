"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { PublicLocation } from "@/lib/locations";
import { Icon } from "./icon";
import type { ContactInfo } from "@/lib/content";
export function Direct({ config: c }: { config: ContactInfo }) {
  return (
    <div className="direct">
      {c.phone && <a href={"tel:" + c.phone}>{c.phone}</a>}
      {c.email && <a href={"mailto:" + c.email}>{c.email}</a>}
      {c.aog && <a href={"tel:" + c.aog}>24/7 AOG support · {c.aog}</a>}
    </div>
  );
}

const Directory = createContext<PublicLocation[] | null>(null);
export function LocationProvider({
  children,
  contactOpen,
}: {
  children: ReactNode;
  contactOpen: boolean;
}) {
  const [locations, setLocations] = useState<PublicLocation[] | null>(null);
  useEffect(() => {
    let controller: AbortController | undefined;
    async function refresh() {
      if (document.hidden && controller) return;
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/locations", {
          cache: "no-store",
          signal: request.signal,
        });
        const data = await response.json();
        if (!request.signal.aborted) setLocations(response.ok ? data : []);
      } catch {
        if (!request.signal.aborted) setLocations([]);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    window.addEventListener("deltex-locations", refresh);
    return () => {
      clearInterval(timer);
      controller?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("deltex-locations", refresh);
    };
  }, [contactOpen]);
  return <Directory value={locations}>{children}</Directory>;
}
export function Offices() {
  const offices = useContext(Directory);
  return (
    <div className="offices" role="group" aria-label="Warehouse locations">
      {!offices?.length && (
        <span>
          {offices
            ? "Contact us for current warehouse addresses."
            : "Loading warehouse locations…"}
        </span>
      )}
      {offices?.map(({ market, name, address }) => (
        <address key={market + ":" + name}>
          <strong>
            <Icon name="destination" />
            {market === "United Kingdom" ? "UK" : market} · {name}
          </strong>
          <span>
            {address.split(/(\+\d[\d ()-]{6,}\d)/g).map((part, i) =>
              i % 2 ? (
                <a key={i} href={"tel:+" + part.replace(/\D/g, "")}>
                  {part}
                </a>
              ) : (
                part
              ),
            )}
          </span>
        </address>
      ))}
    </div>
  );
}
