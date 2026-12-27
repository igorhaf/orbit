#!/usr/bin/env node
import { loadWorkspaceConfig } from './workspace-config.mjs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [command = 'help', ...args] = process.argv.slice(2);
const modules = {
  evolution: () => import('./evolution.mjs'),
  ucs: () => import('./ucs.mjs'),
  topology: () => import('./topology.mjs'), 'reverse-inventory': () => import('./reverse-inventory.mjs'),
  'repository-mount': () => import('./repository-mount.mjs'),
  'repository-extraction': () => import('./repository-extraction.mjs'),
  catalog: () => import('./catalog.mjs'), impact: () => import('./catalog.mjs'),
  generate: () => import('./generate.mjs'), migrate: () => import('./generate.mjs'),
  reconcile: () => import('./reconcile.mjs'), core: () => import('./core-environment.mjs'),
  knowledge: () => import('./knowledge.mjs'), metrics: () => import('./knowledge.mjs'), delivery: () => import('./knowledge.mjs'),
  'planning-map': () => import('./planning-map.mjs'), preflight: () => import('./preflight.mjs'), shared: () => import('./shared.mjs'), plan: () => import('./plan.mjs'),
  check: () => import('./verify.mjs'), verify: () => import('./verify.mjs'), observability: () => import('./observability.mjs'),
  embeddings: () => import('./local-embeddings.mjs'), 'architecture-run': () => import('./architecture-run.mjs'),
  pce: () => import('./consistency.mjs'), dsr: () => import('./desired-state.mjs'), evals: () => import('./evals.mjs'),
  integration: () => import('./integration-gate.mjs'), workflow: () => import('./workflow.mjs'), regression: () => import('./regression.mjs'),
};

