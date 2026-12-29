"use server";
import { workspace } from "@/lib/access";
import { issueInvoice, manageInvoice } from "@/lib/invoice-store";
import { headers } from "next/headers";
import { siteFromHost } from "@/lib/site";
import { revalidatePath } from "next/cache";
export async function invoiceAction(serial: string, input: unknown) {
  try {
    const account = await workspace();
    if (account?.role !== "staff")
      return { error: "Sign in as an administrator." };
    const result = await manageInvoice(
      account,
      serial,
      input,
      siteFromHost((await headers()).get("host")),
    );
    revalidatePath("/manage/invoices");
    return result;
  } catch {
    return {
      error:
        "Unable to confirm this action. Refresh the invoice history before retrying.",
    };
  }
}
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
