"use server";
import { sessionAudit } from "@/lib/operations";
import { cookies } from "next/headers";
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
      : ["orders", "marketplace", "sourcing"].includes(next) ||
          /^marketplace\?listing=[a-f0-9-]{36}(&qty=\d{1,5}&mode=(Air|Sea))?$/.test(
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
