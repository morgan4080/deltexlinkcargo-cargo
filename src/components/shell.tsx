import { NavigationLink as Link } from "./navigation-link";
import { Brand } from "./icon";
import { Header, ServiceLinks, RegionLinks, ContactButton } from "./navigation";
import { QuoteLink } from "./shipment";
import { Direct, Offices } from "./direct";
import { publicConfig } from "@/lib/mail";
export function Shell({ children }: { children: React.ReactNode }) {
  const config = publicConfig();
  return (
    <>
      <a className="skip" href="#route">
        Skip to freight quote
      </a>
      <Header />
      {children}
      <footer>
        <div className="wrap">
          <div className="columns">
            <div>
              <Brand />
              <p>Independent international freight forwarding.</p>
              <Direct config={config} />
            </div>
            <div>
              <h3>Services</h3>
              <ServiceLinks />
              <Link href="/sourcing">Sourcing</Link>
              <Link href="/marketplace">Marketplace</Link>
            </div>
            <div>
              <h3>Routes</h3>
              <RegionLinks />
            </div>
            <div>
              <h3>Company</h3>
              <Link href="/#about">About us</Link>
              <Link href="/portal">Customer portal</Link>
              <Link href="/staff">Staff sign in</Link>
              <ContactButton /> <QuoteLink>Request a quote</QuoteLink>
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
