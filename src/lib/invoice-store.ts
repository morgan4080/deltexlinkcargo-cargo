import "server-only";
import { operation, type Account } from "./operations";
import { invoiceSchema, total, type Summary } from "./invoice";
import { invoicePdf } from "./invoice-pdf";
import type { Method } from "./commerce";

export async function invoiceList(account: Account) {
  return operation(account, async (sql, role) => {
    if (role !== "administrator") throw Error("Access denied");
    return (
      await sql.query<Summary>(`SELECT serial::text, data->>'customer' customer, data->>'awb' awb, total_cents::text total,
 to_char(issued AT TIME ZONE 'Africa/Nairobi','DD-MM-YYYY') date FROM freight.invoices ORDER BY issued DESC, serial DESC`)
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
        `SELECT data FROM freight.payment_methods WHERE active AND data->>'currency'='KES' AND data->>'kind' IN ('Bank','Paybill') ORDER BY data->>'kind',id`,
      )
    ).rows.map((r) => r.data);
    if (
      !methods.length ||
      new Set(methods.map((m) => m.kind)).size !== methods.length
    )
      return {
        error:
          "Enable a KES bank or Paybill in Payment settings. Use at most one of each for invoicing.",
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
        { totalCents: amount, currency: "KES" },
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
        "SELECT pdf FROM freight.invoices WHERE serial=$1",
        [serial],
      )
    ).rows[0]?.pdf;
  });
}
