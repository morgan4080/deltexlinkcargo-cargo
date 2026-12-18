import { z } from "zod";

const predictions = z.object({
  suggestions: z
    .array(
      z.object({
        placePrediction: z
          .object({ text: z.object({ text: z.string() }) })
          .optional(),
      }),
    )
    .optional(),
});
const counts = new Map<string, number>();
let resetAt = 0;

export async function POST(request: Request) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  const fail = (status: number) =>
    Response.json({ suggestions: [] }, { status });
  if (!key) return fail(503);
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415);
  const length = Number(request.headers.get("content-length"));
  if (!length || length > 2048) return fail(413);
  const data = z
    .object({ input: z.string().trim().min(3).max(200) })
    .safeParse(await request.json().catch(() => null));
  if (!data.success) return fail(400);
  const now = Date.now();
  if (now >= resetAt) {
    counts.clear();
    resetAt = now + 60000;
  }
  const client =
    process.env.VERCEL || process.env.TRUST_NGINX === "true"
      ? (request.headers.get("x-real-ip") ?? "unknown")
      : "local";
  const count = (counts.get(client) ?? 0) + 1;
  counts.set(client, count);
  if (count > 90) return fail(429);
  try {
    const response = await fetch(
      "https://places.googleapis.com/v1/places:autocomplete",
      {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(4500)]),
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask": "suggestions.placePrediction.text.text",
        },
        body: JSON.stringify({ input: data.data.input, languageCode: "en" }),
      },
    );
    if (!response.ok) return fail(502);
    const { suggestions = [] } = predictions.parse(await response.json());
    const labels = suggestions.flatMap(({ placePrediction: p }) =>
      p ? [p.text.text] : [],
    );
    return Response.json(
      { suggestions: [...new Set(labels)] },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return fail(502);
  }
}
