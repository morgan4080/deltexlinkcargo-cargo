import { type Quote, totals, milestones, units } from "@/lib/freight";
import { MilestoneIcon, type SymbolCode } from "./milestone-icon";

const cargoCodes = ["BKD", "EXE", "RCS", "MAN", "DEP", "ARR", "RCF"];
const cargoIcons: SymbolCode[] = [
  "BKD",
  "EXE",
  "RCS",
  "MAN",
  "DEP",
  "ARR",
  "ARR",
];
const serviceIcons: SymbolCode[] = ["BKD", "EXE", "RCS", "MAN", "EXE"];
function timestamp(at?: string) {
  if (!at) return "Pending";
  const d = new Date(at);
  const month = d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
  return (
    <time dateTime={at} title="UTC">
      {d.toISOString().slice(8, 10)}-{month}-{d.getUTCFullYear()}{" "}
      {d.toISOString().slice(11, 16)}
    </time>
  );
}
function Table({ fields }: { fields: Record<string, React.ReactNode> }) {
  return (
    <table>
      <thead>
        <tr>
          {Object.keys(fields).map((k) => (
            <th scope="col" key={k}>
              {k}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          {Object.entries(fields).map(([k, value]) => (
            <td key={k}>{value || "—"}</td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}
export function ShipmentPlan({ q }: { q: Quote }) {
  const { tracking, offer, cargo, history } = q;
  if (!tracking) return null;
  const { mode, product } = cargo;
  const { pieces, kg, volume } = totals(cargo);
  const air = mode === "Air",
    freight = mode in units;
  const origin = offer?.originCode || cargo.origin,
    destination = offer?.destinationCode || cargo.destination;
  const steps = milestones(mode);
  const icons = freight ? cargoIcons : serviceIcons;
  const eventAt = (index: number) => history.find((e) => e.step === index);
  const station = (index: number) =>
    eventAt(index)?.station || (index >= 5 ? destination : origin);
  const last = eventAt(tracking.step) ?? history[history.length - 1];
  const summary = air
    ? "AWB Summary"
    : freight
      ? "Shipment Summary"
      : "Service Summary";
  const transport = air
    ? "Flight"
    : mode === "Sea"
      ? "Vessel"
      : mode === "Road"
        ? "Vehicle"
        : "Service";
  const info = freight
    ? {
        [air ? "AWB Number" : "Document Number"]: tracking.number || "Pending",
        [transport]: eventAt(4)?.leg || tracking.leg || "Pending",
        Departure: timestamp(eventAt(4)?.at),
        Arrival: timestamp(eventAt(5)?.at),
        Delivery: timestamp(eventAt(7)?.at),
      }
    : {
        Reference: q.ref,
        Service: mode,
        Location: origin,
        Completion: timestamp(eventAt(steps.length - 1)?.at),
      };
  return (
    <div className="awb">
      <details open>
        <summary>{summary}</summary>
        <div className="awb-latest">
          <strong>LATEST EVENT: </strong>
          {freight && <b>{cargoCodes[tracking.step] ?? "DLV"} </b>}
          {last.title} at {station(tracking.step)} on {timestamp(last.at)} UTC
          {last.note && " · " + last.note}
        </div>
        <div
          className="awb-scroll"
          tabIndex={0}
          role="region"
          aria-label={summary}
        >
          <Table
            fields={{
              Origin: origin,
              Destination: freight ? destination : "—",
              "Total Pieces": pieces || "—",
              "Gross Weight": kg ? Number(kg.toPrecision(6)) + " kg" : "—",
              Product: product,
            }}
          />
        </div>
      </details>
      <details className="awb-plan" open>
        <summary>Milestone Plan</summary>
        <div
          className="awb-scroll"
          tabIndex={0}
          role="region"
          aria-label="Milestones in UTC"
        >
          <div className="awb-stops" role="list">
            {icons.map((icon, i) => {
              const event = eventAt(i);
              const name = event?.title || steps[i];
              return (
                <div
                  key={i}
                  role="listitem"
                  className={event ? "" : "pending"}
                  aria-current={i === tracking.step ? "step" : undefined}
                  title={[name, event?.note].filter(Boolean).join(" · ")}
                >
                  <span>{station(i)}</span>
                  <MilestoneIcon code={icon} mode={mode} />
                  <b>
                    {freight ? <abbr title={name}>{cargoCodes[i]}</abbr> : name}
                  </b>
                  <span>{timestamp(event?.at)}</span>
                  <span>{pieces ? pieces + " pcs" : "—"}</span>
                  {i < icons.length - 1 && (
                    <svg
                      className="awb-arrow"
                      viewBox="0 0 44 20"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 10h29"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path d="M30 1 43 10 30 19Z" />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </details>
      <details open>
        <summary>
          {air
            ? "Flight Details"
            : freight
              ? "Shipping Details"
              : "Service Details"}
        </summary>
        <div
          className="awb-scroll"
          tabIndex={0}
          role="region"
          aria-label="Consignment details"
        >
          <Table fields={info} />
        </div>
        <div className="awb-route">
          {offer?.from && (
            <span>
              {offer.from} → {offer.to}
            </span>
          )}
          <span>
            {offer?.transit}
            {volume > 0 && " · " + Number(volume.toPrecision(6)) + " CBM"} · All
            times UTC
          </span>
        </div>
      </details>
    </div>
  );
}
