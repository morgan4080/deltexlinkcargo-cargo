import "server-only";
import { createHash } from "node:crypto";
import type { ContactInfo } from "./content";
import { z } from "zod";
export const inquiry = z
  .object({
    key: z.enum(["quote", "contact"]),
    email: z.email().max(254),
    body: z.string().trim().min(1).max(16000),
  })
  .strict();
const env = process.env;
const recipients = { quote: env.QUOTE_TO, contact: env.CONTACT_TO };
export function publicConfig(): ContactInfo {
  const enabled = Boolean(env.RESEND_API_KEY && env.MAIL_FROM);
  return {
    quote: enabled && !!recipients.quote,
    contact: enabled && !!recipients.contact,
    phone: env.PUBLIC_PHONE,
    email: env.PUBLIC_EMAIL,
    aog: env.PUBLIC_AOG,
    address: env.PUBLIC_ADDRESS,
  };
}
async function deliver(
  message: { to: string[]; subject: string; text: string; reply_to?: string },
  token: string,
) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(8500),
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": token,
    },
    body: JSON.stringify({ from: env.MAIL_FROM, ...message }),
  });
  if (!response.ok || !(await response.json()).id)
    throw Error("Mail service unavailable");
}
export async function sendInquiry({
  key,
  email,
  body,
}: z.infer<typeof inquiry>) {
  const recipient = recipients[key];
  if (!recipient || !publicConfig()[key]) throw Error("Delivery unavailable");
  const hash = createHash("sha256")
    .update(JSON.stringify([key, email, body]))
    .digest("hex");
  const quote = key === "quote";
  await deliver(
    {
      to: [recipient],
      reply_to: email,
      subject: quote ? "New freight quote request" : "New commercial inquiry",
      text: body,
    },
    hash + "-staff",
  );
  await deliver(
    {
      to: [email],
      subject: "Deltex Link Cargo | Request received",
      text: quote
        ? "Thank you for your freight quote request. We’ll reply within two business hours with routing options, transit times and pricing."
        : "Thank you for contacting Deltex Link Cargo. Our team has received your inquiry.",
    },
    hash + "-receipt",
  );
}
