import {assessValue,valueInventory,destination} from './architecture/value-gate.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { impactDigest, impactReviewReasons } from './impact-evidence.mjs';
import { inspectImpactGraph } from './catalog.mjs';
import { execute as delivery } from './knowledge.mjs';
import { preflight, projectState, withObservabilityReceipt } from './preflight.mjs';
import { reconcileDesiredState } from './desired-state.mjs';
import { observeConsistency, knowledgeImpactReceipt, observeKnowledgeImpact } from './consistency.mjs';
import { withLivePluginCatalog } from './plugin-state.mjs';
import { execute as observe } from './observability.mjs';
import { safePath } from './shared.mjs';
import { milestoneChecks, verificationKey, verificationCommand, verificationScopes, verificationFileInScope } from './verify.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const excluded = /(?:^|\/)(?:\.git|node_modules|\.next[^/]*|dist|backups?|data|sessions?|\.env(?:\.[^/]*)?|\.orbit\/(?:local|cache|sessions)|credentials?|secrets?)(?:\/|$)|\.(?:pem|key|p12|pfx|enc)$/i;
const gitEnv = () => ({ ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))), GIT_OPTIONAL_LOCKS: '0' });
const git = (root, args) => execFileSync('git', args, {
  cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  env: gitEnv(),
});
const lines = value => value.split('\0').filter(Boolean);
const changedFiles = root => [...new Set([
  ...lines(git(root, ['diff', '--name-only', '--no-renames', '-z'])),
  ...lines(git(root, ['diff', '--cached', '--name-only', '--no-renames', '-z'])),
  ...lines(git(root, ['ls-files', '--others', '--exclude-standard', '-z'])),
])].sort();
export const stagedFiles = root => lines(git(root, ['diff', '--cached', '--name-only', '--no-renames', '-z'])).sort();

function candidateSnapshot(root, files) {
  const head = git(root, ['rev-parse', 'HEAD']).trim();
  const changed = changedFiles(root);
  const candidate = files.map(path => {
    if (excluded.test(path) || path.includes('\0') || !changed.includes(path)) throw new Error(`Not an eligible changed source: ${path}`);
    const absolute = safePath(root, path);
    let stat;
    try { stat = lstatSync(absolute); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return { path, state: 'deleted', sha256: null, mode: null };
    }
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`Candidate must be a regular file: ${path}`);
    return { path, state: 'present', sha256: digest(readFileSync(absolute)), mode: stat.mode & 0o777 };
  });
  const index = git(root, ['--literal-pathspecs', 'ls-files', '--stage', '-z', '--', ...files]);
  return { head, files: candidate, changedCount: changed.length, completeTree: isDeepStrictEqual(files, changed),
    indexDigest: digest(index), fingerprint: digest(JSON.stringify({ head, candidate, index })) };
}

