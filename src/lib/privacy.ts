import "server-only";
import { operation, type Account } from "./operations";
export async function customerData(
  account: Account,
  email: string,
  remove = false,
) {
  if (account.role !== "authenticated") throw Error("Customer only");
  return operation(account, async (sql) => {
    const id = account.accountId;
    const user = (
      await sql.query(
        "SELECT account,username,email FROM freight.identities WHERE account=$1 AND email=$2 AND kind='authenticated'",
        [id, email],
      )
    ).rows[0];
    if (!user) throw Error("Account changed");
    if (remove) {
      const result = (
        await sql.query("SELECT freight.erase_customer($1,$2) result", [
          id,
          email,
        ])
      ).rows[0].result;
      if (result === "review" && process.env.ORDER_TO) {
        await sql.query(
          `INSERT INTO freight.mail(id,recipient,kind,payload)
          SELECT 'privacy:'||account||':'||extract(epoch FROM requested),$2,'Staff Privacy review','{}'::jsonb
          FROM freight.erasure_requests WHERE account=$1 ON CONFLICT DO NOTHING`,
          [id, process.env.ORDER_TO],
        );
      }
      return { deleted: result === "deleted", review: result === "review" };
    }
    const records = async (query: string) =>
      (await sql.query(query, [id])).rows;
    const data = {
      exportedAt: new Date().toISOString(),
      user,
      profile:
        (await records("SELECT * FROM freight.profiles WHERE account=$1"))[0] ??
        null,
      orders: await records(
        "SELECT id,data,updated FROM freight.orders WHERE owner=$1 ORDER BY updated",
      ),
      quotations: await records(
        "SELECT ref,data,updated FROM freight.quotes WHERE owner=$1 ORDER BY updated",
      ),
      shipments: (
        await records("SELECT freight.customer_shipments($1) shipments")
      )[0].shipments,
      emails: await records(
        "SELECT created,recipient,kind,payload,sent,suppressed FROM freight.mail WHERE payload->>'account'=$1 ORDER BY created",
      ),
      activity: await records(
        "SELECT happened,action,details FROM freight.audit WHERE entity=$1 AND role IN ('customer','system') ORDER BY happened",
      ),
      pendingPrivacyRequests: await records(
        "SELECT requested FROM freight.erasure_requests WHERE account=$1",
      ),
    };
    await sql.query(
      "INSERT INTO freight.audit(actor,role,action,entity) VALUES('Account holder','customer','Account data exported',$1)",
      [id],
    );
    return { data };
  });
}
