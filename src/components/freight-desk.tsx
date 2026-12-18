"use client";
import { useState, useTransition, useRef, type ReactNode } from "react";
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
import { can, roles, descriptions } from "@/lib/permissions";
import { AuditLog } from "./audit-log";
import { EmailLibrary } from "./email-library";
import { Brand, Icon } from "./icon";
import { signOut } from "@/app/login/actions";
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
        {can(desk.role, "offer") && status === "Requested" && (
          <Offer q={q} desk={desk} />
        )}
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
  "Quote requests": "customs",
  Shipments: "Road",
  History: "clock",
  "Add a guest request": "plus",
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
}) {
  const [tab, setTab] = useState<Panel>("Overview");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [pending, start] = useTransition();
  const [reload, refreshLog] = useState(0);
  const drawer = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const role = desk.role;
  const tabs: Panel[] = ["Overview"];
  if (role !== "pending") {
    if (role !== "warehouse") tabs.push("Quote requests");
    tabs.push("Shipments", "History");
    if (!staff) tabs.push("Add a guest request");
    if (can(role, "warehouse")) tabs.push("Warehouses");
    if (can(role, "rate")) tabs.push("Route rates");
    if (can(role, "assign")) tabs.push("Team access");
    if (can(role, "audit")) tabs.push("Audit trail", "Customer emails");
  }
  const panel = tabs.includes(tab) ? tab : "Overview";
  const go = (name: Panel, filter = "") => {
    drawer.current?.close();
    setTab(name);
    setStatus(filter);
    setQuery("");
    window.scrollTo({ top: 0 });
  };
  const statuses: Quote["status"][] =
    panel === "Quote requests"
      ? ["Requested", "Quoted"]
      : panel === "Shipments"
        ? ["Confirmed"]
        : panel === "History"
          ? ["Completed", "Cancelled", "Declined"]
          : [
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
  const cards: [string, Quote["status"], Panel][] = [
    ["New requests", "Requested", "Quote requests"],
    [
      staff ? "Awaiting customer" : "Ready to review",
      "Quoted",
      "Quote requests",
    ],
    ["In progress", "Confirmed", "Shipments"],
    ["Completed", "Completed", "History"],
  ];
  const selectable = cards.filter(([, , name]) => tabs.includes(name));
  const filteredLegacy = legacy.filter((l) =>
    [l.reference, l.origin, l.destination, l.status]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
  const area = staff ? "Staff workspace" : "Customer portal";
  return (
    <>
      <div className="workspace-top">
        <div className="workspace-width">
          <button
            className="menu-trigger"
            aria-label="Open navigation"
            aria-haspopup="dialog"
            aria-controls="workspace-menu"
            onClick={() => drawer.current?.showModal()}
          >
            <Icon name="hamburger" />
          </button>
          <Brand />
          <Link
            href="/account"
            className="account-name"
            aria-label={"Manage account for " + username}
          >
            <b>{username.slice(0, 1).toUpperCase()}</b>
            <span>
              {username}
              <small>{role ?? "Customer"}</small>
            </span>
          </Link>
        </div>
      </div>
      <dialog
        ref={drawer}
        id="workspace-menu"
        aria-label={area + " navigation"}
        onClick={(e) => {
          if (e.target === e.currentTarget) drawer.current?.close();
        }}
      >
        <div className="menu-content">
          <div className="row">
            <strong>{area}</strong>
            <button
              aria-label="Close menu"
              onClick={() => drawer.current?.close()}
            >
              <Icon name="x" />
            </button>
          </div>
          <nav aria-label="Workspace">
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
          </nav>
          <div className="menu-bottom">
            <Link href="/account">
              My account <Icon name="people" />
            </Link>
            <Link href="/">
              Visit website <Icon name="diagonal" />
            </Link>
            <form action={signOut}>
              <button>
                Sign out <Icon name="arrow" />
              </button>
            </form>
          </div>
        </div>
      </dialog>
      <div className="workspace-hero hero">
        <BackgroundRipple />
        <div className="workspace-width">
          <div>
            <div className="tag">{area}</div>
            <h1>
              {panel === "Overview" ? (
                <>
                  {staff ? "Operations" : "My freight"}{" "}
                  <em>{staff ? "desk" : "overview"}</em>
                </>
              ) : (
                <em>{panel}</em>
              )}
            </h1>
          </div>
          <div className="workspace-actions">
            {!staff && (
              <Link href="/#route">
                <Icon name="plus" /> Request a quote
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
        {panel === "Overview" && role !== "pending" && (
          <div className="workspace-counts">
            {selectable.map(([label, key, name]) => (
              <button key={key} onClick={() => go(name, key)}>
                <span>
                  {label}
                  <Icon name="diagonal" />
                </span>
                <strong>
                  {desk.quotes.filter((q) => q.status === key).length}
                </strong>
              </button>
            ))}
          </div>
        )}
        <section className="account-card records freight-desk">
          {role === "pending" ? (
            <>
              <h2>Access pending</h2>
              <p>Ask a Deltex administrator to assign your staff role.</p>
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
          ) : panel === "Add a guest request" ? (
            <>
              <h2>Link your request</h2>
              <p>Enter the single-use code from your original receipt.</p>
              <Action kind="claim" label="Add to my requests">
                <label>
                  Private code
                  <input name="code" required autoComplete="off" />
                </label>
              </Action>
            </>
          ) : (
            <>
              <div className="list-heading">
                <h2>
                  {panel === "Overview" ? "Freight activity" : panel}{" "}
                  <span>{matches.length}</span>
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
                        : "Submit a quote request to start tracking your cargo."}
                  </p>
                  {!staff && (
                    <button
                      className="link"
                      onClick={() => go("Add a guest request")}
                    >
                      Add a guest request <Icon name="arrow" />
                    </button>
                  )}
                </div>
              )}
              {(panel === "Overview" || panel === "Shipments") &&
                !status &&
                filteredLegacy.length > 0 && (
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
