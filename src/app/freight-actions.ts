"use server";
import { refresh } from "next/cache";
import { workspace } from "@/lib/access";
import { change, DeskError } from "@/lib/freight-store";
export async function updateDesk(form: FormData) {
  try {
    const account = await workspace();
    if (!account) return { error: "Sign in again to continue." };
    const message = await change(account, form);
    refresh();
    return { message };
  } catch (error) {
    return {
      error:
        error instanceof DeskError
          ? error.message
          : "Could not save. Refresh to check the current record.",
    };
  }
}
