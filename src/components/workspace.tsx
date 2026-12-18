import { BackgroundRipple } from "@/components/background-ripple";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Brand } from "./icon";
import { workspace } from "@/lib/access";
import { loadDesk } from "@/lib/freight-store";
import { FreightDesk } from "./freight-desk";
import { signOut } from "@/app/login/actions";
import "@/app/account.css";
import "@/app/freight.css";

async function Records({ staff }: { staff: boolean }) {
  const account = await workspace().catch(() => undefined);
  if (account === undefined)
    return (
      <div className="account-card">
        <p>Shipment information is temporarily unavailable.</p>
        <Link href="/">Return home</Link>
        <form action={signOut}>
          <button className="link">Sign out</button>
        </form>
      </div>
    );
  if (!account) redirect(staff ? "/login?area=staff" : "/login");
  if (staff !== (account.role === "staff"))
    redirect(staff ? "/portal" : "/staff");
  const desk = await loadDesk(account).catch(() => null);
  return (
    <section className="account-card records">
      <div className="row">
        <div className="tag">
          {staff ? "Staff workspace" : "Customer portal"}
        </div>
        <form action={signOut}>
          <button className="link">Sign out</button>
        </form>
      </div>
      <h1>
        {staff ? "Operations" : "My freight"}{" "}
        <em>{staff ? "desk" : "portal"}</em>
      </h1>
      <p>Signed in as {account.username}</p>
      {desk ? (
        <FreightDesk desk={desk} staff={staff} />
      ) : (
        <p role="alert">
          Quote records are temporarily unavailable. Please reload.
        </p>
      )}
      {account.shipments.length > 0 && (
        <>
          <h3>Other shipments</h3>
          {account.shipments.map((item) => (
            <article key={item.reference}>
              <strong>{item.reference}</strong>
              <span>
                {item.origin} → {item.destination}
              </span>
              <span>{item.status}</span>
              <small>
                {item.expectedDelivery
                  ? "Expected " + item.expectedDelivery
                  : "Delivery date pending"}
              </small>
            </article>
          ))}
        </>
      )}
      <Link href={staff ? "/" : "/#route"}>
        {staff ? "Back to home" : "Request a quote"} →
      </Link>
    </section>
  );
}
export function Workspace({ staff = false }: { staff?: boolean }) {
  return (
    <main className="account hero">
      <BackgroundRipple />
      <Brand />
      <Suspense fallback={<p>Loading shipments…</p>}>
        <Records staff={staff} />
      </Suspense>
    </main>
  );
}
