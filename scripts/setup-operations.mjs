import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import pg from "pg";
const env = parseEnv(readFileSync("cms/.env", "utf8"));
if (
  env.DATABASE_HOST !== "127.0.0.1" ||
  env.DATABASE_NAME !== "deltex_cms" ||
  env.DATABASE_USERNAME !== "deltex_cms"
)
  throw Error("Local Deltex only");
const client = new pg.Client({
  host: env.DATABASE_HOST,
  port: Number(env.DATABASE_PORT),
  database: env.DATABASE_NAME,
});
await client.connect();
try {
  await client.query("BEGIN");
  await client.query(
    readFileSync("deploy/operations.sql", "utf8").replaceAll(
      ':"cms_user"',
      '"deltex_cms"',
    ),
  );
  const bootstrap = process.argv[2];
  if (bootstrap) {
    const added = await client.query(
      "INSERT INTO freight.staff_access(account,role) SELECT account,'administrator' FROM freight.identities WHERE kind='staff' AND username=$1 AND NOT EXISTS(SELECT FROM freight.staff_access WHERE role='administrator') ON CONFLICT DO NOTHING",
      [bootstrap],
    );
    console.log("Initial administrator assignments", added.rowCount);
  }
  await client.query("COMMIT");
} finally {
  await client.end();
}
