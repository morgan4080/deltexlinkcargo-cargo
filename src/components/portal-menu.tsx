"use client";
import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { FadingBar } from "./fading-bar";
import { Brand, Icon } from "./icon";
import { signOut } from "@/app/login/actions";
import type { Role } from "@/lib/permissions";
function Entry({ href, name }: { href: string; name: string }) {
  return (
    <Link href={href}>
      {name} <Icon name="diagonal" />
    </Link>
  );
}
export function PortalMenu({
  staff,
  username,
  role,
  children,
}: {
  staff: boolean;
  username: string;
  role: Role | null;
  children?: ReactNode;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const area = staff ? "Staff workspace" : "Customer portal";
  return (
    <>
      <FadingBar className="workspace-top">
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
      </FadingBar>
      <dialog
        onClickCapture={(e) => {
          if ((e.target as Element).closest("a,nav button"))
            drawer.current?.close();
        }}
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
            {children ?? (
              <Link href={staff ? "/staff" : "/portal"}>Overview</Link>
            )}{" "}
          </nav>
          <div className="menu-bottom">
            {(!staff || role === "administrator" || role === "operations") && (
              <Entry href="/orders" name={staff ? "Manage orders" : "Orders"} />
            )}
            {!staff && (
              <>
                <Entry href="/orders?view=warehouses" name="Warehouses" />
                <Entry href="/orders?view=quotations" name="Quotations" />
                <Entry href="/orders?view=payments" name="Payments" />
                <Entry href="/orders?view=notifications" name="Notifications" />
                <Entry href="/sourcing" name="Source a product" />
              </>
            )}
            {staff && role === "administrator" && (
              <>
                <Entry href="/manage" name="Manage" />
                <Entry href="/manage/products" name="Product listings" />
                <Entry href="/manage/invoices" name="Invoices" />
                <Entry href="/manage/payments" name="Payment settings" />
                <Entry href="/manage/fx" name="Exchange rates" />
                <Entry href="/manage/monitoring" name="Email and privacy" />
              </>
            )}
            <Link href="/marketplace">
              Marketplace <Icon name="diagonal" />
            </Link>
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
    </>
  );
}
