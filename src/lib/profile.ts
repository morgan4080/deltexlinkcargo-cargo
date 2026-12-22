import "server-only";
import { z } from "zod";
import { db, operation, queueCustomer, type Account } from "./operations";

export type Profile = {
  name: string;
  company: string;
  jobTitle: string;
  phone: string;
  email: string;
  emailUpdates: boolean;
  whatsapp: boolean;
  sms: boolean;
  version: number;
};
export async function getProfile(user: Account) {
  const result = await db().query<Profile>(
    `
 SELECT coalesce(p.display_name,'') AS name,coalesce(p.company,'') AS company,
 coalesce(p.job_title,'') AS "jobTitle",coalesce(p.phone,'') AS phone,i.email,
 coalesce(p.email_consent=i.email,false) AS "emailUpdates",coalesce(p.whatsapp,false) AS whatsapp,
 coalesce(p.sms,false) AS sms,coalesce(p.version,0) AS version
 FROM freight.identities i LEFT JOIN freight.profiles p USING(account) WHERE i.account=$1`,
    [user.accountId],
  );
  if (!result.rows[0]) throw Error("Account unavailable");
  return result.rows[0];
}
const field = z.string().trim().max(100);
const profileInput = z
  .object({
    name: field,
    company: field,
    jobTitle: field,
    phone: z
      .string()
      .max(40)
      .transform((s) => s.replace(/[ ()-]/g, "")),
    email: z.email(),
    emailUpdates: z.boolean(),
    whatsapp: z.boolean(),
    sms: z.boolean(),
    version: z.number().int().nonnegative(),
  })
  .strict();
export type SaveResult =
  { error: string; profile?: never } | { profile: Profile; error?: never };
export async function updateProfile(
  user: Account,
  input: unknown,
): Promise<SaveResult> {
  const parsed = profileInput.safeParse(input);
  if (!parsed.success)
    return {
      error: "Check the form and keep each name or title under 101 characters.",
    };
  const p = parsed.data;
  if ((p.phone || p.whatsapp || p.sms) && !/^\+[1-9]\d{7,14}$/.test(p.phone))
    return {
      error:
        "Enter a mobile number with its country code, for example +254 712 345 678.",
    };
  return operation(user, async (sql) => {
    const result = await sql.query(
      `
 INSERT INTO freight.profiles AS p(account,display_name,company,job_title,phone,email_consent,whatsapp,sms)
 SELECT i.account,$2,$3,$4,$5,CASE WHEN $6 THEN i.email END,$7,$8
 FROM freight.identities i WHERE i.account=$1 AND i.email=$9
 AND ($10::integer=0 OR EXISTS (SELECT FROM freight.profiles WHERE account=$1 AND version=$10))
 ON CONFLICT(account) DO UPDATE SET display_name=excluded.display_name,company=excluded.company,
 job_title=excluded.job_title,phone=excluded.phone,email_consent=excluded.email_consent,
 whatsapp=excluded.whatsapp,sms=excluded.sms,version=p.version+1,updated=now()
 WHERE p.version=$10 RETURNING version`,
      [
        user.accountId,
        p.name,
        p.company,
        p.jobTitle,
        p.phone,
        p.emailUpdates,
        p.whatsapp,
        p.sms,
        p.email,
        p.version,
      ],
    );
    if (!result.rowCount)
      return {
        error:
          "Your account changed in another window. Reload this page before saving.",
      };
    await queueCustomer(sql, user.accountId, "Account updated");
    return { profile: { ...p, version: result.rows[0].version as number } };
  });
}
