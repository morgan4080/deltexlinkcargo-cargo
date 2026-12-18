export const roles = [
  "administrator",
  "operations",
  "pricing",
  "warehouse",
  "support",
  "auditor",
  "pending",
] as const;
export type Role = (typeof roles)[number];
export type Capability =
  | "read"
  | "offer"
  | "cancel"
  | "advance"
  | "warehouse"
  | "rate"
  | "audit"
  | "assign";
export const rights: Record<Role, readonly Capability[]> = {
  administrator: [
    "read",
    "offer",
    "cancel",
    "advance",
    "warehouse",
    "rate",
    "audit",
    "assign",
  ],
  operations: [
    "read",
    "offer",
    "cancel",
    "advance",
    "warehouse",
    "rate",
    "audit",
  ],
  pricing: ["read", "offer", "rate"],
  warehouse: ["read", "advance", "warehouse"],
  support: ["read"],
  auditor: ["read", "audit"],
  pending: [],
};
export const descriptions: Record<Role, string> = {
  administrator: "Manage team access and all freight operations.",
  operations:
    "Manage quotes, tracking, warehouses and rates. Read audit history.",
  pricing: "Review requests, issue quotes and maintain rates.",
  warehouse: "Manage warehouses and update confirmed shipments.",
  support: "Read requests and tracking without making changes.",
  auditor: "Read freight records and audit history.",
  pending: "No access to operational records.",
};
export function can(role: Role | null, capability: Capability) {
  return !!role && rights[role].includes(capability);
}
export type Member = { account: string; username: string; role: Role };
export type AuditEntry = {
  id: string;
  at: string;
  actor: string;
  role: string;
  action: string;
  entity: string;
  details: Record<string, unknown>;
};
