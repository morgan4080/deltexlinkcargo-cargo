import { money } from "./freight";
type Payload = {
  name?: string;
  account?: string;
  ref?: string;
  mode?: string;
  origin?: string;
  destination?: string;
  total?: number;
  currency?: string;
  transit?: string;
  number?: string;
  station?: string;
  at?: string;
};
export type CustomerMail = {
  id: string;
  recipient: string;
  kind: string;
  payload: Payload;
};
const templates: Record<string, [string, string]> = {
  Welcome: [
    "Welcome to Deltex Link Cargo",
    "Your customer account is ready. Sign in to request freight, review prices and follow each shipment through delivery.",
  ],
  "Request received": [
    "We received your request",
    "Our team will respond within two business hours with routing options, timing and pricing.",
  ],
  "Request linked": [
    "Request added to your account",
    "Your request is now available in your customer portal.",
  ],
  "Quote issued": [
    "Your quote is ready",
    "Review your route, price and service terms in the portal. Confirm to book or decline if your plans have changed.",
  ],
  "Customer declined": [
    "Quote declined",
    "We recorded your decision. You can start another request whenever you need a new route or price.",
  ],
  "Cancelled by staff": [
    "Request cancelled",
    "Our team closed this request. Contact us with your reference if you need assistance.",
  ],
  "Cancelled by customer": [
    "Cancellation confirmed",
    "Your request is closed. You can still find its history in the portal.",
  ],
  "Quote confirmed": [
    "Your booking is confirmed",
    "We recorded your acceptance and opened your milestone plan. You can follow progress from your portal.",
  ],
  "Documents checked": [
    "Documents checked",
    "Our team has reviewed the documents for this booking.",
  ],
  "Cargo received": [
    "Cargo received",
    "We have recorded receipt of your cargo at the origin facility.",
  ],
  Manifested: [
    "Cargo manifested",
    "Your shipment has been added to the transport manifest.",
  ],
  Departed: [
    "Your shipment has departed",
    "Your cargo is on its way. We’ll update you when arrival is recorded.",
  ],
  Arrived: [
    "Your shipment has arrived",
    "Arrival has been recorded. Destination handling may still be in progress.",
  ],
  "Received at destination": [
    "Destination receipt confirmed",
    "The destination team has received your cargo. Final delivery is still pending.",
  ],
  Delivered: [
    "Delivery confirmed",
    "Your shipment has been marked delivered. Review the shipment history and contact us if anything needs attention.",
  ],
  Received: [
    "Goods received",
    "The warehouse has recorded receipt of your goods.",
  ],
  Stored: ["Goods in storage", "Your goods have been placed in storage."],
  Released: [
    "Release confirmed",
    "Release has been recorded for your service request.",
  ],
  Completed: [
    "Service completed",
    "Your service is complete. You can review the full timeline in your portal.",
  ],
  Filed: [
    "Customs declaration filed",
    "Your declaration has been filed for review.",
  ],
  Cleared: [
    "Customs clearance recorded",
    "Your cargo has cleared customs. Release is the next step.",
  ],
};
export const emailEvents = Object.keys(templates);
function escape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export function customerEmail(
  { kind, payload: p }: Pick<CustomerMail, "kind" | "payload">,
  origin: string,
) {
  const [heading, description] = templates[kind] ?? [
    "Your shipment has an update",
    "Sign in to review the latest event.",
  ];
  const link = new URL("/portal", origin).href;
  const summary = p.account
    ? description
    : kind === "Request received"
      ? description + " Save the private code on your submission receipt."
      : "Use the private code on your original receipt to add the request to your customer account and review this update.";
  const intro = kind === "Welcome" && p.name ? "Hello " + p.name + ". " : "";
  const fields: [string, string][] = [];
  if (p.ref) fields.push(["Reference", p.ref]);
  if (p.account) {
    if (p.mode) fields.push(["Service", p.mode]);
    if (p.origin)
      fields.push([
        "Route",
        [p.origin, p.destination === "Service only" ? "" : p.destination]
          .filter(Boolean)
          .join(" → "),
      ]);
    if (
      typeof p.total === "number" &&
      ["Quote issued", "Quote confirmed", "Request linked"].includes(kind)
    )
      fields.push(["Quoted total", money(p.total, p.currency)]);
    if (
      p.transit &&
      ["Quote issued", "Quote confirmed", "Request linked"].includes(kind)
    )
      fields.push(["Estimated time", p.transit]);
    if (p.number)
      fields.push([
        p.mode === "Air" ? "Air waybill" : "Carrier reference",
        p.number,
      ]);
    if (p.station) fields.push(["Station", p.station]);
    if (p.at)
      fields.push([
        "Recorded",
        new Date(p.at).toISOString().slice(0, 16).replace("T", " ") + " UTC",
      ]);
  }
  const label =
    kind === "Quote issued"
      ? "Review your quote"
      : kind === "Welcome"
        ? "Sign in to your account"
        : "View customer portal";
  const footer = "Deltex Link Cargo · International freight forwarding";
  const text = [
    heading,
    intro + summary,
    ...fields.map(([k, v]) => k + ": " + v),
    label + " — " + link,
    footer,
  ].join("\n\n");
  const html = `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><body style="margin:0;background:#f4f5fc;font:16px/1.6 'DM Sans',Arial,sans-serif;color:#10132b">
 <div style="display:none;max-height:0;overflow:hidden">${escape(summary)}</div>
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 10px">
 <table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="max-width:600px;text-align:left;background:#fff;border-radius:18px;overflow:hidden">
 <tr><td style="padding:28px;background:#10132b;color:#fff;font-size:19px;font-weight:bold"><span style="color:#f33525">❯</span><span style="color:#b7bbff">❯</span> &nbsp; Deltex Link Cargo</td></tr>
 <tr><td style="padding:30px"><h1 style="font:italic 34px/1.15 Newsreader,Georgia,serif;margin:0 0 18px">${escape(heading)}</h1><p>${escape(intro + summary)}</p>
 <table width="100%" cellspacing="0" cellpadding="0" style="font-size:14px">${fields.map(([k, v]) => '<tr><th align="left" style="vertical-align:top;color:#545972;width:36%;padding:9px;border-top:1px solid #dfe1ef">' + k + '</th><td style="padding:9px;border-top:1px solid #dfe1ef;overflow-wrap:anywhere">' + escape(v) + "</td></tr>").join("")}</table>
 <p style="margin:26px 0 8px"><a style="display:inline-block;border-radius:12px;background:#4b42e8;color:#fff;text-decoration:none;font-weight:bold;padding:13px 20px" href="${escape(link)}">${label} →</a></p></td></tr>
 <tr><td style="padding:20px 30px;color:#545972;background:#fafaff;font-size:13px">${footer}</td></tr></table></td></tr></table></body></html>`;
  return {
    subject: heading + (p.ref ? " · " + p.ref : "") + " | Deltex Link Cargo",
    text,
    html,
  };
}
