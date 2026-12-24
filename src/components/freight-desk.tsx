"use client";
import { useShipment } from "./shipment";
import { converted, fxLabel } from "@/lib/pricing";
import { PortalMenu } from "./portal-menu";
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { locationFields } from "@/lib/locations";
import { markets } from "@/lib/content";
import {
  offerCurrency,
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
  money,
  matches,
  tariff,
} from "@/lib/freight";
import { can, roles, descriptions } from "@/lib/permissions";
import { AuditLog } from "./audit-log";
import { EmailLibrary } from "./email-library";
import { Icon } from "./icon";

import { BackgroundRipple } from "./background-ripple";
import Link from "next/link";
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
  onSaved,
  onCancel,
}: {
  kind: string;
  quote?: Quote;
  label: string;
  children?: ReactNode;
  secondary?: boolean;
  onSaved?: () => void;
  onCancel?: () => void;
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
            if (
              result.message &&
              ["warehouse", "warehouse-address", "availability"].includes(kind)
            )
              window.dispatchEvent(new Event("deltex-locations"));
            if (result.message) onSaved?.();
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
      {onCancel && (
        <button
          type="button"
          className="hub-cancel"
          disabled={pending}
          onClick={onCancel}
        >
          Cancel
        </button>
      )}
      <output role="status" className={message.error ? "error" : ""}>
        {message.error ?? message.message}
      </output>
    </form>
  );
}
function AddressFields({ hub }: { hub?: Warehouse }) {
  const fields = hub ? locationFields(hub) : undefined;
  return (
    <>
      <label>
        Public address and phone
        <small>
          Shown on both websites when active. Put international numbers on their
          own line.
        </small>
        <textarea
          autoFocus={!!hub}
          required
          name="address"
          defaultValue={fields?.address}
          rows={4}
          maxLength={300}
        />
      </label>
      <label>
        Receiving instructions
        <small>
          Visible to signed-in customers for UK and China shipments. Keep
          internal notes out of this field.
        </small>
        <textarea
          name="instructions"
          defaultValue={fields?.instructions}
          rows={3}
          maxLength={600}
        />
      </label>
    </>
  );
}
function WarehouseCard({ hub }: { hub: Warehouse }) {
  const fields = locationFields(hub);
  const [original, setOriginal] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  return (
    <div className="hub" data-active={hub.active}>
      <header>
        <div>
          <small>
            {hub.market} · {hub.market === "Kenya" ? "Delivery" : "Collection"}
          </small>
          <h3>{hub.name}</h3>
        </div>
        <span>{hub.active ? "Active" : "Inactive"}</span>
      </header>
      <div className="hub-modes">
        {(hub.allowed_modes ?? modes).map((mode) => (
          <span key={mode}>{mode}</span>
        ))}
      </div>
      {original !== null ? (
        <Action
          kind="warehouse-address"
          label="Save address"
          onCancel={() => setOriginal(null)}
          onSaved={() => {
            setOriginal(null);
            setSaved(true);
          }}
        >
          <input type="hidden" name="id" value={hub.id} />
          <input type="hidden" name="previous" value={original} />
          <AddressFields hub={{ ...hub, address: original }} />
        </Action>
      ) : (
        <>
          <address>{fields.address}</address>
          {fields.instructions && (
            <details className="hub-notes">
              <summary>Receiving instructions</summary>
              <small>{fields.instructions}</small>
            </details>
          )}
          {saved && <small role="status">Address updated.</small>}
          <div className="hub-actions">
            <button
              type="button"
              onClick={() => {
                setOriginal(hub.address);
                setSaved(false);
              }}
            >
              Edit address
            </button>
            <Action
              secondary
              kind="availability"
              label={hub.active ? "Deactivate" : "Activate"}
            >
              <input type="hidden" name="id" value={hub.id} />
              <input type="hidden" name="active" value={String(!hub.active)} />
            </Action>
          </div>
        </>
      )}
    </div>
  );
}
function Warehouses({ items }: { items: Warehouse[] }) {
  const [market, filter] = useState("All");
  const [adding, toggle] = useState(false);
  return (
    <div className="hub-network">
      <div className="hub-heading">
        <div>
          <h2>Warehouse network</h2>
          <small>
            {items.filter((h) => h.active).length} active of {items.length}{" "}
            locations · UK and China to Kenya
          </small>
        </div>
        <button
          type="button"
          className="primary"
          aria-expanded={adding}
          onClick={() => toggle(!adding)}
        >
          {adding ? "Close form" : "+ Add warehouse"}
        </button>
      </div>
      {adding && (
        <Action
          kind="warehouse"
          label="Add warehouse"
          onSaved={() => filter("All")}
        >
          <div className="desk-fields">
            <label>
              Market
              <select required name="market" defaultValue="">
                <option disabled value="">
                  Choose a market
                </option>
                {markets.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Accepted freight
              <select name="accepts">
                <option value="Both">Air and sea</option>
                <option>Air</option>
                <option>Sea</option>
              </select>
            </label>
            <label>
              Warehouse name
              <input name="name" required maxLength={120} />
            </label>
            <AddressFields />
          </div>
        </Action>
      )}
      <div role="group" aria-label="Filter by market" className="hub-filters">
        {["All", ...markets].map((m) => (
          <button key={m} aria-pressed={market === m} onClick={() => filter(m)}>
            {m}
          </button>
        ))}
      </div>
      <div className="hub-grid">
        {items
          .filter((h) => market === "All" || h.market === market)
          .map((h) => (
            <WarehouseCard hub={h} key={h.id} />
          ))}
      </div>
      {!items.some((h) => market === "All" || h.market === market) && (
        <p>No warehouses in this market yet.</p>
      )}
    </div>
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
  const [from, setFrom] = useState("");
  const active = items.filter(
    (w) => w.active && (!w.allowed_modes || w.allowed_modes.includes(mode)),
  );
  const origin = active.find((w) => w.id === from);
  const terms = origin && tariff(origin.market, mode);
  return (
    <>
      <h2>Route rates</h2>
      <p>
        The origin and mode determine currency and billing unit. Changes apply
        to future offers.
      </p>
      {active.length < 2 ? (
        <p>Activate at least two warehouses to set a rate.</p>
      ) : (
        <Action kind="rate" label="Save rate">
          <div className="desk-fields">
            {["Origin", "Destination"].map((label) => (
              <label key={label}>
                {label}
                <select
                  key={mode}
                  required
                  defaultValue=""
                  name={label.toLowerCase()}
                  onChange={(e) => {
                    if (label === "Origin") setFrom(e.target.value);
                  }}
                >
                  <option value="" disabled>
                    Choose warehouse
                  </option>
                  {active
                    .filter(
                      (w) =>
                        (label === "Destination") === (w.market === "Kenya"),
                    )
                    .map((w) => (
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
                onChange={(e) => {
                  setMode(e.target.value as Rate["mode"]);
                  setFrom("");
                }}
              >
                {modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label key={mode}>
              {terms ? terms.currency + " per " + terms.basis : "Rate"}
              <input required type="number" min=".01" step=".01" name="unit" />
            </label>
            <label>
              Minimum delivery days
              <input required type="number" name="minDays" min="1" max="365" />
            </label>
            <label>
              Maximum delivery days
              <input required type="number" name="maxDays" min="1" max="365" />
            </label>
          </div>
        </Action>
      )}
      {rates.map((r) => (
        <div key={r.id} className="desk-row">
          <div>
            <strong>{lane(r, items)}</strong>
            <small>
              {r.mode} ·{" "}
              {r.minDays && r.maxDays
                ? r.minDays + "–" + r.maxDays + " days · "
                : null}
              {available(r, items) ? "Active" : "Inactive warehouse"}
            </small>
          </div>
          <b>
            {money(r.unit, r.currency)} / {r.basis}
          </b>
        </div>
      ))}
    </>
  );
}
function Offer({ q, desk }: { q: Quote; desk: Desk }) {
  const { market } = useShipment();
  const rates = desk.rates.filter(
    (r) =>
      r.mode === q.cargo.mode &&
      matches(r, desk.warehouses, q.cargo.origin) &&
      available(r, desk.warehouses),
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
                {lane(r, desk.warehouses)} ·{" "}
                {money(calculate(q.cargo, r).total, r.currency)}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          Service fee (KES)
          <input type="number" name="total" min=".01" step=".01" required />
        </label>
      )}
      {calc && (
        <p>
          {calc.quantity} {calc.unit} × {money(calc.price, calc.currency)} +{" "}
          {money(calc.base, calc.currency)} ={" "}
          <strong>{money(calc.total, calc.currency)}</strong>
          {calc.currency !== "KES" && (
            <small>
              Estimated payment ·{" "}
              {converted(calc.total, calc.currency, "KES", market.fx)} at the
              current rate. The rate is locked on issue.
            </small>
          )}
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
              <small>Quoted total</small>
              <b>{money(offer.total, offerCurrency(offer))}</b>
              {offer.fx && <small>{fxLabel(offer.fx)}</small>}
              {offer.calculation && (
                <small>
                  {offer.calculation.quantity} {offer.calculation.unit} ×{" "}
                  {money(offer.calculation.price, offer.calculation?.currency)}{" "}
                  + {money(offer.calculation.base, offer.calculation?.currency)}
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
        {!staff && offer && ["Confirmed", "Completed"].includes(status) && (
          <details>
            <summary>Payment instructions</summary>
            <p>Payment amount · {money(offer.total, offerCurrency(offer))}</p>
            {desk.payments?.some((m) => m.currency === offerCurrency(offer)) ? (
              desk.payments
                .filter((m) => m.currency === offerCurrency(offer))
                .map((m, i) => (
                  <p key={i}>
                    {m.name} · {m.currency}
                    <br />
                    {m.kind} · {m.provider}
                    <br />
                    Account {m.account}
                    <br />
                    {m.instructions}
                  </p>
                ))
            ) : (
              <p>Contact the team for payment instructions in this currency.</p>
            )}
          </details>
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
        {can(desk.role, "offer") && status === "Requested" && (
          <Offer q={q} desk={desk} />
        )}
        {!staff && status === "Quoted" && (
          <div className="desk-row">
            <Action
              kind="confirm"
              label={
                "Confirm quote · " + money(offer!.total, offerCurrency(offer))
              }
              quote={q}
            />
            <Action secondary kind="decline" quote={q} label="Decline quote" />
          </div>
        )}
        {can(desk.role, "advance") && status === "Confirmed" && tracking && (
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
        {((!staff && status === "Requested") ||
          (can(desk.role, "cancel") &&
            ["Requested", "Quoted"].includes(status))) && (
          <Action kind="cancel" secondary label="Cancel request" quote={q} />
        )}
      </div>
    </details>
  );
}

type Legacy = {
  reference: string;
  origin: string;
  destination: string;
  status: string;
  expectedDelivery: string | null;
};
const sections = {
  Overview: "overview",

  History: "clock",

  Warehouses: "storage",
  "Route rates": "swap",
  "Team access": "people",
  "Audit trail": "customs",
  "Customer emails": "envelope",
} as const;
type Panel = keyof typeof sections;
function Team({ desk, accountId }: { desk: Desk; accountId: string }) {
  return (
    <>
      <h2>Team access</h2>
      <p>
        Assign roles to confirmed staff accounts. Changes apply on the next
        request.
      </p>
      {desk.members.map((m) => (
        <details key={m.account} className="log-entry">
          <summary>
            <strong>
              {m.username}
              {m.account === accountId ? " (you)" : ""}
            </strong>
            <span>{m.role}</span>
          </summary>
          <p>{descriptions[m.role]}</p>
          {m.account !== accountId && (
            <Action kind="assign" label="Save access">
              <input type="hidden" name="account" value={m.account} />
              <div className="desk-fields">
                <label>
                  New role
                  <select name="role" defaultValue={m.role}>
                    {roles.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Reason for change
                  <input name="reason" required maxLength={300} />
                </label>
              </div>
            </Action>
          )}
        </details>
      ))}
      <h3>Role permissions</h3>
      {roles.map((r) => (
        <div className="desk-row" key={r}>
          <b>{r}</b>
          <small>{descriptions[r]}</small>
        </div>
      ))}
    </>
  );
}
export function FreightDesk({
  orders,
  desk,
  staff,
  username,
  accountId,
  legacy,
}: {
  desk: Desk;
  staff: boolean;
  username: string;
  accountId: string;
  legacy: Legacy[];
  orders: { id: string; name: string; status: string }[] | null;
}) {
  const [tab, setTab] = useState<Panel>("Overview");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [pending, start] = useTransition();
  const [reload, refreshLog] = useState(0);

  const router = useRouter();
  const role = desk.role;
  const tabs: Panel[] = ["Overview"];
  if (role !== "pending") {
    if (desk.quotes.length || legacy.length) tabs.push("History");
    if (can(role, "warehouse")) tabs.push("Warehouses");
    if (can(role, "rate")) tabs.push("Route rates");
    if (can(role, "assign")) tabs.push("Team access");
    if (can(role, "audit")) tabs.push("Audit trail", "Customer emails");
  }
  const panel = tabs.includes(tab) ? tab : "Overview";
  const go = (name: Panel, filter = "") => {
    setTab(name);
    setStatus(filter);
    setQuery("");
    window.scrollTo({ top: 0 });
  };
  const statuses: Quote["status"][] = [
    "Requested",
    "Quoted",
    "Confirmed",
    "Completed",
    "Cancelled",
    "Declined",
  ];
  const needle = query.trim().toLowerCase();
  const matches = desk.quotes.filter(
    (q) =>
      statuses.includes(q.status) &&
      (!status || status === q.status) &&
      [
        q.ref,
        q.body,
        q.status,
        q.tracking?.number,
        q.tracking?.leg,
        q.offer?.from,
        q.offer?.to,
        q.history.at(-1)?.title,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle),
  );
  const filteredLegacy = legacy.filter((l) =>
    [l.reference, l.origin, l.destination, l.status]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
  const area = staff ? "Staff workspace" : "Customer portal";
  return (
    <>
      <PortalMenu username={username} role={role} staff={staff}>
        {tabs.map((name) => (
          <button
            key={name}
            aria-current={panel === name ? "page" : undefined}
            onClick={() => go(name)}
          >
            <Icon name={sections[name]} />
            {name}
          </button>
        ))}
      </PortalMenu>
      <div className="workspace-hero hero">
        <BackgroundRipple />
        <div className="workspace-width">
          <div>
            <div className="tag">{area}</div>
            <h1>
              {panel === "Overview" ? (
                <>
                  {staff ? "Operations" : "My"}{" "}
                  <em>{staff ? "desk" : "orders"}</em>
                </>
              ) : (
                <em>{panel}</em>
              )}
            </h1>
          </div>
          <div className="workspace-actions">
            {!staff && (
              <Link href="/sourcing">
                <Icon name="plus" /> Source an item
              </Link>
            )}
            <button
              aria-label="Refresh workspace"
              disabled={pending}
              onClick={() =>
                start(() => {
                  router.refresh();
                  refreshLog((n) => n + 1);
                })
              }
            >
              <Icon name="refresh" />
              {pending ? "Updating" : "Refresh"}
            </button>
          </div>
        </div>
      </div>
      <div className="workspace-width workspace-main">
        <section className="account-card records freight-desk">
          {role === "pending" ? (
            <>
              <h2>Access pending</h2>
              <p>Ask a Deltex administrator to assign your staff role.</p>
            </>
          ) : panel === "Overview" ? (
            <>
              <div className="list-heading">
                <h2>{orders ? "Recent orders" : "Workspace"}</h2>
                {orders && (
                  <Link href="/orders" className="link">
                    {staff ? "Manage orders" : "View all orders"}{" "}
                    <Icon name="arrow" />
                  </Link>
                )}
              </div>
              {orders && !orders.length && (
                <div className="workspace-empty">
                  <Icon name="Specialist" />
                  <h3>No orders yet</h3>
                  <p>
                    {staff
                      ? "New sourcing requests will appear here."
                      : "Start a list or browse the marketplace to place your first order."}
                  </p>
                </div>
              )}
              {orders?.map((order) => (
                <Link
                  key={order.id}
                  className="desk-row"
                  href={"/orders#order-" + order.id}
                >
                  <strong>{order.name}</strong>
                  <small>{order.id.slice(0, 8).toUpperCase()}</small>
                  <b>{order.status}</b>
                  <Icon name="diagonal" />
                </Link>
              ))}
              <div className="desk-row">
                {staff && role === "administrator" && (
                  <Link href="/manage" className="link">
                    Manage marketplace <Icon name="arrow" />
                  </Link>
                )}
                {!staff && (
                  <Link href="/shopping" className="link">
                    Shop by link <Icon name="arrow" />
                  </Link>
                )}
                <Link href="/marketplace" className="link">
                  Marketplace <Icon name="arrow" />
                </Link>
                {staff && tabs.includes("Route rates") && (
                  <button className="link" onClick={() => go("Route rates")}>
                    Delivery rates
                  </button>
                )}
              </div>
            </>
          ) : panel === "Warehouses" ? (
            <Warehouses items={desk.warehouses} />
          ) : panel === "Route rates" ? (
            <Rates items={desk.warehouses} rates={desk.rates} />
          ) : panel === "Team access" ? (
            <Team desk={desk} accountId={accountId} />
          ) : panel === "Audit trail" ? (
            <AuditLog queues={desk.queues} key={reload} />
          ) : panel === "Customer emails" ? (
            <EmailLibrary queues={desk.queues} />
          ) : (
            <>
              <div className="list-heading">
                <h2>
                  {panel} <span>{matches.length}</span>
                </h2>
                <div className="desk-filters">
                  <label>
                    <Icon name="search" />
                    <input
                      type="search"
                      aria-label="Search requests"
                      placeholder="Reference, route or AWB"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Filter by status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    {statuses.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
              {matches.map((q) => (
                <RecordView key={q.ref} q={q} desk={desk} staff={staff} />
              ))}
              {!matches.length && (
                <div className="workspace-empty">
                  <Icon name="Specialist" />
                  <h3>
                    {query || status
                      ? "No matching requests"
                      : "No records yet"}
                  </h3>
                  <p>
                    {query || status
                      ? "Change your search or clear the status filter."
                      : staff
                        ? "New items will appear here as requests progress."
                        : "Your earlier records will appear here."}
                  </p>
                </div>
              )}
              {panel === "History" && !status && filteredLegacy.length > 0 && (
                <>
                  <h3>Other shipments</h3>
                  {filteredLegacy.map((l) => (
                    <article key={l.reference}>
                      <strong>{l.reference}</strong>
                      <span>
                        {l.origin} → {l.destination}
                      </span>
                      <span>{l.status}</span>
                      <small>
                        {l.expectedDelivery || "Delivery date pending"}
                      </small>
                    </article>
                  ))}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
