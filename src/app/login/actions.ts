"use server";
import { sessionAudit } from "@/lib/operations";
import { siteFromHost } from "@/lib/site";
import { headers, cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authenticate, sessionName, workspace } from "@/lib/access";

export async function signIn(_: string, data: FormData) {
  const identifier = String(data.get("identifier") ?? "").trim();
  const password = String(data.get("password") ?? "");
  const staff = data.get("area") === "staff";
  if (
    !identifier ||
    !password ||
    identifier.length > 254 ||
    password.length > 256
  )
    return "Enter your email or username and password.";
  let token;
  try {
    token = await authenticate(identifier, password);
    const account = token ? await workspace(token) : null;
    if (!account || !token)
      return "Check your sign-in details or contact your account administrator.";
    if ((account.role === "staff") !== staff)
      return "This account belongs to the other sign-in area. Switch below to continue.";
    await sessionAudit(account, "Sign in");
  } catch {
    return "Sign-in is temporarily unavailable. Please try again.";
  }
  (await cookies()).set(sessionName, token, {
    httpOnly: true,
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.LOCAL_HTTP !== "true",
    sameSite: "lax",
    path: "/",
    maxAge: 28800,
  });
  const next = String(data.get("next"));
  redirect(
    staff
      ? "/staff"
      : [
            "orders",
            "orders?view=warehouses",
            "marketplace",
            "sourcing",
          ].includes(next) ||
          /^marketplace\?listing=[a-f0-9-]{36}(&qty=\d{1,5}&mode=(Air|Sea)(&variant=[A-Z0-9-]{1,25})?|&mode=(Air|Sea)&mix=[0-9,:-]{1,1500})?$/.test(
            next,
          )
        ? "/" + next
        : "/portal",
  );
}
export async function signOut() {
  const account = await workspace().catch(() => null);
  if (account) await sessionAudit(account, "Sign out").catch(() => undefined);
  (await cookies()).delete(sessionName);
  redirect("/");
}

import { requestCode, finishAccess, codeTiming } from "@/lib/customer-access";
import { z } from "zod";
export async function customerAccess(
  previous: { email: string; message: string; expiresAt: number | null },
  data: FormData,
) {
  const email = String(data.get("email") || "")
    .trim()
    .toLowerCase();
  const purpose = data.get("purpose") === "reset" ? "reset" : "signup";
  const next = String(data.get("next") || "").slice(0, 1800);
  const verify = data.get("stage") === "verify";
  const failure = (message: string) => ({
    email: verify ? email : "",
    expiresAt: verify ? previous.expiresAt : null,
    message,
  });
  if (!z.email().max(254).safeParse(email).success)
    return {
      email: "",
      expiresAt: null,
      message: "Enter a valid email address.",
    };
  try {
    if (!verify || data.get("resend")) {
      const ok = await requestCode(
        email,
        purpose,
        siteFromHost((await headers()).get("host")),
      );
      const { expiresAt, expired } = await codeTiming(email, purpose);
      return {
        email,
        expiresAt: expired ? null : expiresAt,
        message: ok
          ? "Check your inbox. Only the latest six-digit code works for 10 minutes."
          : expiresAt && !expired
            ? "No new code was sent. Use the latest code or wait before requesting another."
            : "No code was sent. Try again later. You can request one per minute and five per hour.",
      };
    }
    const code = String(data.get("code") || "").trim(),
      password = String(data.get("password") || ""),
      name = String(data.get("name") || "").trim();
    if (!/^\d{6}$/.test(code))
      return failure("Enter the six digits from your email.");
    if (purpose === "signup" && (!name || name.length > 100))
      return failure("Enter your name.");
    if (
      password.length < 12 ||
      Buffer.byteLength(password) > 72 ||
      password.includes("\0")
    )
      return failure("Use at least 12 characters and at most 72 bytes.");
    if (password !== data.get("confirm"))
      return failure("The passwords did not match. Try again.");
    const error = await finishAccess(
      email,
      purpose,
      code,
      password,
      name,
      data.get("updates") === "on",
    );
    if (error) {
      const timing = await codeTiming(email, purpose);
      return {
        ...failure(error),
        expiresAt: timing.expired ? null : timing.expiresAt,
      };
    }
  } catch {
    return failure(
      "We couldn’t complete that step. Please try again or contact info@deltexlinkcargo.com.",
    );
  }
  redirect("/login?" + new URLSearchParams({ done: purpose, next }));
}
