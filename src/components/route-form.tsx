"use client";
import { useState, type ReactNode } from "react";
import { services, type ServiceRequest } from "@/lib/content";
import { LocationField } from "./location-field";
import { Icon } from "./icon";
import { useShipment } from "./shipment";
export function RouteForm({
  request,
  children,
}: {
  request?: ServiceRequest;
  children?: ReactNode;
}) {
  const { route, setRoute, open } = useShipment();
  const { mode, origin, destination } = route;
  const [notice, setNotice] = useState("");
  const [errorField, setInvalid] = useState("");
  const invalid =
    origin.trim() &&
    destination.trim() &&
    origin.trim().toLowerCase() !== destination.trim().toLowerCase()
      ? ""
      : errorField;
  function clear() {
    setInvalid("");
    setNotice("");
  }
  return (
    <form
      className="quote"
      id="route"
      autoComplete="off"
      onMouseDownCapture={(event) => {
        // Keep the suggestions in place until the pressed button receives its click.
        if (
          event.target instanceof Element &&
          event.target.closest("button") &&
          event.currentTarget.querySelector(".location-field input:focus")
        )
          event.preventDefault();
      }}
      onClickCapture={(event) => {
        if (event.target instanceof Element)
          event.target.closest("button")?.focus();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        clear();
        if (request?.inputs) {
          open({ kind: "quote", request });
          return;
        }
        const a = origin.trim(),
          b = destination.trim();
        if (!a || !b || a.toLowerCase() === b.toLowerCase()) {
          const field = !a ? "origin" : "destination";
          setInvalid(field);
          setNotice(
            !a
              ? "Enter an origin."
              : !b
                ? "Enter a destination."
                : "Choose a destination different from the origin.",
          );
          event.currentTarget
            .querySelector<HTMLInputElement>("[name=" + field + "]")
            ?.focus();
          return;
        }
        setRoute({
          ...route,
          mode: request?.service.mode ?? mode,
          origin: a,
          destination: b,
        });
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
                  <label key={m} className="mode">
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
      {!request?.inputs && (
        <div className="pair">
          {(["origin", "destination"] as const).map((key) => (
            <LocationField
              key={key}
              name={key}
              value={route[key]}
              invalid={invalid === key}
              onChange={(value) => {
                clear();
                setRoute({ ...route, [key]: value });
              }}
            />
          ))}
          <button
            className="swap"
            type="button"
            aria-label="Swap origin and destination"
            onClick={() => {
              setRoute({ ...route, origin: destination, destination: origin });
              setInvalid("");
              setNotice("Origin and destination swapped.");
            }}
          >
            <Icon name="swap" />
          </button>
        </div>
      )}
      <button className="primary">
        Continue to cargo details <Icon name="arrow" />
      </button>
      <output
        id="route-status"
        className={invalid ? "error" : ""}
        aria-live="polite"
      >
        {errorField && !invalid ? "" : notice}
      </output>
      <div className="note">
        <Icon name="clock" />
        Quote response within two business hours
      </div>
    </form>
  );
}
