"use server";
import { headers } from "next/headers";
import { siteFromHost } from "@/lib/site";
import { SettlementError } from "@/lib/pricing-store";
import { workspace } from "@/lib/access";
import { CommerceError, saveCommerce } from "@/lib/commerce-store";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
export async function submitCommerce(form: FormData) {
  try {
    const account = await workspace();
    if (!account) return { error: "Sign in again before saving." };
    const message = await saveCommerce(
      account,
      form,
      siteFromHost((await headers()).get("host")),
    );
    for (const route of [
      "/",
      "/orders",
      "/marketplace",
      "/manage",
      "/manage/products",
      "/manage/payments",
      "/manage/fx",
      "/portal",
      "/staff",
    ])
      revalidatePath(route);
    return { message };
  } catch (e) {
    return {
      error:
        e instanceof CommerceError || e instanceof SettlementError
          ? e.message
          : e instanceof ZodError
            ? "Check quantities, amounts, links and required fields. Singles contain one unit. Pallets contain at least two."
            : "Could not save. Reload to check the latest status.",
    };
  }
}
