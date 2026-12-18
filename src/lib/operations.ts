import "server-only";
import { Pool, type PoolClient } from "pg";
import { roles, type Role, can } from "./permissions";
import type { workspace } from "./access";
export type Account = NonNullable<Awaited<ReturnType<typeof workspace>>>;
const scope = globalThis as typeof globalThis & { freightPool?: Pool };
export function db() {
  const connectionString = process.env.FREIGHT_DATABASE_URL;
  if (!connectionString) throw Error("Missing freight database");
  return (scope.freightPool ??= new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 4000,
    statement_timeout: 7000,
  }));
}
export async function roleFor(
  account: Account,
  sql: Pool | PoolClient = db(),
): Promise<Role | null> {
  if (account.role !== "staff") return null;
  const role = (
    await sql.query(
      "SELECT a.role FROM freight.staff_access a JOIN freight.identities i USING(account) WHERE a.account=$1 AND i.kind='staff' FOR SHARE OF a",
      [account.accountId],
    )
  ).rows[0]?.role;
  return roles.includes(role) ? role : "pending";
}
export async function operation<T>(
  account: Account | null,
  work: (sql: PoolClient, role: Role | null) => Promise<T>,
) {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const role = account ? await roleFor(account, client) : null;
    await client.query(
      "SELECT set_config('deltex.actor',$1,true),set_config('deltex.role',$2,true)",
      [account?.username ?? "Guest", role ?? (account ? "customer" : "guest")],
    );
    const result = await work(client, role);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
export async function sessionAudit(
  account: Account,
  action: "Sign in" | "Sign out",
) {
  const role = await roleFor(account);
  await db().query(
    "INSERT INTO freight.audit(actor,role,action,entity) VALUES ($1,$2,$3,$4)",
    [account.username, role ?? "customer", action, account.accountId],
  );
}
export async function auditRows(
  account: Account,
  filters: {
    query: string;
    role: string;
    from: string;
    to: string;
    page: number;
  },
) {
  if (!can(await roleFor(account), "audit")) throw Error("Permission denied");
  const rows = await db().query(
    `SELECT id,happened AS at,actor,role,action,entity,details FROM freight.audit
 WHERE ($1='' OR strpos(lower(concat_ws(' ',actor,role,action,entity,id::text)),lower($1))>0)
 AND ($2='' OR role=$2)
 AND (happened >= COALESCE(nullif($3,'')::date AT TIME ZONE 'UTC','-infinity'))
 AND (happened < COALESCE((nullif($4,'')::date+1) AT TIME ZONE 'UTC','infinity'))
 ORDER BY happened DESC,id DESC LIMIT 26 OFFSET $5`,
    [filters.query, filters.role, filters.from, filters.to, filters.page * 25],
  );
  return rows.rows.map((row) => ({ ...row, at: row.at.toISOString() }));
}
