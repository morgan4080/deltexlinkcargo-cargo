import pg from "pg";
import { parseEnv } from "node:util";
import { readFileSync, appendFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
const env = parseEnv(readFileSync("cms/.env", "utf8"));
if (!["localhost", "127.0.0.1"].includes(env.DATABASE_HOST))
  throw Error("Local setup only");
const client = new pg.Client({
  host: env.DATABASE_HOST,
  port: Number(env.DATABASE_PORT),
  user: process.env.PGUSER || env.DATABASE_USERNAME,
  password: process.env.PGPASSWORD || env.DATABASE_PASSWORD,
  database: env.DATABASE_NAME,
});
const local = existsSync(".env.local")
  ? parseEnv(readFileSync(".env.local", "utf8"))
  : {};
const password = randomBytes(32).toString("hex");
await client.connect();
try {
  await client.query("BEGIN");
  if (!local.FREIGHT_DATABASE_URL) {
    await client.query(
      "CREATE ROLE deltex_freight_app LOGIN PASSWORD '" + password + "'",
    );
  }
  await client.query(readFileSync("deploy/freight.sql", "utf8"));
  await client.query("COMMIT");
  if (!local.FREIGHT_DATABASE_URL)
    appendFileSync(
      ".env.local",
      "\nFREIGHT_DATABASE_URL=postgres://deltex_freight_app:" +
        password +
        "@" +
        env.DATABASE_HOST +
        ":" +
        env.DATABASE_PORT +
        "/" +
        env.DATABASE_NAME +
        "\n",
      { mode: 0o600 },
    );
} finally {
  await client.end();
}
