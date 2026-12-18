"use server";
import { revalidatePath } from "next/cache";
import { workspace } from "@/lib/access";
import { updateProfile, type SaveResult } from "@/lib/profile";
export async function saveAccount(input: unknown): Promise<SaveResult> {
  try {
    const user = await workspace();
    if (!user)
      return { error: "Your session ended. Sign in again to save changes." };
    const result = await updateProfile(user, input);
    if (result.profile) {
      revalidatePath("/account");
      revalidatePath(user.role === "staff" ? "/staff" : "/portal");
    }
    return result;
  } catch {
    return { error: "We couldn’t save these changes. Please try again." };
  }
}
