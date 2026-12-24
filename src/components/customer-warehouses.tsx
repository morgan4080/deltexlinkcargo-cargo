"use client";
import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./icon";
import { modes } from "@/lib/freight";

type Location = {
  market: string;
  name: string;
  address: string;
  instructions: string;
  modes: string[];
};
function Copy({ text, label }: { text: string; label: string }) {
  const [result, setResult] = useState<"copied" | "manual" | null>(null);
  useEffect(() => {
    if (result !== "copied") return;
    const timer = setTimeout(() => setResult(null), 2500);
    return () => clearTimeout(timer);
  }, [result]);
  return (
    <div className="copy-control">
      <button
        className="copy-button"
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setResult("copied");
          } catch {
            setResult("manual");
          }
        }}
      >
        <Icon name="copy" />
        <span aria-live="polite">{result === "copied" ? "Copied" : label}</span>
      </button>
      {result === "manual" && (
        <label>
          Copy the selected text manually
          <textarea
            autoFocus
            readOnly
            rows={4}
            value={text}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
      )}
    </div>
  );
}
export function CustomerWarehouses({ locations }: { locations: Location[] }) {
  const [mode, choose] = useState<(typeof modes)[number]>("Air");
  const [pending, start] = useTransition();
  const router = useRouter();
  const visible = locations.filter((l) => l.modes.includes(mode));
  return (
    <section className="receiving">
      <div className="receiving-tools">
        <div role="group" aria-label="Shipping mode">
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => choose(m)}
            >
              <Icon name={m} />
              {m} freight
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(() => router.refresh())}
        >
          <Icon name="refresh" />
          {pending ? "Updating…" : "Refresh"}
        </button>
      </div>
      <p>
        Choose the shipping mode on your order. Send your supplier the address
        and receiving instructions for the same warehouse.
      </p>
      <div className="receiving-grid" key={mode}>
        {visible.map((l) => {
          const full = [
            l.name + " · " + l.market + " → Kenya · " + mode + " freight",
            l.address,
            l.instructions,
          ]
            .filter(Boolean)
            .join("\n\n");
          return (
            <article className="sheet" key={full}>
              <div className="receiving-route">
                <Icon name="destination" />
                {l.market} → Kenya<span>{mode}</span>
              </div>
              <h2>{l.name}</h2>
              <div className="receiving-block">
                <h3>Warehouse address</h3>
                <address>{l.address}</address>
                <Copy label="Copy address" text={l.address} />
              </div>
              <div className="receiving-block">
                <h3>Receiving instructions</h3>
                {l.instructions ? (
                  <>
                    <p>{l.instructions}</p>
                    <Copy label="Copy instructions" text={l.instructions} />
                  </>
                ) : (
                  <p>No additional instructions for this warehouse.</p>
                )}
              </div>
              <Copy label="Copy all details" text={full} />
            </article>
          );
        })}
        {!visible.length && (
          <p role="status">
            No active {mode.toLowerCase()} warehouses are listed. Contact Deltex
            before sending your shipment.
          </p>
        )}
      </div>
    </section>
  );
}
