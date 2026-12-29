"use server";
import { authenticate, workspace, sessionName } from "@/lib/access";
import { cookies } from "next/headers";
import { getProfile } from "@/lib/profile";
import { customerData } from "@/lib/privacy";
import { operation } from "@/lib/operations";
export async function privacyAction(form: FormData) {
  const remove = form.get("intent") === "delete";
  const password = String(form.get("password") ?? "");
  if (remove && form.get("confirmation") !== "DELETE")
    return { error: "Type DELETE to confirm." };
  try {
    const current = await workspace();
    if (current?.role !== "authenticated" || !password || password.length > 256)
      return {
        error: "Sign in as a customer and enter your current password.",
      };
    const profile = await getProfile(current);
    const token = await authenticate(profile.email, password);
    const verified = token ? await workspace(token) : null;
    if (
      !verified ||
      verified.role !== "authenticated" ||
      verified.accountId !== current.accountId
    )
      return { error: "Your password could not be verified." };
    if (form.get("intent") === "withdraw") {
      await operation(current, async (sql) => {
        const result = await sql.query(
          "DELETE FROM freight.erasure_requests WHERE account=$1",
          [current.accountId],
        );
        if (result.rowCount)
          await sql.query(
            "INSERT INTO freight.audit(actor,role,action,entity) VALUES('Account holder','customer','Deletion request withdrawn',$1)",
            [current.accountId],
          );
      });
      return { withdrawn: true };
    }
    const result = await customerData(current, profile.email, remove);
    if (result.deleted) (await cookies()).delete(sessionName);
    return result;
  } catch {
    return {
      error:
        "Could not complete your request. Retry or email info@deltexlinkcargo.com.",
    };
  }
}
