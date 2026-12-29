import "server-only";
import { operation, type Account } from "./operations";
import { invoiceSchema, total, type Summary } from "./invoice";
import { invoicePdf } from "./invoice-pdf";
import type { Method } from "./commerce";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { matchesFullAmount, paymentMethods } from "./invoice";
import { mailEnabled } from "./mail";
import type { Site } from "./site";

export async function invoiceList(account: Account) {
  return operation(account, async (sql, role) => {
    if (role !== "administrator") throw Error("Access denied");
    return (
      await sql.query<Summary>(`SELECT i.serial::text, coalesce(data->>'currency','KES') currency, data->>'exchangeRate' "exchangeRate", data->>'customer' customer, data->>'awb' awb, data->>'contact' contact, i.total_cents::text total,
 to_char(issued AT TIME ZONE 'Africa/Nairobi','DD-MM-YYYY') date,
 to_char(p.recorded AT TIME ZONE 'Africa/Nairobi','DD-MM-YYYY HH24:MI') paid,p.method,p.reference,
 m.id "mailId",m.recipient,to_char(m.sent AT TIME ZONE 'Africa/Nairobi','DD-MM-YYYY HH24:MI') mailed,
 CASE WHEN m.sent IS NOT NULL THEN 'Sent' WHEN m.attempts>=6 AND m.failure IS NOT NULL THEN 'Failed' WHEN m.id IS NOT NULL THEN 'Queued' END "mailStatus"
 FROM freight.invoices i LEFT JOIN freight.invoice_payments p USING(serial)
 LEFT JOIN LATERAL (SELECT id,recipient,sent,attempts,failure FROM freight.mail WHERE kind='Invoice' AND payload->>'invoice'=i.serial::text ORDER BY created DESC LIMIT 1) m ON true
 ORDER BY issued DESC, i.serial DESC`)
    ).rows;
  });
}
export async function issueInvoice(account: Account, input: unknown) {
  const parsed = invoiceSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;
  return operation(account, async (sql, role) => {
    if (role !== "administrator") throw Error("Access denied");
    await sql.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      data.requestId,
    ]);
    const previous = (
      await sql.query(
        "SELECT serial::text, author=$2 AND data=$3::jsonb AS same FROM freight.invoices WHERE request_id=$1",
        [data.requestId, account.accountId, data],
      )
    ).rows[0];
    if (previous)
      return previous.same
        ? { serial: String(previous.serial) }
        : {
            error:
              "This invoice has already been issued. Refresh to create another.",
          };
    const methods = (
      await sql.query<{ data: Method }>(
        `SELECT data FROM freight.payment_methods WHERE active AND data->>'currency'=$1 AND data->>'kind' IN ('Bank','Paybill') ORDER BY data->>'kind',id`,
        [data.currency],
      )
    ).rows.map((r) => r.data);
    if (!methods.length || methods.length > 2)
      return {
        error: `Enable one or two bank or Paybill methods for ${data.currency} in Payment settings.`,
      };
    const { serial, date } = (
      await sql.query<{ serial: string; date: string }>(
        `SELECT nextval('freight.invoices_serial_seq')::text serial,to_char(now() AT TIME ZONE 'Africa/Nairobi','DD-MM-YYYY') date`,
      )
    ).rows[0];
    const pdf = await invoicePdf(data, serial, date, methods);
    const amount = total(data.lines);
    await sql.query(
      "INSERT INTO freight.invoices(serial,request_id,author,data,total_cents,pdf) OVERRIDING SYSTEM VALUE VALUES($1,$2,$3,$4,$5,$6)",
      [serial, data.requestId, account.accountId, data, amount, pdf],
    );
    await sql.query(
      "INSERT INTO freight.audit(actor,role,action,entity,details) VALUES($1,$2,'Invoice issued',$3,$4)",
      [
        account.username,
        role,
        "DLC55-" + serial,
        {
          totalCents: amount,
          currency: data.currency,
          exchangeRate: data.exchangeRate,
        },
      ],
    );
    return { serial };
  });
}
export async function downloadInvoice(account: Account, serial: string) {
  return operation(account, async (sql, role) => {
    if (role !== "administrator") return null;
    return (
      await sql.query<{ pdf: Buffer }>(
        "SELECT coalesce(p.pdf,i.pdf) pdf FROM freight.invoices i LEFT JOIN freight.invoice_payments p USING(serial) WHERE serial=$1",
        [serial],
      )
    ).rows[0]?.pdf;
  });
}

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("email"),
    recipient: z.email().max(254),
    last: z.string().max(100),
  }),
  z.object({
    action: z.literal("payment"),
    amount: z.string(),
    method: z.enum(paymentMethods),
    reference: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9 ./_-]{2,79}$/),
  }),
]);
export async function manageInvoice(
  account: Account,
  serial: string,
  input: unknown,
  site?: Site,
) {
  const parsed = actionSchema.safeParse(input);
  if (
    !parsed.success ||
    typeof serial !== "string" ||
    !/^[1-9]\d{0,17}$/.test(serial)
  )
    return {
      error:
        "Check the email address or transaction details. References must be 3–80 characters.",
    };
  const action = parsed.data;
  return operation(account, async (sql, role) => {
    if (role !== "administrator") throw Error("Access denied");
    await sql.query("SELECT pg_advisory_xact_lock($1::bigint)", [serial]);
    const row = (
      await sql.query(
        `SELECT i.data,i.total_cents,p.recorded,to_char(issued AT TIME ZONE 'Africa/Nairobi','DD-MM-YYYY') issued,
     to_char(now() AT TIME ZONE 'Africa/Nairobi','DD-MM-YYYY') today FROM freight.invoices i LEFT JOIN freight.invoice_payments p USING(serial) WHERE serial=$1`,
        [serial],
      )
    ).rows[0];
    if (!row) return { error: "Invoice not found." };
    const audit = (event: string, details: object) =>
      sql.query(
        "INSERT INTO freight.audit(actor,role,action,entity,details) VALUES($1,$2,$3,$4,$5)",
        [account.username, role, event, "DLC55-" + serial, details],
      );
    if (action.action === "email") {
      if (!mailEnabled()) return { error: "Email is unavailable." };
      const last = (
        await sql.query(
          `SELECT id,sent,attempts,failure FROM freight.mail WHERE kind='Invoice' AND payload->>'invoice'=$1 ORDER BY created DESC LIMIT 1`,
          [serial],
        )
      ).rows[0];
      if (
        (last?.id ?? "") !== action.last ||
        (last && !last.sent && (last.attempts < 6 || !last.failure))
      )
        return {
          error: "Already queued or sent. Refresh to check delivery status.",
        };
      const id = "invoice:" + randomUUID();
      await sql.query(
        "INSERT INTO freight.mail(id,recipient,kind,payload) VALUES($1,$2,'Invoice',$3)",
        [id, action.recipient, { invoice: serial, site }],
      );
      await audit("Invoice email queued", { id });
      return { message: "Email queued. Refresh to check its status." };
    }
    if (row.recorded) return { error: "This invoice is already paid." };
    if (action.method === "M-PESA" && (row.data.currency ?? "KES") !== "KES")
      return { error: "M-PESA requires a KES invoice." };
    if (!matchesFullAmount(action.amount, Number(row.total_cents)))
      return { error: "The cleared amount must equal the full invoice total." };
    const pdf = await invoicePdf(row.data, serial, row.issued, [], {
      date: row.today,
      method: action.method,
      reference: action.reference,
    });
    const result = await sql.query(
      `INSERT INTO freight.invoice_payments(serial,total_cents,method,reference,actor,pdf) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
      [
        serial,
        row.total_cents,
        action.method,
        action.reference,
        account.accountId,
        pdf,
      ],
    );
    if (!result.rowCount)
      return { error: "Invoice or transaction reference already recorded." };
    await audit("Invoice paid in full", {
      method: action.method,
      totalCents: row.total_cents,
      currency: row.data.currency ?? "KES",
    });
    return {
      message: "Paid in full. The paid PDF is ready to download or email.",
    };
  });
}
