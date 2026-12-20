"use server";
import { SettlementError } from "@/lib/pricing-store";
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
        error instanceof DeskError || error instanceof SettlementError
          ? error.message
          : "Could not save. Refresh to check the current record.",
    };
  }
}

import { auditRows } from "@/lib/operations";
import { z } from "zod";
import type { AuditEntry } from "@/lib/permissions";
export async function searchAudit(filters: unknown): Promise<AuditEntry[]> {
  const account = await workspace();
  if (!account) throw Error("Sign in required");
  const date = z.union([z.literal(""), z.iso.date()]);
  const query = z
    .object({
      query: z.string().trim().max(140),
      role: z.string().max(32),
      from: date,
      to: date,
      page: z.number().int().min(0).max(100000),
    })
    .parse(filters);
  return auditRows(account, query);
}
