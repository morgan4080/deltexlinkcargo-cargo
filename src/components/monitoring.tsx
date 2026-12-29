import { db, operation } from "@/lib/operations";
import { workspace } from "@/lib/access";
import { revalidatePath } from "next/cache";
import { mailEnabled } from "@/lib/mail";
import Link from "next/link";
async function retry(data: FormData) {
  "use server";
  const user = await workspace();
  if (user?.role !== "staff") return;
  await operation(user, async (sql, role) => {
    if (role !== "administrator") return;
    const id = String(data.get("id"));
    const result = await sql.query(
      `UPDATE freight.mail SET attempts=0,failure=NULL,available=now() WHERE id=$1 AND attempts>=6 AND failure IS NOT NULL AND sent IS NULL AND NOT suppressed AND kind<>'Invoice' RETURNING kind`,
      [id],
    );
    if (result.rowCount)
      await sql.query(
        "INSERT INTO freight.audit(actor,role,action,entity) VALUES($1,$2,'Mail retry requested',$3)",
        [user.username, role, id],
      );
  });
  revalidatePath("/manage/monitoring");
}
const time = (v: Date) =>
  v.toLocaleString("en-GB", { timeZone: "Africa/Nairobi" });
export async function Monitoring() {
  const [queue, activity, requests, issues] = await Promise.all([
    db().query(
      `SELECT count(*) FILTER (WHERE attempts<6) waiting,count(*) FILTER (WHERE attempts>=6 AND failure IS NOT NULL) failed,count(*) FILTER(WHERE available<now()-interval '15 minutes' AND failure IS NULL) overdue FROM freight.mail WHERE sent IS NULL AND NOT suppressed`,
    ),
    db().query(
      `SELECT category,count(*) FILTER(WHERE outcome='Accepted') accepted,count(*) FILTER(WHERE outcome='Failed') failed,count(*) FILTER(WHERE outcome='Partial') partial,max(happened) latest FROM freight.mail_activity WHERE happened>now()-interval '7 days' GROUP BY category ORDER BY latest DESC`,
    ),
    db().query(
      "SELECT requested,email,account FROM freight.erasure_requests JOIN freight.identities USING(account) ORDER BY requested",
    ),
    db().query(
      `SELECT id,kind,recipient,attempts,available,failure FROM freight.mail WHERE sent IS NULL AND NOT suppressed AND (attempts>0 OR available<now()-interval '15 minutes') ORDER BY attempts DESC,created LIMIT 100`,
    ),
  ]);
  const q = queue.rows[0];
  return (
    <>
      <section className="sheet">
        <div className="activity-heading">
          <h2>Outbound email</h2>
          <Link className="link" href="/manage/monitoring">
            Refresh
          </Link>
        </div>
        <p>
          {mailEnabled() ? "Mail configured" : "Sending disabled"} · East Africa
          time
        </p>
        <div className="manage-tiles">
          {[
            ["Queued", q.waiting],
            ["Retries exhausted", q.failed],
            ["Overdue", q.overdue],
          ].map(([label, count]) => (
            <div className="sheet" key={label}>
              <small>{label}</small>
              <h2>{count}</h2>
            </div>
          ))}
        </div>
        <h3>Delivery attempts · last 7 days</h3>
        <p>
          Accepted means the relay took the message. Partial means it rejected
          some recipients. Inbox delivery and bounces are not tracked.
        </p>
        {!activity.rowCount && <p>No attempts recorded yet.</p>}
        {activity.rows.map((r) => (
          <div key={r.category} className="event-line">
            <div>
              <strong>{r.category}</strong>
              <small>Last attempt · {time(r.latest)}</small>
            </div>
            <span>
              {r.accepted} accepted · {r.failed} failed · {r.partial} partial
            </span>
          </div>
        ))}
      </section>
      <section className="sheet">
        <h2>Queue review</h2>
        <p>
          Up to 100 retrying, failed or overdue messages. Check with the
          recipient before retrying. Direct messages such as one-time codes must
          be requested again.
        </p>
        {!issues.rowCount && <p>No messages need attention.</p>}
        {issues.rows.map((r) => (
          <div key={r.id} className="event-line">
            <div>
              <strong>{r.kind}</strong>
              <p>{r.recipient}</p>
              <small>
                {r.attempts} attempts ·{" "}
                {r.attempts >= 6 && r.failure
                  ? "Failed"
                  : "Next check " + time(r.available)}
              </small>
            </div>
            {r.attempts >= 6 &&
              r.failure &&
              (r.kind === "Invoice" ? (
                <Link href="/manage/invoices">Review invoice ↗</Link>
              ) : (
                <form action={retry}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="link">Retry email</button>
                </form>
              ))}
          </div>
        ))}
      </section>
      <section className="sheet">
        <h2>Deletion requests ({requests.rowCount})</h2>
        <p>
          Contact customers promptly to resolve open work. Once the records are
          closed, ask the customer to confirm deletion again in My account.
          Handle any wider privacy request separately and document the outcome.
        </p>
        {requests.rows.map((r) => (
          <div className="event-line" key={r.account}>
            <a href={"mailto:" + r.email}>{r.email}</a>
            <small>Requested {time(r.requested)}</small>
          </div>
        ))}
      </section>
    </>
  );
}