if (command === 'help' || command === '--help') {
  console.log(`Orbit development tools (Node.js; no external AI service required)

  preflight [--runtime id] [--format json|text] [--summary|--state]  Read-only architecture readiness or source-known project state
  preflight --state --observe --actor-bootstrap|--actor-email email  Attach time-bounded OAM source availability; --record persists bounded PSR metrics
  preflight --state --plugin-config           Read persisted plugin overrides without certifying effective registry
  preflight --state --live-plugins            Read authenticated in-memory plugin and installation catalogs using configured test ROOT credentials
  reverse-inventory [--previous file] [--previous-sha256 hash] [--directory ../orbit-g02-<id>] [--observations file --sha256 hash] [--checked-at UTC] [--fixture-orphan]  Build deterministic environment inventory and dry-run delta
  topology [--baseline ref] [--directory ../orbit-g02-<id> [--apply]]  Plan, verify or prepare local repositories
  repository-mount --directory ../orbit-repository-split-stage-<id> [--apply|--verify]  Mount independent DEV and HOM worktrees
  repository-extraction [--baseline ref] [--directory ../orbit-repository-split-stage-<id> [--reuse <verified-stage> --apply|--verify]]  Split product histories into isolated local candidates
  planning-map [--write]                Audit or reconcile explicit Workspace–Forge planning mappings
  preflight --state --live-health             Check local HTTP, plugin lifecycle, catalog identity, migration ledger and database isolation
  dsr inspect [--files path,... [--base ref]] [--spec relative.json] [--runtime id] [--observe --actor-bootstrap|--actor-email email] [--live-plugins|--live-health]  Compare desired contracts with PSR
  dsr reconcile --spec relative.json [--runtime id] [--write] [--dispatch --actor-bootstrap]  Apply approved projections or dispatch bound Cards
  evolution inspect [--directory ../orbit-g02-candidate] | inventory | demo | grg  Inspect DEV or rehearse recovery in isolation
  ucs registry|profiles|demo|cards-demo  Inspect schemas or rehearse UCS and Cards JSON in disposable DEV
  catalog [--runtime id]                 Discover real plugin definitions and contracts
  catalog --functional [--runtime id] [--routes delta.json] [--write|--verify]  Observe signed functional manifests and generate product-scoped knowledge
  catalog --dependencies [--runtime id] [--path file] [--details] [--architecture] [--cycles] [--verify-cycles] [--verify-boundaries] [--role-plan relative.json | --proposed-layer layer] [--actor-bootstrap|--actor-email email]  Inventory code, layers and declared dependencies
  core verify [--run] [--actor-bootstrap|--actor-email email]  Validate Forge plugins against the latest isolated Core
  core refresh-scaffold [--write]         Refresh the existing scaffold candidate's source hashes and versions
  regression [--run] [--only tooling|core|products|web|supplemental] [--runtime id]
                                          Regressão versionada com PostgreSQL descartável e recibos locais
  impact [--files path,...] [--base ref] Compare Git structure, bounded semantic effects, affected symbols and tests
  pce inspect --files path,... [--base ref] Inspect reviewed knowledge affected by structural changes
  shared audit                           Find identical sources and preserved differences
  shared check [--runtime id]            Verify versioned source projections
  shared sync [--write] [--runtime id]   Plan or update source projections and locks
  shared bump <id> patch|minor|major     Plan a package version increment
         [--write]                       Apply the increment before syncing
  generate product <slug> [--name text] [--base core] [--write]  Create an isolated product from the approved Core scaffold
  generate plugin <id> [--model file] [--write] Generate a plugin or declarative record model
  reconcile product --runtime id [--base id]  Audit product/base drift (read-only by default)
  reconcile product --runtime id --base id --write-safe --paths p1,p2
                                           Apply unchanged files only when Workspace agrees with Forge
  reconcile product --runtime id --base id --record-intentional --paths p1,p2 --reason text
                                           Record reviewed product-specific differences without changing app files
  migrate imports ... | rollback ...    Plan/apply/revert import adaptations
  knowledge index|query|context ...     Retrieve local development context with citations; index/query accept --actor-bootstrap|--actor-email email for telemetry
  knowledge audit|snapshot ...          Check source drift and export versioned source evidence
  knowledge bank                        Inspect the local SQL knowledge index and scope counts
  knowledge reconcile --milestone id --key id --baseline snapshot.json --source path [--category engineering] [--write]
                                          Reconcile reviewed delivery statements against current source evidence
  knowledge records [--runtime id|--all] [--history]  Inspect current, stale and historical reviewed records
  knowledge review-plan [--runtime id|--all] [--limit n]  Group stale source evidence without returning record content
  knowledge query --history --record scope/key --revision n|--digest sha256 --query text
                                          Search one explicitly selected reviewed historical version
  observability verify --actor-email <email>|--actor-bootstrap [--hours 24]  Verify live signed OAM sources and window metrics
  embeddings provision|serve|verify      Prepare and validate the optional local embedding provider
  architecture-run inspect --run-id uuid --actor-bootstrap [--assisted]
  architecture-run link --run-id uuid --actor-bootstrap --event-id uuid ...
                                          Inspect a successful Workspace run or associate existing observed events
  evals compare --suite <file.json> --observations <file.json>  Evaluate recorded AI cases and comparable model results
  plan --spec <file.json>               Assess independent tasks, time and token estimates
  plan --coverage <matrix.json> --classification <classification.json> [--scope main|sub] Group reviewed deterministic requirements
  check [--milestone] [--run] [--actor-bootstrap|--actor-email email]  Plan checks or run selected checks sequentially
  delivery init|check|evidence|report    Record a milestone and actual verification evidence
  integration value --milestone id --files path,...  Preview Core and Forge value evidence and destination conflicts
  integration inspect --milestone id --files path,... [--promotion --spec relative.json] [--write]
                                          Decide whether current reviewed evidence authorizes the candidate
  integration authorize-index [--milestone id] [--promotion --spec relative.json]
                                          Validate the actual staged tree for a Git integration
  workflow prepare|action|reconcile|finish|status|pause|abort
                                          Run the scoped engineering workflow
  metrics start|stop|report             Measure actual development phases
  metrics efficiency --spec <file.json> Compare equivalent operation counts, elapsed time and token observations

See docs/acceleration/README.md. Generators and migrations preview changes by default.
`);
} else {
  try {
    if (!Object.hasOwn(modules, command)) throw new Error(`Unknown command: ${command}. Use help.`);
    const config = loadWorkspaceConfig(root);
    const { execute, formatText } = await modules[command]();
    // This entry point runs one command in its own Node process.
    const observeResources = ['impact', 'preflight', 'knowledge', 'core', 'verify', 'check'].includes(command)
      && (args.includes('--actor-bootstrap') || args.includes('--actor-email'));
    const resourceStart = observeResources ? process.resourceUsage() : null;
    const readOperationResources = resourceStart
      ? () => ({ start: resourceStart, end: process.resourceUsage(), platform: process.platform })
      : undefined;
    const result = await execute(command, args, { root, config, readOperationResources });
    console.log(command === 'preflight' && !args.includes('--summary') && !args.includes('--state') && args[args.indexOf('--format') + 1] === 'text' && formatText ? formatText(result) : JSON.stringify(result, null, 2));
    if (result?.ok === false || (result?.check && result.check.status !== 'passed')) process.exitCode = 1;
  } catch (error) {
    console.error(JSON.stringify({ ok: false, error: error.message }));
    process.exitCode = 1;
  }
}
