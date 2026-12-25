import { impactReviewReasons } from './impact-evidence.mjs';
import { validationActorArguments, validationObservation, observeArchitecture } from './architecture-observation.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { execute as catalogCommand } from './catalog.mjs';
import { execute as sharedCommand, safePath } from './shared.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
import {getVerificationSnapshot,verificationKey,verificationCommand,verificationScopes,milestoneChecks,run} from './verification-runtime.mjs';
export {getVerificationSnapshot,verificationKey,verificationCommand,verificationScopes,verificationFileInScope,milestoneChecks,run} from './verification-runtime.mjs';

export async function execute(command, args, context) {
  const parsed = validationActorArguments(args);
  const started = Date.now();
  const result = await executeVerification(command, args, context);
  if (!parsed.args.includes('--run')) return result;
  const index = parsed.args.indexOf('--runtime');
  const runtimeId = index < 0 ? null : parsed.args[index + 1];
  const observation = validationObservation(result, { runtimeId });
  // The internal tool receipt consumes the same counts as signed CLI telemetry.
  const verification = { ...result, validation: observation.counters };
  if (!parsed.actor) return verification;
  const telemetry = await observeArchitecture(context, observation, parsed.actor, Date.now() - started);
  return { ...verification, telemetry };
}

async function executeVerification(command, args, context) {
  const { root, config } = context;
  const index = args.indexOf('--runtime');
  const selected = index < 0 ? null : args[index + 1];
  if (index >= 0 && !config.runtimes.some(item => item.id === selected)) throw new Error(`Unknown runtime: ${selected}`);
  const shared = await sharedCommand('shared', ['check', ...(selected ? ['--runtime', selected] : [])], context);
  const catalog = await catalogCommand('catalog', selected ? ['--runtime', selected] : [], context);
  const impact = await catalogCommand('impact', args, context);
  const { impactDigest } = impact;
  let checks = [...impact.checks];
  const milestone = args.includes('--milestone');
  if (milestone) {
    const runtimes = config.runtimes.filter(item => !selected || item.id === selected);
    checks = milestoneChecks(checks, runtimes, { focused: args.includes('--files') });
  }
  checks = [...new Map(checks.filter(check => !selected || !config.runtimes.some(item => check.id.startsWith(`${item.id}:`)) || check.id.startsWith(`${selected}:`)).map(check => [check.id, check])).values()];
  const result = { ok: shared.ok && catalog.ok, verificationStatus: 'planned', mode: milestone ? 'milestone' : 'impact', shared, catalog: { ok: catalog.ok, diagnostics: catalog.diagnostics, runtimes: catalog.runtimes.map(item => ({ id: item.id, pluginCount: item.plugins.length })) }, changedFiles: impact.files, impactDigest, projectedFiles: impact.projectedFiles, impactReviewReasons: impactReviewReasons(impact), conservative: impact.conservative, structural: impact.structural?.summary ?? null, semanticReview:impact.structural?.semanticReview??null, knowledgeImpact:impact.knowledgeImpact, testSelection: impact.testSelection, checks: checks.map(check => ({ ...check, status: 'planned' })), functionalReview: 'pending', note: 'Commands run sequentially with --run. No application lifecycle, database mutation or browser startup is part of these checks.' };
  if (impact.structural?.boundary?.status === 'blocked')
    return {...result, ok:false, verificationStatus:'blocked', boundary:impact.structural.boundary};
  if (!args.includes('--run') || !result.ok) return result;
  const cacheDirectory = resolve(root, '.orbit/cache/checks');
  mkdirSync(cacheDirectory, { recursive: true });
  for (const check of result.checks) {
    const scopes = verificationScopes(config, check);
    const before = getVerificationSnapshot(root, scopes);
    const actual = verificationCommand(check, root, config);
    const environment = check.env || {};
    const key = verificationKey(check, actual, before, impactDigest);
    const cachePath = resolve(cacheDirectory, `${key}.cache.json`);
    if (!milestone && !args.includes('--no-cache') && existsSync(cachePath)) {
      try {
        const cached = JSON.parse(readFileSync(cachePath, 'utf8'));
        if (cached.key === key && typeof cached.evidence === 'string' && cached.evidenceHash) {
          const evidencePath = safePath(root, cached.evidence);
          const raw = readFileSync(evidencePath, 'utf8'), evidence = JSON.parse(raw);
          if (hash(raw) === cached.evidenceHash && evidence.exitCode === 0 && evidence.sourcesStable === true && !evidence.timedOut && evidence.key === key && evidence.impactDigest === impactDigest) {
            check.status = 'cached'; check.evidence = cached.evidence; check.executedAt = evidence.executedAt; check.key = key; check.evidenceHash = cached.evidenceHash; continue;
          }
        }
      } catch { /* An invalid cache pointer causes a fresh execution. */ }
    }
    process.stderr.write(`Orbit check: ${check.id}\n`);
    const execution = await run(actual, check.cwd === '.' ? root : safePath(root, check.cwd), check.timeout ?? 300_000, environment);
    const after = getVerificationSnapshot(root, scopes);
    const stable = before === after;
    const executionId = randomUUID();
    const evidence = { ...execution, impactDigest, id: check.id, key, executionId, command: actual, cwd: check.cwd, environment, sourceHash: before, sourcesStable: stable, executedAt: new Date().toISOString() };
    const evidencePath = resolve(cacheDirectory, `${key}-${executionId}.json`);
    const temporary = `${evidencePath}.${randomUUID()}.tmp`;
    const raw = `${JSON.stringify(evidence, null, 2)}\n`;
    writeFileSync(temporary, raw); renameSync(temporary, evidencePath);
    check.status = execution.exitCode === 0 && !execution.timedOut && stable ? 'passed' : 'failed';
    check.elapsedMs = execution.elapsedMs;
    check.evidence = relative(root, evidencePath);
    check.key = key;
    check.evidenceHash = hash(raw);
    check.executedAt = evidence.executedAt;
    if (check.status === 'passed') {
      const cache = `${JSON.stringify({ key, evidence: check.evidence, evidenceHash: check.evidenceHash })}\n`;
      const cacheTemporary = `${cachePath}.${randomUUID()}.tmp`;
      writeFileSync(cacheTemporary, cache); renameSync(cacheTemporary, cachePath);
    } else rmSync(cachePath, { force: true });
    if (check.status === 'failed') {
      result.ok = false;
      check.error = !stable ? 'Sources changed during verification; run again after integration.' : execution.error || execution.output.slice(-8_000);
      break;
    }
  }
  result.verificationStatus = result.ok ? 'passed' : 'failed';
  return result;
}
