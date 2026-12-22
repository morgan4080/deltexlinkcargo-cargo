import { BackgroundRipple } from "@/components/background-ripple";
import { Suspense } from "react";
import Link from "next/link";
import { Brand } from "@/components/icon";
import { AccessForm, LoginForm } from "./form";
import "@/app/account.css";
export const metadata = {
  title: "Sign in | Deltex Link Cargo",
  robots: { index: false },
};
async function Login({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const staff = params.area === "staff";
  const view =
    !staff && (params.view === "signup" || params.view === "reset")
      ? params.view
      : null;
  const next = String(params.next ?? "");
  const path = (view: string) =>
    "/login?" + new URLSearchParams({ view, next });
  return (
    <div className="login-layout" data-tone={staff ? "air" : "sea"}>
      <div className="login-intro">
        <div className="tag">{staff ? "Operations" : "Customer portal"}</div>
        <p>
          {staff ? "From sourcing" : "Your orders,"}{" "}
          <em>{staff ? "to delivery." : "in one place."}</em>
        </p>
      </div>
      <div className="account-card">
        <div className="tag">Deltex Link Cargo</div>
        {view ? (
          <>
            <h1>
              {view === "signup" ? "Create an" : "Reset your"}{" "}
              <em>{view === "signup" ? "account" : "password"}</em>
            </h1>
            <p>
              Verify your email to{" "}
              {view === "signup"
                ? "start sourcing and track your orders"
                : "choose a new customer password"}
              .
            </p>
            <AccessForm key={view} purpose={view} next={next} />
            <Link href={path("")}>Back to sign in</Link>
          </>
        ) : (
          <>
            <h1>
              {staff ? "Staff" : "Customer"} <em>sign in</em>
            </h1>
            <p>
              {staff
                ? "Manage requests, payments and deliveries."
                : "Review offers, payments and delivery updates."}
            </p>
            {!staff && params.done === "signup" && (
              <p role="status">Your account is ready. Sign in to continue.</p>
            )}
            {!staff && params.done === "reset" && (
              <p role="status">
                Password updated. Sign in with your new password.
              </p>
            )}
            <LoginForm
              key={String(staff)}
              staff={staff}
              next={String((await searchParams).next ?? "")}
            />
            {!staff && (
              <nav className="access-links">
                <Link href={path("signup")}>Create account</Link>
                <Link href={path("reset")}>Forgot password?</Link>
              </nav>
            )}
            <Link href={staff ? "/login" : "/login?area=staff"}>
              {staff ? "Customer sign in" : "Staff sign in"} ↗
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
export default function Page(props: PageProps<"/login">) {
  return (
    <main className="account hero">
      <BackgroundRipple />
      <Brand />
      <Suspense fallback={<p>Loading sign in…</p>}>
        <Login {...props} />
      </Suspense>
    </main>
  );
}
