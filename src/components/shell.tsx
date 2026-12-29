import { NavigationLink as Link } from "./navigation-link";
import { Brand } from "./icon";
import { Header, ContactButton } from "./navigation";

import { Direct, Offices } from "./direct";
import { publicConfig } from "@/lib/mail";
export function Shell({ children }: { children: React.ReactNode }) {
  const config = publicConfig();
  return (
    <>
      <a className="skip" href="#route">
        Skip to content
      </a>
      <Header />
      {children}
      <footer>
        <div className="wrap">
          <div className="columns">
            <div>
              <Brand />
              <p>Sourcing and shopping from the UK and China to Kenya.</p>
              <Direct config={config} />
            </div>
            <div>
              <h3>Explore</h3>
              <Link href="/shopping">Shopping</Link>
              <Link href="/sourcing">Sourcing</Link>
              <Link href="/marketplace">Marketplace</Link>
            </div>
            <div>
              <h3>Account</h3>
              <Link href="/orders">My orders</Link>
              <Link href="/account">Settings</Link>
              <Link href="/policies/privacy">Privacy and data</Link>
              <Link href="/policies/terms">Customer terms</Link>
              <Link href="/policies/returns">Returns and refunds</Link>
            </div>
            <div>
              <h3>Company</h3>
              <Link href="/#about">About us</Link>
              <Link href="/portal">Customer portal</Link>
              <Link href="/staff">Staff sign in</Link>
              <ContactButton />
            </div>
          </div>
          <Offices />
          <div className="row legal">
            © Deltex Link Cargo<a href="#top">Back to top ↑</a>
          </div>
        </div>
      </footer>
    </>
  );
}
