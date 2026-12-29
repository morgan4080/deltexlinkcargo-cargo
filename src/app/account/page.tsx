import { PortalMenu } from "@/components/portal-menu";
import { db, roleFor } from "@/lib/operations";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icon";
import { BackgroundRipple } from "@/components/background-ripple";
import { workspace } from "@/lib/access";
import { getProfile } from "@/lib/profile";
import { ProfileForm } from "./profile-form";
import { PrivacyControls } from "./privacy-controls";
import "../workspace.css";
import "./settings.css";

export const metadata = {
  title: "My account | Deltex Link Cargo",
  robots: { index: false },
};
async function Settings() {
  const user = await workspace().catch(() => undefined);
  if (user === null) redirect("/login");
  const data = user && (await getProfile(user).catch(() => null));
  if (!user || !data)
    return (
      <div className="workspace-width settings-error">
        <h1>Account unavailable</h1>
        <p>We couldn’t load your details. Please try again.</p>
        <Link href="/">Return home</Link>
      </div>
    );
  const staff = user.role === "staff";
  const role = await roleFor(user);
  return (
    <>
      <PortalMenu
        staff={staff}
        role={role}
        username={data.name || user.username}
      />
      <div className="workspace-hero hero">
        <BackgroundRipple />
        <div className="workspace-width">
          <div>
            <Link className="settings-back" href={staff ? "/staff" : "/portal"}>
              <Icon name="left" />
              {staff ? "Staff workspace" : "Customer portal"}
            </Link>
            <h1>
              My <em>account</em>
            </h1>
          </div>
        </div>
      </div>
      <ProfileForm
        key={user.accountId}
        username={user.username}
        initial={data}
      />
      {!staff && (
        <PrivacyControls
          requested={
            !!(
              await db().query(
                "SELECT 1 FROM freight.erasure_requests WHERE account=$1",
                [user.accountId],
              )
            ).rowCount
          }
        />
      )}
    </>
  );
}
export default function AccountPage() {
  return (
    <main className="workspace settings" data-tone="source">
      <Suspense fallback={<p>Loading your account…</p>}>
        <Settings />
      </Suspense>
    </main>
  );
}
