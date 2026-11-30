import dotenv from "dotenv";
import { execFileSync, spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import pg from "pg";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
dotenv.config({ path: resolve(root, "apps/api/.env"), quiet: true });
if (!process.env.DATABASE_URL)
  throw new Error("Configure o banco DEV em apps/api/.env.");
const target = new URL(process.env.DATABASE_URL);
process.env.ORBIT_ENV = "development";
const argumentsList = process.argv.slice(2);
const isolated = argumentsList[0] === "--isolated";
if (isolated) argumentsList.shift();
const [command, ...args] = argumentsList;
if (!command) throw new Error("Informe o comando de validação.");
const databaseName = "orbit_restore_tests_" + randomUUID().replaceAll("-", "");
let admin;
let created = false;
try {
  if (isolated) {
    if (!process.env.ORBIT_TEST_DB_ADMIN_URL)
      throw new Error("Configure ORBIT_TEST_DB_ADMIN_URL com uma conexão administrativa do PostgreSQL local.");
    const adminTarget = new URL(process.env.ORBIT_TEST_DB_ADMIN_URL);
    if (adminTarget.hostname !== target.hostname || adminTarget.port !== target.port)
      throw new Error("A conexão administrativa precisa usar o mesmo host e porta de DATABASE_URL.");
    admin = new pg.Pool({ connectionString: adminTarget.toString() });
    const owner =
      '"' + decodeURIComponent(target.username).replaceAll('"', '""') + '"';
    await admin.query(`CREATE DATABASE "${databaseName}" OWNER ${owner}`);
    created = true;
    target.pathname = "/" + databaseName;
    process.env.DATABASE_URL = target.toString();
    process.env.ORBIT_TEST_ISOLATED_DATABASE = databaseName;
    process.env.ORBIT_TEST_DB_ADMIN_URL = adminTarget.toString();
    execFileSync(
      "npx",
      [
        "tsx",
        "--tsconfig",
        "apps/api/tsconfig.json",
        "scripts/prepare-test-database.ts",
      ],
      { cwd: root, env: process.env, stdio: "inherit" },
    );
  }
  const result = spawnSync(command, args, {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  if (created) {
    await admin.query(
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1",
      [databaseName],
    );
    await admin.query(`DROP DATABASE "${databaseName}"`);
  }
  if (admin) await admin.end();
}
