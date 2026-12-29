import "server-only";
import { createHmac, randomInt, randomUUID } from "node:crypto";
import { db, operation, queueCustomer } from "./operations";
import { customerEmail } from "./customer-email";
import { deliver, mailEnabled } from "./mail";
import { z } from "zod";

import { siteOrigin, type Site } from "./site";
type Purpose = "signup" | "reset";
function secret() {
  const value = process.env.ACCOUNT_BRIDGE_SECRET;
  if (!value || value.length < 32)
    throw Error("Customer access not configured");
  return value;
}
function digest(email: string, purpose: Purpose, code: string) {
  return createHmac("sha256", secret())
    .update(JSON.stringify([email, purpose, code]))
    .digest("hex");
}
export async function requestCode(
  email: string,
  purpose: Purpose,
  site?: Site,
) {
  if (!mailEnabled()) throw Error("Email unavailable");
  const code = randomInt(100000, 1000000).toString();
  const hash = digest(email, purpose, code);
  const allowed = await operation(null, async (sql) => {
    await sql.query("SELECT pg_advisory_xact_lock(1751401)");
    await sql.query(
      "DELETE FROM freight.email_challenges WHERE issued<now()-interval '1 day'",
    );
    const recent = await sql.query(
      "SELECT count(*)::int AS n FROM freight.email_challenges WHERE issued>now()-interval '1 minute'",
    );
    if (recent.rows[0].n >= 40) return false;
    const result = await sql.query(
      `INSERT INTO freight.email_challenges AS c(email,purpose,digest,site) VALUES($1,$2,$3,$4)
 ON CONFLICT(email) DO UPDATE SET site=excluded.site,digest=excluded.digest,purpose=excluded.purpose,attempts=0,issued=now(),
 sends=CASE WHEN c.window_start<now()-interval '1 hour' THEN 1 ELSE c.sends+1 END,
 window_start=CASE WHEN c.window_start<now()-interval '1 hour' THEN now() ELSE c.window_start END
 WHERE c.issued<now()-interval '60 seconds' AND (c.sends<5 OR c.window_start<now()-interval '1 hour')`,
      [email, purpose, hash, site],
    );
    return !!result.rowCount;
  });
  if (!allowed) return false;
  const body = customerEmail(
    {
      kind: purpose === "signup" ? "Verify signup" : "Verify reset",
      payload: { code },
    },
    siteOrigin(site),
  );
  await deliver(
    { to: [email], ...body },
    randomUUID(),
    purpose === "signup" ? "Signup code" : "Password reset code",
  );
  return true;
}
export async function codeTiming(email: string, purpose: Purpose) {
  const { rows } = await db().query(
    `SELECT issued + interval '10 minutes' AS expires,
            issued <= now() - interval '10 minutes' AS expired,
            attempts >= 5 AS locked, digest = '' AS used
       FROM freight.email_challenges WHERE email=$1 AND purpose=$2`,
    [email, purpose],
  );
  const row = rows[0];
  return {
    expiresAt:
      row && !row.used && !row.locked
        ? (row.expires.getTime() as number)
        : null,
    expired: !!row?.expired,
    locked: !!row?.locked,
  };
}
export async function finishAccess(
  email: string,
  purpose: Purpose,
  code: string,
  password: string,
  name: string,
  updates: boolean,
) {
  const used = await db().query(
    `UPDATE freight.email_challenges SET attempts=attempts+1,
 digest=CASE WHEN digest=$3 THEN '' ELSE digest END
 WHERE email=$1 AND purpose=$2 AND attempts<5 AND digest<>'' AND issued>now()-interval '10 minutes'
 RETURNING digest='' AS valid,site`,
    [email, purpose, digest(email, purpose, code)],
  );
  if (!used.rows[0]?.valid) {
    const timing = await codeTiming(email, purpose);
    if (timing.expired)
      return "Your code expired. Select Resend code to get a new one.";
    if (timing.locked)
      return "Too many incorrect attempts. Request a new code.";
    if (!timing.expiresAt)
      return "No active code for this step. Request a new code.";
    return "That code is incorrect. Enter the six digits from the latest email.";
  }
  const result = await fetch(
    (process.env.STRAPI_URL || "http://127.0.0.1:1337") +
      "/api/customer-access",
    {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        "Content-Type": "application/json",
        "x-deltex-bridge": secret(),
      },
      body: JSON.stringify({ purpose, email, password }),
    },
  );
  if (result.status === 409)
    return "This email already has an account. Sign in or reset your password.";
  if (result.status === 403)
    return "We couldn’t update this customer account. Contact our team for help.";
  if (!result.ok) throw Error("Account service unavailable");
  const account = z
    .string()
    .min(1)
    .parse((await result.json()).account);
  await operation(null, async (sql) => {
    await sql.query(
      "SELECT set_config('deltex.actor',$1,true),set_config('deltex.role','customer',true)",
      [account],
    );
    if (purpose === "signup") {
      await sql.query(
        "INSERT INTO freight.profiles(account,display_name,email_consent,signup_site) VALUES($1,$2,$3,$4)",
        [account, name, updates ? email : null, used.rows[0].site],
      );
      await sql.query(
        "UPDATE freight.mail SET payload=jsonb_set(payload,'{name}',to_jsonb($2::text)) WHERE id=$1 AND sent IS NULL",
        ["welcome:" + account, name],
      );
    } else {
      await sql.query(
        "INSERT INTO freight.password_changes(account) VALUES($1) ON CONFLICT(account) DO UPDATE SET changed=now()",
        [account],
      );
      await queueCustomer(sql, account, "Password changed");
    }
    await sql.query(
      "INSERT INTO freight.audit(actor,role,action,entity) VALUES($1,'customer',$2,$1)",
      [account, purpose === "signup" ? "Email verified" : "Password changed"],
    );
  });
  return "";
}
