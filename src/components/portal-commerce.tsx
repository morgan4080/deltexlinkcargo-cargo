import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { workspace } from "@/lib/access";
import { roleFor, db, type Account } from "@/lib/operations";
import { getProfile } from "@/lib/profile";
import type { Order, Payment } from "@/lib/commerce";
import { Orders, Editor } from "./commerce";
import { PortalMenu } from "./portal-menu";
import { FxManager } from "./fx-manager";
import { scheduleInfo } from "@/lib/fx-job";
import { Monitoring } from "./monitoring";
import { CustomerWarehouses } from "./customer-warehouses";
import { locationFields, type LocationRecord } from "@/lib/locations";
import { Inventory } from "./inventory";
import { fxRows } from "@/lib/pricing-store";
import { InvoiceDesk } from "./invoice-desk";
import { invoiceList } from "@/lib/invoice-store";
import "@/app/workspace.css";
import "@/app/commerce.css";
import "@/app/management.css";
export type Query = Record<string, string | string[] | undefined>;
const tools = [
  [
    "monitoring",
    "Email and privacy",
    "Review delivery attempts, queue failures and account deletion requests.",
  ],
  ["invoices", "Invoices", "Create shipping invoices and download saved PDFs."],
  [
    "products",
    "Product listings",
    "Find products, edit details and set selling prices and minimum quantities.",
  ],
  [
    "payments",
    "Payment settings",
    "Manage bank accounts and payment methods available to customers.",
  ],
  ["fx", "Exchange rates", "Set the currency conversions used for new offers."],
];
const views = [
  ["orders", "Orders"],
  ["quotations", "Quotations"],
  ["payments", "Payments"],
  ["warehouses", "Warehouses"],
  ["notifications", "Notifications"],
];
async function Settings({
  section,
  query,
  account,
}: {
  section: string;
  query: Query;
  account: Account;
}) {
  if (section === "manage")
    return (
      <div className="manage-tiles">
        {tools.map(([path, name, description], index) => (
          <Link className="sheet" href={"/manage/" + path} key={path}>
            <span>0{index + 1} ↗</span>
            <h2>{name}</h2>
            <p>{description}</p>
          </Link>
        ))}
      </div>
    );
  if (section === "products") return <Inventory query={query} />;
  if (section === "monitoring") return <Monitoring />;
  if (section === "invoices") {
    const history = await invoiceList(account);
    const { rows } = await db().query<{ data: Payment["data"] }>(
      "SELECT data FROM freight.payment_methods WHERE active AND data->>'kind' IN ('Bank','Paybill') ORDER BY data->>'kind',id",
    );
    return (
      <InvoiceDesk
        history={history}
        rates={await fxRows()}
        methods={rows.map((r) => r.data)}
      />
    );
  }
  if (section === "fx") {
    const schedule = await scheduleInfo();
    const when = (date: Date) =>
      date.toLocaleString("en-GB", { timeZone: "Africa/Nairobi" }) + " EAT";
    return (
      <>
        <section className="sheet">
          <h2>Automatic exchange rates</h2>
          <p>Frankfurter · Every 14 days · No markup</p>
          <p>
            Last refresh ·{" "}
            {schedule.last_success
              ? when(schedule.last_success)
              : "No refresh recorded"}
          </p>
          <p>
            {process.env.FX_REFRESH === "true"
              ? "Next check · " + when(schedule.next_run)
              : "Scheduled refresh is disabled in this environment."}
          </p>
          {schedule.failure && <p role="alert">{schedule.failure}</p>}
        </section>
        <FxManager />
      </>
    );
  }
  if (section !== "payments") notFound();
  const { rows } = await db().query<Payment>(
    "SELECT * FROM freight.payment_methods ORDER BY active DESC,data->>'name'",
  );
  return (
    <section className="payment-settings">
      <p>
        Orders accept enabled KES methods and GBP bank transfers. Invoices use
        the selected invoice currency. Verify every change with the account
        owner.
      </p>
      <Editor type="method" />
      {rows.map((m) => (
        <Editor key={m.id + m.version} type="method" method={m} />
      ))}
    </section>
  );
}
async function ReceivingLocations() {
  const { rows } = await db().query<
    LocationRecord & { allowed_modes: string[] }
  >(`SELECT name,market,address,allowed_modes
 FROM freight.warehouses WHERE active AND market IN ('United Kingdom','China')
 AND name NOT LIKE '%(Demo)' AND allowed_modes && ARRAY['Air','Sea']::text[]
 ORDER BY market DESC,name`);
  const locations = rows
    .map((row) => ({
      name: row.name,
      market: row.market,
      modes: row.allowed_modes,
      ...locationFields(row),
    }))
    .filter((row) => row.address && row.address !== "Development only");
  return <CustomerWarehouses locations={locations} />;
}
async function History({
  owner,
  staff,
  admin,
  view,
}: {
  owner: string;
  staff: boolean;
  admin: boolean;
  view: string;
}) {
  const { rows } = await db().query<Order>(
    "SELECT o.id,o.version,o.data,i.username AS customer FROM freight.orders o LEFT JOIN freight.identities i ON i.account=o.owner WHERE o.owner=$1 OR $2 ORDER BY updated DESC",
    [owner, staff],
  );
  if (view === "notifications") {
    const events = rows
      .flatMap(({ id, data }) =>
        data.history.map((h) => ({ ...h, id, name: data.items[0]?.name })),
      )
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    return (
      <section className="sheet">
        <div className="activity-heading">
          <h2>Order updates</h2>
          <Link href="/account">Notification preferences ↗</Link>
        </div>
        {events.length === 0 && (
          <p>Your sourcing and payment updates will appear here.</p>
        )}
        {events.map((e, i) => (
          <Link key={i} className="event-line" href={"/orders#order-" + e.id}>
            <div>
              <small>
                {e.id.slice(0, 8).toUpperCase()} · {e.name}
              </small>
              <strong>{e.status}</strong>
              {e.note && <p>{e.note}</p>}
            </div>
            <small>
              {new Date(e.at).toISOString().slice(0, 16).replace("T", " ")} UTC
              ↗
            </small>
          </Link>
        ))}
      </section>
    );
  }
  const orders = rows.filter(({ data: d }) =>
    view === "quotations"
      ? !!d.offer
      : view === "payments"
        ? !!d.receipt || d.status === "Awaiting payment"
        : true,
  );
  const awaiting = orders.some((o) => o.data.status === "Awaiting payment");
  const methods =
    staff || !awaiting
      ? []
      : (
          await db().query<Payment>(
            "SELECT * FROM freight.payment_methods WHERE active AND (data->>'currency'='KES' OR (data->>'currency'='GBP' AND data->>'kind'='Bank')) ORDER BY data->>'currency' DESC,id",
          )
        ).rows;
  if (!orders.length && view !== "orders")
    return (
      <section className="sheet">
        <h2>No {view} yet</h2>
        <p>
          {view === "payments"
            ? "Accept an offer to see payment instructions here."
            : "Your offers will appear here when the team issues a quotation."}
        </p>
        <Link href="/orders">View orders →</Link>
      </section>
    );
  return (
    <Orders
      key={view}
      orders={orders}
      methods={methods}
      staff={staff}
      admin={admin}
    />
  );
}
export async function PortalCommerce({
  section,
  searchParams,
}: {
  section: string;
  searchParams: Promise<Query>;
}) {
  const management = section !== "orders";
  const account = await workspace();
  const query = await searchParams;
  if (!account)
    redirect(
      management
        ? "/login?area=staff"
        : query.view === "warehouses"
          ? "/login?next=orders%3Fview%3Dwarehouses"
          : "/login?next=orders",
    );
  const role = await roleFor(account),
    staff = account.role === "staff",
    admin = role === "administrator";
  if (management && !admin) redirect(staff ? "/staff" : "/portal");
  if (!management && staff && !admin && role !== "operations")
    redirect("/staff");
  const profile = await getProfile(account);
  const view = !staff
    ? (views.find(([key]) => key === query.view) ?? views[0])
    : views[0];
  const title = management
    ? (tools.find(([path]) => path === section)?.[1] ?? "Manage marketplace")
    : staff
      ? "Manage orders"
      : view[1];
  return (
    <main
      className="workspace portal-commerce"
      data-tone={staff ? "air" : "sea"}
    >
      <PortalMenu
        staff={staff}
        username={profile.name || account.username}
        role={role}
      />
      <section className="workspace-hero hero">
        <div className="workspace-width">
          <div>
            <div className="tag">
              {staff ? "Staff workspace" : "Customer portal"}
            </div>
            <h1>{title}</h1>
          </div>
          <div className="workspace-actions">
            <Link href={management ? "/staff" : "/marketplace"}>
              {management ? "Staff overview" : "Marketplace"} ↗
            </Link>
          </div>
        </div>
      </section>
      <div className="commerce workspace-width">
        {management ? (
          <>
            <nav className="shop-nav" aria-label="Management">
              {[["", "Manage"], ...tools].map(([path, label]) => (
                <Link
                  aria-current={
                    (path || "manage") === section ? "page" : undefined
                  }
                  key={path}
                  href={path ? "/manage/" + path : "/manage"}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <Settings section={section} query={query} account={account} />
          </>
        ) : (
          <>
            {!staff && (
              <nav className="shop-nav" aria-label="Customer sections">
                {views.map(([key, label]) => (
                  <Link
                    aria-current={view[0] === key ? "page" : undefined}
                    key={key}
                    href={key === "orders" ? "/orders" : "/orders?view=" + key}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            )}
            {!staff && view[0] === "warehouses" ? (
              <ReceivingLocations />
            ) : (
              <History
                owner={account.accountId}
                admin={admin}
                staff={staff}
                view={view[0]}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}
