"use client";
import { BackgroundRipple } from "@/components/background-ripple";
import { useState } from "react";
import type { Service } from "@/lib/content";

import { RouteForm } from "./route-form";
const warehouse = [
  ["Storage location", "City or region"],
  ["Stock volume", "Pallets, units or cubic metres"],
  ["Storage period", "Expected duration or dates"],
];
const customs = [
  ["Clearance location", "Country, port or airport"],
  ["Country of origin", "Where the goods were made"],
  ["Shipment status", "Planned, in transit or arrived"],
];
export function ServicePlanner({
  service,
  options,
}: {
  service: Service;
  options: [string, string][];
}) {
  const [option, setOption] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const fields = service.mode
    ? null
    : service.slug === "customs-clearance"
      ? customs
      : warehouse;
  const request = {
    service,
    option: option || "Recommend an option",
    inputs: fields?.map(([key]) => key + ": " + (values[key] ?? "").trim()),
  };
  return (
    <section className="mist planner" id="options">
      <BackgroundRipple variant="mist" />
      <div className="wrap">
        <div>
          <div className="tag">Compare options</div>
          <h2>
            Which works <em>for you?</em>
          </h2>
          <div className="choices" role="group" aria-label="Service options">
            {options.map(([name, description]) => (
              <button
                type="button"
                key={name}
                aria-pressed={option === name}
                onClick={() => setOption(option === name ? "" : name)}
              >
                <span>
                  <strong>{name}</strong>
                  <small>{description}</small>
                </span>
                <span className="marker" aria-hidden="true">
                  {option === name ? "✓" : "+"}
                </span>
              </button>
            ))}
          </div>
        </div>
        <RouteForm request={request}>
          <label className="preference">
            {service.name}
            <select
              name="preference"
              value={option}
              onChange={(e) => setOption(e.target.value)}
            >
              <option value="">Recommend an option</option>
              {options.map(([name]) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          {fields?.map(([name, hint]) => (
            <label className="service-input" key={name}>
              {name}
              <input
                name={name}
                required
                pattern=".*\S.*"
                placeholder={hint}
                value={values[name] ?? ""}
                onChange={(e) =>
                  setValues({ ...values, [name]: e.target.value })
                }
              />
            </label>
          ))}
          {option === "Aircraft on Ground" && (
            <small>
              For immediate dispatch, use the 24/7 AOG channel. This form is for
              standard quotes.
            </small>
          )}
        </RouteForm>
      </div>
    </section>
  );
}
