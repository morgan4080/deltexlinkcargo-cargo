import { money } from "./freight";
type Payload = {
  invoice?: string;
  site?: string;
  code?: string;
  name?: string;
  account?: string;
  ref?: string;
  mode?: string;
  origin?: string;
  destination?: string;
  total?: number;
  gbp?: number;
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
  "Staff Privacy review": [
    "Customer deletion request",
    "A customer has requested account deletion while work is still open. Sign in to Email and privacy, review the outstanding items and respond promptly. Do not send account data before verifying the requester.",
  ],
  "Staff Requested": [
    "New sourcing request",
    "Check supplier availability, quantities and delivery costs. Suggested reply — We’ve received your request and will confirm availability and a delivered price in KES.",
  ],
  "Staff Awaiting payment": [
    "Customer accepted an offer",
    "Check the reservation and wait for the payment reference. Suggested reply — Your offer is accepted. Please use the payment details in My orders and submit your reference there.",
  ],
  "Staff Payment review": [
    "Payment needs review",
    "Match the transaction to the bank or M-Pesa record before confirming. Suggested reply — Thank you for the reference. We’ll confirm once we’ve matched the payment.",
  ],
  "Staff Cancelled": [
    "Order cancelled",
    "Check for any outstanding reservation or payment. Suggested reply — Your request is closed. If you already paid, please send us your order reference so we can follow up.",
  ],
  "Staff Paid": [
    "Order ready for purchasing",
    "Check the agreed terms and arrange the purchase. Suggested reply — Your payment has been confirmed. We’ll notify you when your items have been purchased.",
  ],
  "Verify signup": [
    "Confirm your email",
    "Enter the code below on the signup page within 10 minutes. Never share this code. If you didn’t request an account, ignore this message.",
  ],
  "Verify reset": [
    "Reset your password",
    "Enter this code on the password reset page within 10 minutes. Keep it private. If this wasn’t you, ignore this email. Your password has not changed.",
  ],
  "Password changed": [
    "Your password has changed",
    "Sign in with your new password. If you didn’t make this change, reset your password and contact our team immediately.",
  ],
  "Sign in": [
    "New sign-in to your customer account",
    "If this was you, no action is needed. Otherwise, reset your password and contact us immediately.",
  ],
  "Sign out": [
    "You’ve signed out",
    "This browser session has ended. Sign in again when you need to manage an order.",
  ],
  "Account updated": [
    "Account preferences saved",
    "Review your contact details and notification choices. If you didn’t make these changes, contact us immediately.",
  ],
  "Contact received": [
    "Thank you for contacting Deltex",
    "Our team received your enquiry. Reply to this email to add details or include a product link.",
  ],
  "Order Requested": [
    "We received your sourcing request",
    "We’ll check availability, costs and delivery options to Kenya. You can follow the request in My orders. No payment is due yet.",
  ],
  "Order Quoted": [
    "Your offer is ready",
    "Review the delivered price and terms in My orders. Accept the offer to see payment options, or cancel if it’s no longer needed.",
  ],
  "Order Awaiting payment": [
    "Your offer is accepted",
    "Open My orders for the current M-Pesa or bank instructions. Pay the full amount shown for one account in its listed currency, then submit your transaction reference there.",
  ],
  "Payment correction": [
    "Please review your payment reference",
    "Our team couldn’t verify the payment. Read the note in My orders and correct the reference. If you have already paid, contact us before paying again.",
  ],
  "Order Payment review": [
    "Payment reference received",
    "We’re checking your payment. Please keep your receipt and wait for confirmation. No further payment is needed now.",
  ],
  "Order Paid": [
    "Payment confirmed",
    "We verified your payment. Keep your receipt. We’ll update you once the purchase is complete.",
  ],
  "Order Purchased": [
    "Your purchase is complete",
    "We’ll let you know when your goods reach the warehouse.",
  ],
  "Order At warehouse": [
    "Your order reached the warehouse",
    "Our team will prepare your goods for dispatch. Check that your contact number is current.",
  ],
  "Order Shipped": [
    "Your order is on its way",
    "Open My orders for the tracking reference. We’ll update you when delivery is recorded.",
  ],
  "Order Delivered": [
    "Your order was marked delivered",
    "Please check the items and quantities. If anything is missing or damaged, reply with your order reference and photos.",
  ],
  "Order Cancelled": [
    "Order cancelled",
    "This request is closed. If you already sent payment, contact us with your order reference so we can investigate.",
  ],
  Welcome: [
    "Welcome to Deltex Link Cargo",
    "Your account is ready. Sign in to source products from the UK or China, review offers and follow delivery to Kenya. Manage email updates in Account.",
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
  const staff = kind.startsWith("Staff ");
  const order = kind.startsWith("Order ") || kind === "Payment correction";
  const account = [
    "Account updated",
    "Sign in",
    "Sign out",
    "Welcome",
    "Password changed",
  ].includes(kind);
  const link = new URL(
    staff
      ? "/login?area=staff"
      : order
        ? "/orders"
        : kind === "Account updated"
          ? "/account"
          : account
            ? "/login"
            : kind === "Contact received"
              ? "/"
              : "/portal",
    origin,
  ).href;
  const summary =
    staff || p.account || p.code || kind === "Contact received"
      ? description
      : kind === "Request received"
        ? description + " Save the private code on your submission receipt."
        : "Use the private code on your original receipt to add the request to your customer account and review this update.";
  const intro =
    kind === "Welcome" && p.name && !p.name.startsWith("customer-")
      ? "Hello " + p.name + ". "
      : "";
  const fields: [string, string][] = [];
  if (p.code) fields.push(["Verification code", p.code]);
  if ((order || staff) && typeof p.total === "number")
    fields.push([
      "Order total",
      money(p.total, p.currency) + (p.gbp ? " or " + money(p.gbp, "GBP") : ""),
    ]);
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
  const label = staff
    ? "Open staff portal"
    : order
      ? "View my orders"
      : kind === "Account updated"
        ? "Review account"
        : kind === "Contact received"
          ? "Visit Deltex"
          : account
            ? "Sign in"
            : kind === "Quote issued"
              ? "Review your quote"
              : "View customer portal";
  const footer =
    "Deltex Link Cargo · UK and China to Kenya · info@deltexlinkcargo.com";
  const text = [
    heading,
    intro + summary,
    ...fields.map(([k, v]) => k + ": " + v),
    p.code ? "" : label + " — " + link,
    footer,
  ].join("\n\n");
  const html = `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><body style="margin:0;background:#f4f5fc;font:16px/1.6 'DM Sans',Arial,sans-serif;color:#10132b">
 <div style="display:none;max-height:0;overflow:hidden">${escape(summary)}</div>
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 10px">
 <table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="max-width:600px;text-align:left;background:#fff;border-radius:18px;overflow:hidden">
 <tr><td style="padding:28px;background:#10132b;color:#fff;font-size:19px;font-weight:bold"><span style="color:#f33525">❯</span><span style="color:#fe970d">❯</span> &nbsp; Deltex Link Cargo</td></tr>
 <tr><td style="padding:30px"><h1 style="font:italic 34px/1.15 Newsreader,Georgia,serif;margin:0 0 18px">${escape(heading)}</h1><p>${escape(intro + summary)}</p>
 <table width="100%" cellspacing="0" cellpadding="0" style="font-size:14px">${fields.map(([k, v]) => '<tr><th align="left" style="vertical-align:top;color:#545972;width:36%;padding:9px;border-top:1px solid #dfe1ef">' + k + '</th><td style="padding:9px;border-top:1px solid #dfe1ef;overflow-wrap:anywhere">' + escape(v) + "</td></tr>").join("")}</table>
 ${p.code ? "" : `<p style="margin:26px 0 8px"><a style="display:inline-block;border-radius:12px;background:#be2119;color:#fff;text-decoration:none;font-weight:bold;padding:13px 20px" href="${escape(link)}">${label} →</a></p>`}</td></tr>
 <tr><td style="padding:20px 30px;color:#545972;background:#fafaff;font-size:13px">${footer}</td></tr></table></td></tr></table></body></html>`;
  return {
    subject: heading + (p.ref ? " · " + p.ref : "") + " | Deltex Link Cargo",
    text,
    html,
  };
}
