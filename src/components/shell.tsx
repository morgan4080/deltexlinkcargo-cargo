import Link from "next/link";
import { Brand } from "./icon";
import { Header, ServiceLinks, RegionLinks, ContactButton } from "./navigation";
import { QuoteLink } from "./shipment";
import { Direct } from "./direct";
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
            </div>
            <div>
              <h3>Services</h3>
              <ServiceLinks />
            </div>
            <div>
              <h3>Destinations</h3>
              <RegionLinks />
            </div>
            <div>
              <h3>Company</h3>
              <Link href="/#about">About us</Link>
              <Link href="/portal">Customer portal</Link>
              <Link href="/staff">Staff sign in</Link>
              <ContactButton /> <QuoteLink>Request a quote</QuoteLink>
              <Direct config={config} />
            </div>
          </div>
          <div className="row legal">
            © Deltex Link Cargo<a href="#top">Back to top ↑</a>
          </div>
        </div>
      </footer>
    </>
  );
}
