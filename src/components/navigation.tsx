"use client";
import { FadingBar } from "@/components/fading-bar";
import { NavigationLink as Link } from "./navigation-link";
import { Icon, Brand } from "./icon";
import { useShipment } from "./shipment";

export function ContactButton() {
  const { open } = useShipment();
  return <button onClick={() => open({ kind: "contact" })}>Contact us</button>;
}
export function Header() {
  const { market, currency, setCurrency } = useShipment();
  const { open } = useShipment();
  return (
    <FadingBar>
      <div className="wrap">
        <Brand />
        <nav aria-label="Main">
          <Link href="/sourcing">Sourcing</Link>
          <Link href="/shopping">Shopping</Link>
          <Link href="/marketplace">Marketplace</Link>
          <Link href="/orders">My orders</Link>
          <button onClick={() => open({ kind: "contact" })}>Contact</button>
        </nav>
        <div className="actions">
          <select
            className="currency-switch"
            aria-label="Display currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {["KES", ...market.fx.map((f) => f.currency)].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <Link href="/portal" className="outline">
            My account <Icon name="arrow" />
          </Link>{" "}
          <button
            id="menu"
            aria-label="Open menu"
            onClick={() => open({ kind: "menu" })}
          >
            <Icon name="menu" />
          </button>
        </div>
      </div>
    </FadingBar>
  );
}
