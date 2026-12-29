"use server";
import { workspace } from "@/lib/access";
import { issueInvoice } from "@/lib/invoice-store";
import { revalidatePath } from "next/cache";
export async function saveInvoice(input: unknown) {
  try {
    const account = await workspace();
    if (account?.role !== "staff")
      return { error: "Sign in as an administrator." };
    const result = await issueInvoice(account, input);
    if ("serial" in result) revalidatePath("/manage/invoices");
    return result;
  } catch {
    return {
      error:
        "Could not issue this invoice. Check your access and payment settings, then retry.",
    };
  }
}
