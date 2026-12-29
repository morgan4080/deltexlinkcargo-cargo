import "server-only";
import { siteOrigin } from "./site";
import { db } from "./operations";
import { customerEmail, type CustomerMail } from "./customer-email";
import { adminCopies, deliver, mailEnabled } from "./mail";
import { createHash } from "node:crypto";
import { invoiceMoney } from "./invoice";
async function invoiceMessage(row: CustomerMail) {
  const serial = row.payload.invoice;
  if (!serial || !/^\d{1,18}$/.test(serial)) throw Error("Invalid invoice");
  const record = (
    await db().query(
      `SELECT i.data->>'currency' currency,i.total_cents,p.recorded,coalesce(p.pdf,i.pdf) pdf FROM freight.invoices i LEFT JOIN freight.invoice_payments p USING(serial) WHERE serial=$1`,
      [serial],
    )
  ).rows[0];
  if (!record) throw Error("Missing invoice");
  const ref = "DLC55-" + serial,
    amount = invoiceMoney(Number(record.total_cents), record.currency ?? "KES");
  const status = record.recorded ? "Paid in full" : "Amount due";
  const instruction = record.recorded
    ? "Thank you for your payment. Your paid invoice is attached for your records. No further payment is due."
    : "Your invoice is attached. Please use the payment details and terms in the PDF. If you have already paid, please reply with your transaction reference.";
  const origin = siteOrigin(row.payload.site);
  return {
    subject:
      "Deltex Link Cargo | Invoice " + ref + (record.recorded ? " | Paid" : ""),
    text: [
      "Hello,",
      instruction,
      ref + " · " + status + " · " + amount,
      "Questions? Reply to this email and include the invoice number.",
      "Deltex Link Cargo",
      origin,
    ].join("\n\n"),
    html: `<div style="font:16px/1.6 Arial,sans-serif;color:#101833;max-width:560px;margin:auto;border-top:4px solid #db3023;padding:24px"><strong style="color:#b1221a">DELTEX LINK CARGO</strong><h2>Invoice ${ref}</h2><p>Hello,</p><p>${instruction}</p><p style="background:#f3f5fa;padding:16px">${status}<br><strong style="font-size:22px">${amount}</strong></p><p>Questions? Reply to this email and include the invoice number.</p><a href="${origin}">Deltex Link Cargo</a></div>`,
    attachments: [
      { filename: "Invoice-" + ref + ".pdf", content: record.pdf as Buffer },
    ],
  };
}
export async function dispatchBatch() {
  // Lease a message at a time. Multiple workers may share the database.
  for (let n = 0; n < 15; n++) {
    const row = (
      await db()
        .query<CustomerMail>(`UPDATE freight.mail SET attempts=attempts+1,failure=NULL,available=now()+interval '2 minutes'
 WHERE id=(SELECT m.id FROM freight.mail m WHERE m.sent IS NULL AND NOT m.suppressed AND m.attempts<6 AND m.available<=now()
 AND NOT EXISTS(SELECT FROM freight.mail prev WHERE prev.payload->>'ref'=m.payload->>'ref' AND prev.created<m.created AND prev.sent IS NULL AND NOT prev.suppressed AND prev.attempts<6)
 ORDER BY m.created LIMIT 1 FOR UPDATE SKIP LOCKED)
 RETURNING id,recipient,kind,payload`)
    ).rows[0];
    if (!row) return;
    try {
      let signupSite: string | undefined;
      if (row.payload.account) {
        const current = await db().query(
          `SELECT p.signup_site FROM freight.identities i LEFT JOIN freight.profiles p USING(account)
           WHERE i.account=$1 AND i.email=$2 AND i.kind='authenticated'
           AND ($3 IN ('Welcome','Password changed') OR p.email_consent=i.email)`,
          [row.payload.account, row.recipient, row.kind],
        );
        signupSite = current.rows[0]?.signup_site;
        if (!current.rowCount) {
          await db().query(
            "UPDATE freight.mail SET suppressed=true WHERE id=$1",
            [row.id],
          );
          continue;
        }
      }
      const body =
        row.kind === "Invoice"
          ? await invoiceMessage(row)
          : customerEmail(row, siteOrigin(row.payload.site, signupSite));
      await deliver(
        {
          to: [row.recipient],
          ...(row.kind.startsWith("Staff ")
            ? await adminCopies(row.recipient)
            : {}),
          ...body,
        },
        createHash("sha256")
          .update("deltex:" + row.id)
          .digest("hex"),
        row.kind,
      );
      await db().query(
        "UPDATE freight.mail SET sent=now(),failure=NULL WHERE id=$1",
        [row.id],
      );
    } catch {
      await db().query(
        "UPDATE freight.mail SET failure='Delivery unavailable',available=now()+interval '1 minute'*power(2,attempts) WHERE id=$1",
        [row.id],
      );
    }
  }
}
export function startWorker() {
  if (
    !mailEnabled() ||
    process.env.NEXT_PHASE === "phase-production-build" ||
    !process.env.FREIGHT_DATABASE_URL
  )
    return;
  const state = globalThis as typeof globalThis & { deltexMailer?: boolean };
  if (state.deltexMailer) return;
  state.deltexMailer = true;
  const poll = async () => {
    try {
      await dispatchBatch();
    } catch {
      console.error("Deltex mail queue is unavailable");
    } finally {
      setTimeout(poll, 15000).unref();
    }
  };
  void poll();
}
