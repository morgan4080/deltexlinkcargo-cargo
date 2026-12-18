import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
const path = new URL("../.env", import.meta.url);
const secret = () => randomBytes(32).toString("hex");
if (!existsSync(path)) {
  const keys = [
    "DATABASE_PASSWORD",
    "API_TOKEN_SALT",
    "ADMIN_JWT_SECRET",
    "TRANSFER_TOKEN_SALT",
    "JWT_SECRET",
    "ENCRYPTION_KEY",
  ];
  writeFileSync(
    path,
    [
      "HOST=127.0.0.1",
      "PORT=1337",
      "DATABASE_HOST=127.0.0.1",
      "DATABASE_PORT=5432",
      "DATABASE_NAME=deltex_cms",
      "DATABASE_USERNAME=deltex_cms",
      "APP_KEYS=" + Array.from({ length: 4 }, secret).join(","),
      ...keys.map((k) => k + "=" + secret()),
    ].join("\n") + "\n",
    { flag: "wx", mode: 0o600 },
  );
}
const config = parseEnv(readFileSync(path, "utf8"));
if (!/^[a-f0-9]{64}$/.test(config.DATABASE_PASSWORD))
  throw Error("Use setup only with its generated local config");
const sql = `SELECT 'CREATE ROLE deltex_cms LOGIN PASSWORD ''${config.DATABASE_PASSWORD}''' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='deltex_cms') \\gexec
SELECT 'CREATE DATABASE deltex_cms OWNER deltex_cms' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname='deltex_cms') \\gexec
`;
const result = spawnSync(
  process.env.PSQL || "psql",
  [
    "-X",
    "-v",
    "ON_ERROR_STOP=1",
    "-h",
    "127.0.0.1",
    "-p",
    "5432",
    "-U",
    "postgres",
    "-d",
    "postgres",
  ],
  { input: sql, stdio: ["pipe", "inherit", "inherit"] },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
