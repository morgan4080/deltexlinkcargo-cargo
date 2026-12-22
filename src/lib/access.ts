import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";

export const sessionName = "deltex_session";
const url = process.env.STRAPI_URL || "http://127.0.0.1:1337";
const schema = z.object({
  accountId: z.string().min(1),
  username: z.string(),
  role: z.enum(["staff", "authenticated"]),
  shipments: z.array(
    z.object({
      reference: z.string(),
      origin: z.string(),
      destination: z.string(),
      status: z.string(),
      expectedDelivery: z.string().nullable(),
    }),
  ),
});
export async function authenticate(identifier: string, password: string) {
  const response = await fetch(url + "/api/auth/local", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (
    response.status === 400 ||
    response.status === 401 ||
    response.status === 403
  )
    return null;
  if (!response.ok) throw Error("Sign-in unavailable");
  return z.string().parse((await response.json()).jwt);
}
export async function workspace(token?: string) {
  const jwt = token ?? (await cookies()).get(sessionName)?.value;
  if (!jwt) return null;
  const response = await fetch(url + "/api/workspace", {
    headers: { Authorization: "Bearer " + jwt },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if ([401, 403].includes(response.status)) return null;
  if (!response.ok) throw Error("Service unavailable");
  const account = schema.parse(await response.json());
  if (account.role === "authenticated") {
    const { db } = await import("./operations");
    const iat = JSON.parse(
      Buffer.from(jwt.split(".")[1], "base64url").toString(),
    ).iat;
    if (
      !Number.isFinite(iat) ||
      (
        await db().query(
          "SELECT 1 FROM freight.password_changes WHERE account=$1 AND changed>=to_timestamp($2)",
          [account.accountId, iat],
        )
      ).rowCount
    )
      return null;
  }
  return account;
}
