import "server-only";
import { db } from "./operations";
import type { Method } from "./commerce";

// Fixed keys preserve administrator edits and deactivations on every restart.
export async function seedUkTransfers() {
  const shared = {
    kind: "Bank",
    currency: "GBP",
    provider: "Revolut Ltd",
    instructions:
      "DELTEX LINK CARGO LIMITED\n30 Southcolonnade, E14 5HX, London, United Kingdom",
  } as const;
  const domestic: Method = {
    ...shared,
    name: "Within the UK",
    account: "72790611 · Sort code 23-01-20",
  };
  const international: Method = {
    ...shared,
    name: "Outside the UK",
    account: "IBAN GB89 REVO 2301 2072 7906 11 · BIC REVOGB21",
  };
  await db().query(
    `INSERT INTO freight.payment_methods(id,data,active) VALUES
    ('36a78e7b-2a28-4c91-ae96-66133a46bf74',$1,true),
    ('83c37329-2714-46a6-b1cc-0b409c71980e',$2,true)
    ON CONFLICT (id) DO NOTHING`,
    [domestic, international],
  );
}
