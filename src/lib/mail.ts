import "server-only";
import { siteOrigin, type Site } from "./site";
import nodemailer from "nodemailer";
import { readFileSync } from "node:fs";
import { customerEmail } from "./customer-email";
import { createHash } from "node:crypto";
import type { ContactInfo } from "./content";
import { z } from "zod";
import { db } from "./operations";
export async function adminCopies(primary: string) {
  const { rows } = await db().query<{ email: string }>(
    `SELECT DISTINCT lower(email) AS email FROM freight.identities
     JOIN freight.staff_access USING(account)
     WHERE kind='staff' AND role='administrator' AND lower(email)<>lower($1)
     ORDER BY 1`,
    [primary.trim()],
  );
  return rows.length ? { bcc: rows.map((row) => row.email) } : {};
}
export const inquiry = z
  .object({
    key: z.literal("contact"),
    email: z.email().max(254),
    body: z.string().trim().min(1).max(16000),
  })
  .strict();
const env = process.env;
export function mailEnabled() {
  return (
    env.MAIL_DISABLED !== "true" &&
    !!env.MAIL_FROM &&
    (env.SMTP_HOST
      ? !!(env.SMTP_USER && (env.SMTP_KEY_FILE || env.SMTP_PASSWORD))
      : !!env.RESEND_API_KEY)
  );
}
export function smtpTransport() {
  const pass = env.SMTP_KEY_FILE
    ? readFileSync(env.SMTP_KEY_FILE, "utf8").trim()
    : env.SMTP_PASSWORD;
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: false,
    requireTLS: true,
    connectionTimeout: 8500,
    greetingTimeout: 8500,
    socketTimeout: 20000,
    disableFileAccess: true,
    disableUrlAccess: true,
    auth: { user: env.SMTP_USER, pass },
  });
}
const recipients = { contact: env.CONTACT_TO };
export function publicConfig(): ContactInfo {
  const enabled = mailEnabled();
  return {
    contact: enabled && !!recipients.contact,
    phone: env.PUBLIC_PHONE,
    email: env.PUBLIC_EMAIL || "info@deltexlinkcargo.com",
    aog: env.PUBLIC_AOG,
  };
}
type Message = {
  to: string[];
  bcc?: string[];
  subject: string;
  text: string;
  html?: string;
  reply_to?: string;
  attachments?: { filename: string; content: Buffer }[];
};
export async function deliver(
  message: Message,
  token: string,
  category = "Transactional",
) {
  let outcome = "Failed";
  try {
    outcome = await transmit(message, token);
  } finally {
    if (env.FREIGHT_DATABASE_URL) {
      await db()
        .query(
          "INSERT INTO freight.mail_activity(category,outcome) VALUES($1,$2)",
          [category, outcome],
        )
        .catch(() => console.error("Mail activity write failed"));
    }
  }
}
async function transmit(message: Message, token: string) {
  if (!mailEnabled()) throw Error("Email is disabled");
  if (env.SMTP_HOST) {
    const { reply_to, ...content } = message;
    const info = await smtpTransport().sendMail({
      ...content,
      from: env.MAIL_FROM,
      replyTo: reply_to || env.PUBLIC_EMAIL,
      messageId: "<" + token + "@deltexlinkcargo.com>",
    });
    if (!info.accepted.length) throw Error("Email not accepted");
    if (info.rejected?.length) return "Partial";
    return "Accepted";
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(8500),
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": token,
    },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      ...message,
      attachments: message.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content.toString("base64"),
      })),
    }),
  });
  if (!response.ok || !(await response.json()).id)
    throw Error("Mail service unavailable");
  return "Accepted";
}
export async function sendInquiry(
  { key, email, body }: z.infer<typeof inquiry>,
  site?: Site,
) {
  const recipient = recipients[key];
  if (!recipient || !publicConfig()[key]) throw Error("Delivery unavailable");
  const hash = createHash("sha256")
    .update(JSON.stringify([key, email, body, site]))
    .digest("hex");
  await deliver(
    {
      to: [recipient],
      ...(await adminCopies(recipient)),
      reply_to: email,
      subject: "New commercial inquiry",
      text: body,
    },
    hash + "-staff",
    "Inquiry notification",
  );
  await deliver(
    {
      to: [email],
      ...customerEmail(
        { kind: "Contact received", payload: {} },
        siteOrigin(site),
      ),
    },
    hash + "-receipt",
    "Inquiry receipt",
  );
}
