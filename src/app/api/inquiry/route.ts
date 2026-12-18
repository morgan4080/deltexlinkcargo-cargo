import { inquiry, publicConfig, sendInquiry } from "@/lib/mail";
import { receive } from "@/lib/freight-store";
import { requestSchema } from "@/lib/freight";
const attempts = new Map<string, number>();
let expires = 0;
function limited(request: Request) {
  // Only trust the IP when the edge overwrites it.
  const ip =
    process.env.VERCEL || process.env.TRUST_NGINX === "true"
      ? (request.headers.get("x-real-ip") ?? "unknown")
      : "local";
  const now = Date.now();
  if (now >= expires) {
    expires = now + 60000;
    attempts.clear();
  }
  const count = (attempts.get(ip) ?? 0) + 1;
  attempts.set(ip, count);
  return count > 10;
}
const fail = (status: number) => Response.json({ ok: false }, { status });
export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415);
  if (limited(request)) return fail(429);
  const reader = request.body?.getReader();
  if (!reader) return fail(400);
  let raw = "";
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    raw += decoder.decode(value, { stream: true });
    if (raw.length > 16000) {
      await reader.cancel();
      return fail(413);
    }
  }
  let input: unknown;
  try {
    input = JSON.parse(raw + decoder.decode());
  } catch {
    return fail(400);
  }
  if (
    typeof input === "object" &&
    input &&
    "key" in input &&
    input.key === "quote"
  ) {
    const parsed = requestSchema.safeParse(input);
    if (!parsed.success) return fail(400);
    try {
      const receipt = await receive(parsed.data);
      const mailed = Boolean(
        receipt.queued && process.env.RESEND_API_KEY && process.env.MAIL_FROM,
      );
      if (receipt.created && publicConfig().quote) {
        const { email, body } = parsed.data;
        await sendInquiry({
          key: "quote",
          email,
          body: receipt.ref + "\n" + body,
        }).then(
          () => true,
          () => false,
        );
      }
      return Response.json(
        { ok: true, ...receipt, mailed },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch {
      return fail(503);
    }
  }
  const parsed = inquiry.safeParse(input);
  if (!parsed.success) return fail(400);
  if (!publicConfig()[parsed.data.key]) return fail(503);
  try {
    await sendInquiry(parsed.data);
    return Response.json({ ok: true });
  } catch {
    return fail(502);
  }
}