/** Git attributes and clean filters may make the actual index differ from the tested bytes. */
export function inspectStagedTree(root, candidate, scopes) {
  const blockers = [];
  const files = candidate.files.map(file => file.path), fileSet = new Set(files);
  if (!isDeepStrictEqual(stagedFiles(root), files)) blockers.push({ code: 'staged-candidate-mismatch' });
  const outside = changedFiles(root).filter(path => !fileSet.has(path) && verificationFileInScope(path, scopes));
  for (const path of outside) blockers.push({ code: 'uncommitted-verification-source', path });
  const entries = lines(git(root, ['--literal-pathspecs', 'ls-files', '--stage', '-z', '--', ...files]));
  const byPath = new Map();
  for (const entry of entries) {
    const match = /^(\d+) ([a-f0-9]+) (\d)\t([\s\S]+)$/.exec(entry);
    if (!match || match[3] !== '0' || byPath.has(match[4])) { blockers.push({ code: 'unmerged-index' }); continue; }
    byPath.set(match[4], { mode: match[1], object: match[2] });
  }
  const objects = [...new Set([...byPath.values()].filter(entry => ['100644','100755'].includes(entry.mode)).map(entry => entry.object))];
  const hashes = new Map();
  if (objects.length) {
    const response = execFileSync('git', ['cat-file', '--batch'], {
      cwd: root, input: objects.join('\n') + '\n', maxBuffer: 64 * 1024 * 1024, env: gitEnv(),
    });
    let offset = 0;
    for (const object of objects) {
      const newline = response.indexOf(10, offset);
      const header = newline < 0 ? null : /^([a-f0-9]+) blob (\d+)$/.exec(response.toString('ascii', offset, newline));
      if (!header || header[1] !== object) throw new Error('Could not read the exact staged blob.');
      const end = newline + 1 + Number(header[2]);
      if (end >= response.length || response[end] !== 10) throw new Error('Incomplete staged blob.');
      hashes.set(object, digest(response.subarray(newline + 1, end)));
      offset = end + 1;
    }
    if (offset !== response.length) throw new Error('Unexpected staged blob data.');
  }
  for (const file of candidate.files) {
    const entry = byPath.get(file.path);
    if (file.state === 'deleted') {
      if (entry) blockers.push({ code: 'staged-content-mismatch', path: file.path });
      continue;
    }
    const expectedMode = file.mode & 0o111 ? '100755' : '100644';
    if (!entry || entry.mode !== expectedMode || hashes.get(entry.object) !== file.sha256) blockers.push({ code: 'staged-content-mismatch', path: file.path });
  }
  return { blockers, tree: blockers.length ? null : git(root, ['write-tree']).trim() };
}

