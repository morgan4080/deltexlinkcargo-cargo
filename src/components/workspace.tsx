import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { workspace } from "@/lib/access";
import { loadDesk } from "@/lib/freight-store";
import { getProfile } from "@/lib/profile";
import { FreightDesk } from "./freight-desk";
import { signOut } from "@/app/login/actions";
import "@/app/account.css";
import "@/app/freight.css";
import "@/app/workspace.css";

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
  const [desk, profile] = await Promise.all([
    loadDesk(account).catch(() => null),
    getProfile(account).catch(() => null),
  ]);

  if (!desk)
    return (
      <div className="account-card">
        <p role="alert">
          Quote records are temporarily unavailable. Please reload.
        </p>
        <form action={signOut}>
          <button className="link">Sign out</button>
        </form>
      </div>
    );
  return (
    <FreightDesk
      desk={desk}
      staff={staff}
      username={profile?.name || account.username}
      accountId={account.accountId}
      legacy={account.shipments}
    />
  );
}
export function Workspace({ staff = false }: { staff?: boolean }) {
  return (
    <main className="workspace" data-tone={staff ? "air" : "sea"}>
      <Suspense fallback={<p>Loading your workspace…</p>}>
        <Records staff={staff} />
      </Suspense>
    </main>
  );
}
