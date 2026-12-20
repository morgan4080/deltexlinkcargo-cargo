"use client";
import { type ReactNode } from "react";
import { services, type ServiceRequest } from "@/lib/content";
import { origins } from "@/lib/content";
import { Icon } from "./icon";
import { useShipment } from "./shipment";
export function RouteForm({
  request,
  children,
}: {
  request?: ServiceRequest;
  children?: ReactNode;
}) {
  const { prices, route, setRoute, open } = useShipment();
  const { mode, origin, destination } = route;
  return (
    <form
      className="quote"
      id="route"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        setRoute({ ...route, mode: request?.service.mode ?? mode });
        open({ kind: "quote", request });
      }}
    >
      <div className="row">
        <h2>{request ? "Request a quote" : "Plan your shipment"}</h2>
        <small>Step 1 of 2</small>
      </div>
      {children ?? (
        <fieldset>
          <legend>Freight mode</legend>
          <button
            type="button"
            className="help link"
            onClick={() => open({ kind: "help" })}
          >
            Help me choose
          </button>
          <div className="modes">
            {services.map(
              ({ mode: m }) =>
                m && (
                  <label key={m} data-tone={m.toLowerCase()} className="mode">
                    <input
                      type="radio"
                      name="mode"
                      value={m}
                      checked={mode === m}
                      onChange={() => setRoute({ ...route, mode: m })}
                      required
                    />
                    <span>
                      <Icon name={m} />
                      {m}
                    </span>
                  </label>
                ),
            )}
          </div>
        </fieldset>
      )}
      <div className="lane-select">
        <label>
          <Icon name="origin" />
          Origin
          <select
            required
            name="origin"
            value={origin}
            onChange={(e) => setRoute({ ...route, origin: e.target.value })}
          >
            <option value="">Choose origin</option>
            {origins.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          <Icon name="down" />
        </label>
        <span className="lane-direction" aria-hidden="true">
          <Icon name="arrow" />
        </span>
        <label>
          <Icon name="destination" />
          Destination
          <input readOnly name="destination" value={destination} />
        </label>
      </div>
      {prices[origin]
        ?.filter((p) => p.startsWith(request?.service.mode ?? mode))
        .map((p) => (
          <small className="lane-price" key={p}>
            {p}
          </small>
        ))}
      <button className="primary">
        Continue to cargo details <Icon name="arrow" />
      </button>

      <div className="note">
        <Icon name="clock" />
        Quote response within two business hours
      </div>
    </form>
  );
}
