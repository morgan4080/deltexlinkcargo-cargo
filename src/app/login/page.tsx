import { BackgroundRipple } from "@/components/background-ripple";
import { Suspense } from "react";
import Link from "next/link";
import { Brand } from "@/components/icon";
import { LoginForm } from "./form";
import "@/app/account.css";
export const metadata = {
  title: "Sign in | Deltex Link Cargo",
  robots: { index: false },
};
async function Login({ searchParams }: PageProps<"/login">) {
  const staff = (await searchParams).area === "staff";
  return (
    <div className="login-layout" data-tone={staff ? "air" : "sea"}>
      <div className="login-intro">
        <div className="tag">{staff ? "Operations" : "Customer portal"}</div>
        <p>
          {staff ? "From booking" : "Your freight,"}{" "}
          <em>{staff ? "to delivery." : "in one place."}</em>
        </p>
      </div>
      <div className="account-card">
        <div className="tag">Deltex Link Cargo</div>
        <h1>
          {staff ? "Staff" : "Customer"} <em>sign in</em>
        </h1>
        <p>
          {staff
            ? "View the operations team’s shipment list."
            : "View your shipments and expected delivery dates."}
        </p>
        <LoginForm
          key={String(staff)}
          staff={staff}
          next={String((await searchParams).next ?? "")}
        />
        <Link href={staff ? "/login" : "/login?area=staff"}>
          {staff ? "Customer sign in" : "Staff sign in"} ↗
        </Link>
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