function writeReceipt(root, receipt) {
  const path = `.orbit/local/integration-gates/${receipt.id}.json`;
  const target = safePath(root, path);
  mkdirSync(resolve(target, '..'), { recursive: true });
  writeFileSync(target, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  return { ...receipt, record: path };
}

/** A prior receipt selects a milestone only. Its decision is never reused as authorization. */
function selectMilestone(root, candidate, options) {
  const directory = safePath(root, '.orbit/local/integration-gates');
  let names;
  try { names = readdirSync(directory); } catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  let selected = null;
  for (const name of names) {
    if (!/^[a-f0-9-]{36}\.json$/.test(name)) continue;
    const path = safePath(root, `.orbit/local/integration-gates/${name}`);
    const info = lstatSync(path);
    if (!info.isFile() || info.isSymbolicLink() || info.size > 2 * 1024 * 1024) continue;
    try {
      const receipt = JSON.parse(readFileSync(path, 'utf8'));
      if (receipt.operation !== 'integration-gate' || !/^[a-z0-9][a-z0-9-]{0,100}$/.test(receipt.milestone || '') ||
          receipt.candidate?.head !== candidate.head ||
          !isDeepStrictEqual(receipt.candidate.files, candidate.files) ||
          options.milestone && receipt.milestone !== options.milestone ||
          options.requirePromotion && receipt.scope !== 'promotion' ||
          !Number.isFinite(Date.parse(receipt.observedAt))) continue;
      if (!selected || receipt.observedAt > selected.observedAt) selected = receipt;
    } catch { /* An invalid local record cannot select a review. */ }
  }
  return selected ? { milestone: selected.milestone, promotion: selected.scope === 'promotion',
    spec: selected.desiredState?.specPath } : null;
}

export async function authorizeIndex(options, context) {
  const { root } = context;
  const files = stagedFiles(root);
  const candidate = files.length ? candidateSnapshot(root, files) : null;
  const prior = candidate ? selectMilestone(root, candidate, options) : null;
  const selected = options.spec ? options : prior || (!options.requirePromotion && options.milestone ? options : null);
  if (!candidate || !selected || selected.promotion && !selected.spec) {
    return writeReceipt(root, {
      schemaVersion: 1, operation: 'integration-gate', id: randomUUID(), observedAt: new Date().toISOString(),
      ok: false, decision: 'blocked', promotionReady: false, scope: 'candidate', milestone: selected?.milestone ?? null,
      candidate, index: true, stagedTree: null,
      blockers: [{ code: !candidate ? 'no-staged-candidate' : !selected ? 'review-milestone-unavailable' : 'promotion-spec-unavailable' }],
    });
  }
  return inspectIntegration({ ...selected, files, index: true, write: true }, context);
}

/** The delivery report has already revalidated every imported verification receipt. */
export function evaluateVerification(report, required, context, expectedImpact) {
  const blockers = [];
  if (report.status !== 'completed' || !report.functionalReviewCurrent || report.manifest.mode !== 'implementation')
    blockers.push({ code: 'review-required', status: report.status });
  const active = report.manifest.checks.filter(check => !check.superseded);
  const checks = required.map(check => {
    const command = verificationCommand(check, context.root, context.config);
    const scopes = verificationScopes(context.config, check);
    const executed = active.find(item => item.name === check.id && item.provenance?.kind === 'orbit-verify'
      && item.provenance.impactDigest === expectedImpact
      && item.provenance.verificationId === check.id && item.status === 'passed'
      && item.evidenceVerified && item.sourcesCurrent && item.cwd === check.cwd
      && isDeepStrictEqual(item.command, command) && isDeepStrictEqual(item.provenance.scopes, scopes)
      && item.provenance.verificationKey === verificationKey(check, command, item.provenance.sourceHash, expectedImpact));
    if (!executed) blockers.push({ code: 'required-verification-missing', check: check.id });
    return { id: check.id, impactDigest: executed?.provenance.impactDigest ?? null, status: executed ? 'passed' : 'missing', evidenceHash: executed?.evidenceHash ?? null,
      sourceHash: executed?.provenance.sourceHash ?? null };
  });
  if (!required.length) blockers.push({ code: 'no-impact-checks' });
  return { blockers, checks };
}

function parse(args) {
  if (!['inspect', 'authorize-index','value'].includes(args[0])) throw new Error('Use integration value, inspect or authorize-index.');
  const index = args[0] === 'authorize-index';
  const options = {};
  for (let i = 1; i < args.length; i++) {
    const flag = args[i];
    if (['--promotion', '--write', '--require-promotion'].includes(flag)) { options[flag === '--require-promotion' ? 'requirePromotion' : flag.slice(2)] = true; continue; }
    if (!['--milestone', '--files', '--spec'].includes(flag)) throw new Error(`Unknown integration argument: ${flag}`);
    const value = args[++i];
    if (!value || value.startsWith('--') || options[flag.slice(2)]) throw new Error(`One value required for ${flag}`);
    options[flag.slice(2)] = value;
  }
  if ((!index || options.milestone) && !/^[a-z0-9][a-z0-9-]{0,100}$/.test(options.milestone || '')) throw new Error('A valid milestone is required.');
  if (options.promotion !== Boolean(options.spec) && (options.promotion || options.spec)) throw new Error('Promotion requires an independent desired-state --spec.');
  if (index) {
    if (options.files || options.promotion && !options.milestone) throw new Error('Index authority reads staged paths directly; explicit promotion requires a milestone.');
    return options;
  }
  if (options.requirePromotion) throw new Error('Use --require-promotion only with authorize-index.');
  if (!options.files) throw new Error('Exact changed file paths are required.');
  options.files = [...new Set(options.files.split(',').filter(Boolean))].sort();
  if (!options.files.length) throw new Error('Candidate is empty.');
  return options;
}

export async function execute(command, args, context) {
  if (command !== 'integration') throw new Error('Unsupported integration command.');
  const options = parse(args);
  if (args[0] === 'value') {
    if (options.write || options.promotion) throw new Error('Value inspection is read-only.');
    const {root,config}=context;
    const candidate=candidateSnapshot(root,options.files);
    const graph=valueInventory();
    const impact=inspectImpactGraph(root,config,options.files,{reference:candidate.head,graph});
    const proposal=assessValue({root,config,candidate,impact,graph,milestone:options.milestone});
    return {operation:'architecture-value-preview',decision:'proposal',impactDigest:impactDigest(impact),
      ...proposal,authority:'read-only',promotionAuthority:false};
  }
  return args[0] === 'authorize-index' ? authorizeIndex(options, context) : inspectIntegration(options, context);
}

export async function inspectIntegration(options, context) {
  const { root, config } = context;
  const before = candidateSnapshot(root, options.files);
  const graph = before.files.some(file=>destination(file.path)) ? valueInventory() : null;
  const impact = inspectImpactGraph(root, config, options.files, {reference:before.head,graph});
  const required = options.promotion ? milestoneChecks(impact.checks, config.runtimes) : impact.checks;
  const allScopes = [...new Set(required.flatMap(check => verificationScopes(config, check)))];
  const initialIndex = options.index ? inspectStagedTree(root, before, allScopes) : null;
  const report = await delivery('delivery', ['report', '--milestone', options.milestone], context);
  const revision = impactDigest(impact);
  const { blockers, checks } = evaluateVerification(report, required, context, revision);
  const architectureValue = assessValue({root,config,candidate:before,impact,graph,report,checks,milestone:options.milestone});
  blockers.push(...architectureValue.blockers);
  const reviewReasons = impactReviewReasons(impact);
  if (reviewReasons.length) blockers.push({ code: 'impact-review-required', reasons: reviewReasons });
  if (initialIndex) blockers.push(...initialIndex.blockers);
  const verifiedScopes = required.filter(check => checks.some(result => result.id === check.id && result.status === 'passed'))
    .flatMap(check => verificationScopes(config, check));
  for (const file of before.files) if (!verifiedScopes.some(scope => file.path === scope || file.path.startsWith(`${scope}/`)))
    blockers.push({ code: 'candidate-outside-verification', path: file.path });
  const state = preflight(context);
  const affected = new Set(impact.runtimes.map(runtime => runtime.id));
  // Unmapped product ownership is unresolved wherever it intersects the impact analysis.
  const impacted = new Set(impact.impactedFiles);
  for (const finding of state.findings) {
    if (finding.status === 'BLOCK' || (finding.status === 'NOT_VERIFIED' &&
      finding.code !== 'live-plugin-state' && finding.code !== 'runtime-owned-product-differences' &&
      (!finding.runtime || affected.has(finding.runtime) || options.promotion))) {
      blockers.push({ code: 'preflight-finding', finding: finding.code, runtime: finding.runtime ?? null, path: finding.path ?? null });
    }
  }
  for (const entry of state.unmappedSourceDifferences || []) {
    if (entry.ownership?.status === 'reviewed') continue;
    if (options.promotion || entry.copies.some(copy => impacted.has(`${config.runtimes.find(runtime => runtime.id === copy.runtime)?.app}/${entry.path}`)))
      blockers.push({ code: 'unreconciled-product-ownership', path: entry.path });
  }
  if (state.findings.some(finding => finding.code === 'runtime-owned-product-differences' && finding.count === undefined))
    blockers.push({ code: 'product-ownership-unavailable' });
  let desired = null, knowledgeImpact = null;
  if (options.promotion) {
    if (!before.completeTree) blockers.push({ code: 'promotion-candidate-incomplete' });
    const desiredBytes = readFileSync(safePath(root, options.spec));
    const desiredSource = JSON.parse(desiredBytes.toString('utf8'));
    const psr = await withLivePluginCatalog(withObservabilityReceipt(projectState(state, config, root),
      await observe('observability', ['verify', '--actor-bootstrap'], context)), root, config);
    const consistency = await observeConsistency(context, { targets: desiredSource.knowledgeRecords ?? [], impact });
    knowledgeImpact = knowledgeImpactReceipt(consistency);
    const reconciliation = reconcileDesiredState(desiredSource, psr, consistency);
    desired = { state: reconciliation.state, discrepancies: reconciliation.discrepancies,
      independent: reconciliation.independentDesiredState, authority: desiredSource.authority,
      specPath: options.spec, specHash: digest(desiredBytes), observedAt: psr.observabilityProbe?.observedAt ?? null,
      impactDigest: reconciliation.impactDigest, consistencyEvidence: consistency };
    if (desired.authority !== 'approved' || !desired.independent || desired.state !== 'DESIRED_CHECKS_ALIGNED') blockers.push({ code: 'desired-state-unverified', state: desired.state });
    if (config.sharedPackages.some(pkg => !desiredSource.sharedPackages.some(expected => expected.id === pkg.id)) ||
        config.runtimes.some(runtime => !desiredSource.runtimes.some(expected => expected.id === runtime.id &&
          Object.hasOwn(expected, 'webPort') && Object.hasOwn(expected, 'apiPort') && expected.telemetry?.sourceAvailable &&
          expected.telemetry?.metricsAvailable)))
      blockers.push({ code: 'desired-state-incomplete' });
    if (psr.runtimes.some(runtime => runtime.observed?.livePluginState?.status !== 'available' ||
      runtime.observed.livePluginState.lifecycleComparison?.catalogStatus !== 'aligned' ||
      runtime.observed?.telemetry?.status !== 'available' || runtime.observed?.telemetry?.metricStatus !== 'available'))
      blockers.push({ code: 'live-state-unverified' });
  }
  if(!knowledgeImpact)knowledgeImpact=await observeKnowledgeImpact(context,impact);
  if (knowledgeImpact.impactDigest !== revision || (desired && desired.impactDigest !== revision))
    blockers.push({ code: 'impact-revision-mismatch' });
  // Recheck the review after the architecture and operational inspection.
  const finalReview = await delivery('delivery', ['report', '--milestone', options.milestone], context);
  if (!finalReview.functionalReviewCurrent ||
      finalReview.manifest.functionalReview?.fingerprint !== report.manifest.functionalReview?.fingerprint)
    blockers.push({ code: 'review-changed-or-stale' });
  const after = candidateSnapshot(root, options.files);
  if (before.fingerprint !== after.fingerprint || before.completeTree !== after.completeTree) blockers.push({ code: 'candidate-changed' });
  if (desired && desired.specHash !== digest(readFileSync(safePath(root, options.spec)))) blockers.push({ code: 'desired-state-changed' });
  const finalIndex = options.index ? inspectStagedTree(root, after, allScopes) : null;
  if (finalIndex && (finalIndex.blockers.length || initialIndex.tree !== finalIndex.tree)) blockers.push({ code: 'index-changed-or-unverified' });
  // A full preflight is necessary but cannot sign a component set or a host grant.
  const localPreflight=options.promotion && !blockers.length;
  if (options.promotion) blockers.push({code:'global-reconciliation-required'});
  const decision = blockers.length ? 'blocked' : 'approved';
  const receipt = {
    schemaVersion: 1, operation: 'integration-gate', id: randomUUID(), observedAt: new Date().toISOString(),
    ok: decision === 'approved', decision, promotionReady: false,
    ...(options.promotion?{globalGate:{decision:'blocked',localPreflight,receipt:null,
      reason:'global-reconciliation-required',operationalAuthority:false}}:{}),
    scope: options.promotion ? 'promotion' : 'candidate', milestone: options.milestone, candidate: after,
    index: options.index === true, stagedTree: finalIndex?.tree ?? null,
    review: { status: finalReview.status, current: finalReview.functionalReviewCurrent, fingerprint: finalReview.manifest.functionalReview?.fingerprint ?? null },
    impact: { impactDigest: revision, reviewReasons, files: impact.files, runtimes: impact.runtimes.map(runtime => runtime.id), conservative: impact.conservative, affectedFileCount: impact.impactedFiles.length, structural:impact.structural, projectedFiles:impact.projectedFiles, dependencyTrace:impact.dependencyTrace, testSelection:impact.testSelection, knowledgeImpact },
    architectureValue, verification: checks, preflight: { status: state.status, summary: state.summary,
      warnings: state.findings.filter(finding => finding.status === 'WARN').map(finding => ({ code: finding.code, runtime: finding.runtime ?? null, count: finding.count ?? null })) },
    desiredState: desired, blockers,
    limitations: ['point-in-time decision', 'candidate scope does not authorize a full release', 'no Git or deployment mutation performed'],
  };
  return options.write ? writeReceipt(root, receipt) : receipt;
}
