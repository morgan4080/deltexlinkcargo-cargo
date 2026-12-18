"use client";
import { useEffect, useId, useState } from "react";
import { cities, regions } from "@/lib/content";
import { Icon } from "./icon";

const local = [
  ...cities,
  ...regions.slice(0, 3).flatMap((r) => [...r[1]]),
  "Jomo Kenyatta International Airport (NBO), Nairobi, Kenya",
  "Port of Mombasa, Kenya",
  "Dubai International Airport (DXB), UAE",
  "Jebel Ali Port, Dubai, UAE",
  "Heathrow Airport (LHR), London, UK",
];
type Props = {
  name: "origin" | "destination";
  value: string;
  invalid: boolean;
  onChange: (text: string) => void;
};
export function LocationField({ name, value, invalid, onChange }: Props) {
  const id = useId();
  const [query, search] = useState("");
  const [result, setResult] = useState<{
    items: string[];
    google: boolean;
  } | null>(null);
  const [active, highlight] = useState(-1);
  const visible = query.length >= 3 && value.trim() === query;
  function dismiss() {
    search("");
    setResult(null);
    highlight(-1);
  }
  function choose(text: string) {
    dismiss();
    onChange(text);
  }
  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/places", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: query }),
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const { suggestions } = await response.json();
        if (!controller.signal.aborted)
          setResult({ items: suggestions, google: true });
      } catch {
        if (!controller.signal.aborted)
          setResult({
            items: local
              .filter((x) => x.toLowerCase().includes(query.toLowerCase()))
              .slice(0, 5),
            google: false,
          });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, visible]);
  const items = result?.items ?? [];
  return (
    <div className="location-field">
      <label className="place">
        <Icon name={name} />
        {name === "origin" ? "Origin" : "Destination"}
        <input
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={visible && items.length > 0}
          aria-controls={visible ? id : undefined}
          aria-activedescendant={active >= 0 ? id + active : undefined}
          name={name}
          required
          autoComplete="off"
          placeholder="City, port or airport"
          value={value}
          aria-invalid={invalid}
          aria-describedby="route-status"
          onChange={(e) => {
            const v = e.target.value;
            onChange(v);
            if (v.trim() !== query) {
              setResult(null);
              highlight(-1);
              search(v.trim());
            }
          }}
          onBlur={dismiss}
          onKeyDown={(e) => {
            if (!visible || e.nativeEvent.isComposing) return;
            if (e.key === "Escape") {
              e.preventDefault();
              dismiss();
            }
            if (!items.length) return;
            if (e.key === "Enter" && active >= 0) {
              e.preventDefault();
              choose(items[active]);
              return;
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const next =
                e.key === "ArrowDown"
                  ? (active + 1) % items.length
                  : active <= 0
                    ? items.length - 1
                    : active - 1;
              highlight(next);
              document
                .getElementById(id + next)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      </label>
      {visible && (
        <div className="place-menu">
          <div role="listbox" id={id} aria-label={name + " suggestions"}>
            {items.map((item, i) => (
              <div
                role="option"
                id={id + i}
                aria-selected={active === i}
                key={item}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(item)}
              >
                {item}
              </div>
            ))}
          </div>
          <small role="status">
            {!result ? (
              "Searching…"
            ) : !items.length ? (
              "No match? You can use the location you typed."
            ) : result.google ? (
              <span translate="no">Google Maps</span>
            ) : (
              "Suggested locations · Manual entry available"
            )}
          </small>
        </div>
      )}
    </div>
  );
}
