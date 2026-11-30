import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const sources = process.argv[2] || process.env.SAFDOULAS_SOURCES_DIR;
if (!sources) throw new Error("Informe a pasta dos treze documentos: node scripts/safdoulas-validate.mjs /pasta/dos/documentos");
const env = { ...process.env, SAFDOULAS_SOURCES_DIR: sources };
const result = spawnSync(process.execPath, ["scripts/with-dev-database.mjs", "--isolated", "npx", "tsx", "--tsconfig", "apps/api/tsconfig.json", "--test", "--test-concurrency=1",
  "apps/api/src/plugins/records/records.integration.spec.ts", "apps/api/src/safdoulas/journey.integration.spec.ts"], { cwd: root, env, stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
