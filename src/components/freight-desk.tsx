"use client";
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { regions } from "@/lib/content";
import {
  type Desk,
  type Quote,
  type Rate,
  type Warehouse,
  units,
  modes,
  place,
  totals,
  calculate,
  milestones,
  usd,
} from "@/lib/freight";
import { updateDesk } from "@/app/freight-actions";
import { ShipmentPlan } from "./shipment-plan";

const time = (s: string) =>
  new Date(s).toLocaleString("en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }) + " UTC";
function Action({
  kind,
  quote,
  label,
  children,
  secondary = false,
}: {
  kind: string;
  quote?: Quote;
  label: string;
  children?: ReactNode;
  secondary?: boolean;
}) {
  const [message, setMessage] = useState<{ message?: string; error?: string }>(
    {},
  );
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        data.set("action", kind);
        if (quote) {
          data.set("ref", quote.ref);
          data.set("version", String(quote.version));
        }
        if (
          ["cancel", "decline"].includes(kind) &&
          !confirm(label + "? This closes the request.")
        )
          return;
        setMessage({});
        start(async () => {
          try {
            const result = await updateDesk(data);
            setMessage(result);
            if (result.message && ["warehouse", "claim"].includes(kind))
              form.reset();
          } catch {
            setMessage({
              error: "Connection interrupted. Refresh before trying again.",
            });
          }
        });
      }}
    >
      {children}
      <button className={secondary ? "link" : "primary"} disabled={pending}>
        {pending ? "Saving…" : label}
      </button>
      <output role="status" className={message.error ? "error" : ""}>
        {message.error ?? message.message}
      </output>
    </form>
  );
}
function Warehouses({ items }: { items: Warehouse[] }) {
  return (
    <>
      <h2>Warehouse network</h2>
      <p>Each active site can serve as an origin or destination.</p>
      <Action kind="warehouse" label="Add warehouse">
        <div className="desk-fields">
          <label>
            Market
            <select required name="market" defaultValue="">
              <option disabled value="">
                Choose a market
              </option>
              {regions.map(([name, countries]) => (
                <optgroup key={name} label={name}>
                  {countries.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label>
            Warehouse name
            <input name="name" required maxLength={120} />
          </label>
          <label>
            City and street address
            <input name="address" required maxLength={300} />
          </label>
        </div>
      </Action>
      {items.map((w) => (
        <div key={w.id} className="desk-row">
          <div>
            <strong>{place(w)}</strong>
            <small>
              {w.address} · {w.active ? "Active" : "Inactive"}
            </small>
          </div>
          <Action
            secondary
            kind="availability"
            label={w.active ? "Deactivate" : "Activate"}
          >
            <input type="hidden" name="id" value={w.id} />
            <input type="hidden" name="active" value={String(!w.active)} />
          </Action>
        </div>
      ))}
    </>
  );
}
function lane(r: Rate, items: Warehouse[]) {
  const name = (id: string) => place(items.find((w) => w.id === id)!);
  return name(r.origin) + " → " + name(r.destination);
}
const available = (r: Rate, items: Warehouse[]) =>
  [r.origin, r.destination].every((id) =>
    items.some((w) => w.id === id && w.active),
  );
function Rates({ items, rates }: { items: Warehouse[]; rates: Rate[] }) {
  const [mode, setMode] = useState<Rate["mode"]>("Air");
  const active = items.filter((w) => w.active);
  return (
    <>
      <h2>Route rates</h2>
      <p>
        Prices are in USD. Saving a matching route and mode replaces its rate
        for future quotes. Set the reverse direction separately.
      </p>
      {active.length < 2 ? (
        <p>Activate at least two warehouses to set a rate.</p>
      ) : (
        <Action kind="rate" label="Save rate">
          <div className="desk-fields">
            {["Origin", "Destination"].map((label) => (
              <label key={label}>
                {label}
                <select required defaultValue="" name={label.toLowerCase()}>
                  <option value="" disabled>
                    Choose warehouse
                  </option>
                  {active.map((w) => (
                    <option value={w.id} key={w.id}>
                      {place(w)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Mode
              <select
                name="mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as Rate["mode"])}
              >
                {modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label key={mode}>
              USD per {units[mode]}
              <input required type="number" min=".01" step=".01" name="unit" />
            </label>
            {mode === "Road" && (
              <label>
                Route distance (km)
                <input type="number" required min=".01" step=".01" name="km" />
              </label>
            )}
            {(mode === "Specialist" || mode === "Road") && (
              <label>
                {mode === "Road" ? "Dispatch" : "Handling"} fee (USD)
                <input
                  type="number"
                  required
                  min="0"
                  step=".01"
                  name="base"
                  defaultValue="0"
                />
              </label>
            )}
          </div>
        </Action>
      )}
      {rates.map((r) => (
        <div key={r.id} className="desk-row">
          <div>
            <strong>{lane(r, items)}</strong>
            <small>
              {r.mode} · {available(r, items) ? "Active" : "Inactive warehouse"}
            </small>
          </div>
          <b>
            {r.base ? usd(r.base) + " + " : ""}
            {usd(r.unit)} / {units[r.mode]}
            {r.km ? " × " + r.km + " km" : ""}
          </b>
        </div>
      ))}
    </>
  );
}
function Offer({ q, desk }: { q: Quote; desk: Desk }) {
  const rates = desk.rates.filter(
    (r) => r.mode === q.cargo.mode && available(r, desk.warehouses),
  );
  const [revision, setRevision] = useState("");
  const rate = rates.find((r) => r.revision === revision);
  const calc = rate && calculate(q.cargo, rate);
  const freight = q.cargo.mode in units;
  if (freight && !rates.length)
    return (
      <p>
        Add an active {q.cargo.mode} route in Route rates to issue this quote.
      </p>
    );
  return (
    <Action kind="offer" quote={q} label="Issue quote">
      {freight ? (
        <label>
          Warehouse route
          <select
            required
            name="revision"
            value={revision}
            onChange={(e) => setRevision(e.target.value)}
          >
            <option value="">Match the requested route</option>
            {rates.map((r) => (
              <option value={r.revision} key={r.id}>
                {lane(r, desk.warehouses)} · {usd(calculate(q.cargo, r).total)}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          Service fee (USD)
          <input type="number" name="total" min=".01" step=".01" required />
        </label>
      )}
      {calc && (
        <p>
          {calc.quantity} {calc.unit} × {usd(calc.price)} + {usd(calc.base)} ={" "}
          <strong>{usd(calc.total)}</strong>
        </p>
      )}
      {freight && (
        <div className="desk-fields">
          <label>
            Origin code (optional)
            <input name="originCode" maxLength={12} />
          </label>
          <label>
            Destination code (optional)
            <input name="destinationCode" maxLength={12} />
          </label>
        </div>
      )}
      <div className="desk-fields">
        <label>
          Estimated transit or service time
          <input required name="transit" maxLength={300} />
        </label>
        <label>
          Routing, inclusions and exclusions
          <input required name="terms" maxLength={300} />
        </label>
      </div>
    </Action>
  );
}
function Summary({ q }: { q: Quote }) {
  const { origin, destination, product } = q.cargo;
  const { pieces, kg, volume } = totals(q.cargo);
  const fields = {
    Origin: origin,
    Destination: destination,
    Pieces: pieces || "—",
    "Gross weight": kg ? Number(kg.toPrecision(6)) + " kg" : "—",
    Volume: volume ? Number(volume.toPrecision(6)) + " CBM" : "—",
    Product: product,
  };
  if (q.tracking) return <ShipmentPlan q={q} />;
  return (
    <dl className="facts">
      {Object.entries(fields)
        .filter(([, v]) => v !== "—")
        .map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  );
}
function RecordView({
  q,
  desk,
  staff,
}: {
  q: Quote;
  desk: Desk;
  staff: boolean;
}) {
  const { cargo, status, offer, tracking } = q;
  const freight = cargo.mode in units;
  return (
    <details className="shipment-record">
      <summary>
        <span>
          <small>
            {q.ref} · {cargo.mode}
          </small>
          {cargo.origin}
          {freight && " → " + cargo.destination}
        </span>
        <strong>{status}</strong>
      </summary>
      <div className="record-body">
        <Summary q={q} />
        {offer && (
          <div className="issued">
            <div>
              <small>Quoted total · USD</small>
              <b>{usd(offer.total)}</b>
              {offer.calculation && (
                <small>
                  {offer.calculation.quantity} {offer.calculation.unit} ×{" "}
                  {usd(offer.calculation.price)} + {usd(offer.calculation.base)}
                </small>
              )}
            </div>
            <div>
              {offer.from && (
                <strong>
                  {offer.from} → {offer.to}
                </strong>
              )}
              <small>{offer.transit}</small>
              {offer.terms}
            </div>
          </div>
        )}
        <details>
          <summary>Original request</summary>
          <pre>{q.body}</pre>
        </details>
        <details>
          <summary>Request history · {q.history.length}</summary>
          {q.history
            .slice()
            .reverse()
            .map((e, i) => (
              <div key={i} className="desk-row">
                <div>
                  <strong>{e.title}</strong>
                  <small>{e.note}</small>
                </div>
                <small>{time(e.at)}</small>
              </div>
            ))}
        </details>
        {staff && status === "Requested" && <Offer q={q} desk={desk} />}
        {!staff && status === "Quoted" && (
          <div className="desk-row">
            <Action
              kind="confirm"
              label={"Confirm quote · " + usd(offer!.total)}
              quote={q}
            />
            <Action secondary kind="decline" quote={q} label="Decline quote" />
          </div>
        )}
        {staff && status === "Confirmed" && tracking && (
          <Action
            key={tracking.step}
            kind="advance"
            quote={q}
            label={
              "Record milestone · " + milestones(cargo.mode)[tracking.step + 1]
            }
          >
            <div className="desk-fields">
              {freight && !tracking.number && (
                <label>
                  {cargo.mode === "Air"
                    ? "AWB number"
                    : "Carrier document reference"}
                  <input name="number" maxLength={80} required />
                </label>
              )}
              {freight && (
                <label>
                  Flight, vessel or vehicle (optional)
                  <input name="leg" maxLength={300} />
                </label>
              )}
              {freight && (
                <label>
                  Milestone station (optional)
                  <input
                    name="station"
                    maxLength={12}
                    placeholder="Airport, port or depot code"
                  />
                </label>
              )}
              <label>
                Location and event details
                <input required name="note" maxLength={300} />
              </label>
            </div>
          </Action>
        )}
        {(status === "Requested" || (staff && status === "Quoted")) && (
          <Action kind="cancel" secondary label="Cancel request" quote={q} />
        )}
      </div>
    </details>
  );
}
export function FreightDesk({ desk, staff }: { desk: Desk; staff: boolean }) {
  const [tab, setTab] = useState("Requests");
  const [query, setQuery] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const matches = desk.quotes.filter((q) =>
    [q.ref, q.body, q.status, q.tracking?.number, q.offer?.from, q.offer?.to]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="freight-desk">
      <div className="desk-tabs">
        {(staff
          ? ["Requests", "Warehouses", "Route rates"]
          : ["Requests", "Add a guest request"]
        ).map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
        <button
          onClick={() => start(() => router.refresh())}
          disabled={pending}
        >
          {pending ? "Refreshing…" : "Refresh ↻"}
        </button>
      </div>
      {tab === "Warehouses" ? (
        <Warehouses items={desk.warehouses} />
      ) : tab === "Route rates" ? (
        <Rates items={desk.warehouses} rates={desk.rates} />
      ) : tab === "Add a guest request" ? (
        <Action kind="claim" label="Add to my requests">
          <label>
            Private code from your submission receipt
            <input name="code" autoComplete="off" required />
          </label>
        </Action>
      ) : (
        <>
          <label>
            Search {desk.quotes.length} requests
            <input
              type="search"
              placeholder="Reference, route, cargo or status"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {matches.map((q) => (
            <RecordView key={q.ref} q={q} desk={desk} staff={staff} />
          ))}
          {!matches.length && (
            <p>
              {query
                ? "No matching requests."
                : "New quote requests will appear here."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
