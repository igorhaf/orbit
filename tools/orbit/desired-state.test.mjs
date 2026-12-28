import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDesiredState, desiredFromWorkspace, reconcileDesiredState } from './desired-state.mjs';
import { inspectShared, execute as shared } from './shared.mjs';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withObservabilityReceipt } from './preflight.mjs';
import { consistencyReport } from './consistency.mjs';

const psr = {
  schemaVersion: 1, operation: 'project-state', git: { head: 'abc', branch: 'main', workingTreeChangeCount: 1 },
  limitations: ['operational-state-not-inspected'],
  declaredSharedPackages: [{ id: '@orbit/core', version: '1.0.0' }],
  runtimes: [{ id: 'dev', declared: { webPort: 3001, apiPort: 4001 }, known: { plugins: [
    { id: 'cards', version: '1.0.0', dependencies: ['records'], capabilities: ['read'], source: 'forge/app/cards.ts' },
  ] }, projections: [] }],
};

test('workspace declaration is compared without claiming live health or approval', () => {
  const desired = desiredFromWorkspace({ sharedPackages: [{ id: '@orbit/core', version: '1.0.0' }], runtimes: [{ id: 'dev', webPort: 3001, apiPort: 4001 }] });
  const result = reconcileDesiredState(desired, psr);
  assert.equal(result.state, 'DECLARATION_SELF_CHECK');
  assert.equal(result.independentDesiredState, false);
  assert.equal(result.liveState, 'NOT_VERIFIED');
  assert.equal(result.promotionReady, false);
  assert.deepEqual(result.discrepancies, []);
  assert.equal(result.written, false);
  const blocked = reconcileDesiredState(desired, { ...psr, status: 'BLOCK' });
  assert.equal(blocked.state, 'BLOCKED_BY_PSR');
  assert.equal(blocked.psrStatus, 'BLOCK');
});

test('planning project map requires independent evidence of alignment', () => {
  const desired = { schemaVersion: 1, authority: 'proposal', source: 'planning-map', planningMap: true, runtimes: [], sharedPackages: [] };
  const missing = reconcileDesiredState(desired, psr);
  assert.equal(missing.discrepancies.find(item => item.kind === 'planning-project-map')?.actual, 'not-inspected');
  const aligned = reconcileDesiredState(desired, { ...psr, planningMap: { status: 'aligned' } });
  assert.equal(aligned.discrepancies.length, 0);
  const stale = reconcileDesiredState(desired, { ...psr, planningMap: { status: 'stale' } });
  assert.equal(stale.discrepancies.find(item => item.kind === 'planning-project-map')?.actual, 'stale');
});

test('explicit desired contract yields traceable, review-only discrepancies', () => {
  const desired = { schemaVersion: 1, authority: 'proposal', source: 'proposal-1',
    sharedPackages: [{ id: '@orbit/core', version: '2.0.0' }], runtimes: [{ id: 'dev', apiPort: 4002, plugins: [
      { id: 'cards', version: '2.0.0', dependencies: [], capabilities: ['read', 'write'] },
      { id: 'missing' },
    ] }],
  };
  const result = reconcileDesiredState(desired, psr);
  assert.equal(result.state, 'DIVERGENT');
  assert.deepEqual(result.discrepancies.map(item => item.kind), [
    'shared-package-version', 'declared-port', 'plugin-version', 'plugin-dependencies', 'plugin-capabilities', 'plugin-missing-or-unresolved',
  ]);
  assert.equal(result.discrepancies[2].evidence, 'forge/app/cards.ts');
  assert.equal(result.actions.length, 5);
  assert.ok(result.actions.every(item => item.executionAllowed === false && item.automatic === false));
});

test('PCE correlates reviewed sources with DA and DSR only reconciles explicit knowledge requirements', () => {
  const target = { runtime: 'shared', key: 'reviewed' };
  const source = (path, status) => ({ path, status, expectedHash: 'a'.repeat(64), observedHash: status === 'unavailable' ? null : (status === 'current' ? 'a' : 'b').repeat(64) });
  const record = (key, status, sources) => ({ record: { runtime: 'shared', key, digest: 'c'.repeat(64), revision: 1 }, path: `Data Doc/Knowledge Records/shared/${key}/record.json`, status, sourceObservations: sources });
  const impact = { files: ['src/a.ts'], impactedFiles: ['src/a.ts', 'src/b.ts'], dependencyTrace: [{ from: 'src/a.ts', to: 'src/b.ts', kinds: ['import'] }], projectedFiles: [] };
  const records = [record('reviewed', 'stale', [source('src/a.ts', 'changed')]), record('dependent', 'current', [source('src/b.ts', 'current')]), record('unrelated', 'stale', [source('src/c.ts', 'changed')])];
  const report = consistencyReport(records, impact, [target]);
  assert.deepEqual(report.knowledgeRecords.map(item => [item.key, item.status, item.sources[0].impact]), [['reviewed','stale','direct'], ['dependent','current','dependency']]);
  assert.equal(report.knowledgeRecords[1].reviewRequired, true);
  assert.equal(report.summary.selected, 1);
  const desired = { schemaVersion: 1, authority: 'approved', source: 'approved-spec', sharedPackages: [], runtimes: [{ id: 'dev' }], knowledgeRecords: [target] };
  const stale = reconcileDesiredState(desired, psr, report);
  assert.equal(stale.impactDigest, report.impactDigest);
  assert.equal(stale.discrepancies[0].kind, 'knowledge-record-stale');
  assert.equal(stale.discrepancies[0].evidence.impactDigest, report.impactDigest);
  assert.equal(stale.actions.length, 1);
  assert.equal(stale.actions[0].executionAllowed, false);
  const unavailable = consistencyReport([record('reviewed','stale',[source('src/a.ts','unavailable')])], null, [target]);
  assert.equal(reconcileDesiredState(desired, psr, unavailable).actions.length, 0);
  const missing = consistencyReport([], null, [target]);
  assert.equal(reconcileDesiredState(desired, psr, missing).discrepancies[0].kind, 'knowledge-record-missing');
  assert.equal(reconcileDesiredState(desired, psr).discrepancies[0].kind, 'knowledge-record-not-observed');
  const current = consistencyReport([record('reviewed', 'current', [source('src/a.ts','current')])], impact, [target]);
  assert.equal(current.knowledgeRecords[0].reviewRequired, false);
  assert.equal(reconcileDesiredState(desired, psr, current).state, 'DESIRED_CHECKS_ALIGNED');
  assert.throws(() => reconcileDesiredState({ ...desired, knowledgeRecords: [target, target] }, psr, report), /duplicated/);
});

test('projection drift and missing PSR runtime are explicit unknowns', () => {
  const state = structuredClone(psr);
  state.runtimes[0].projections.push({ path: 'forge/app/x.ts', canonicalHash: 'a', actualHash: 'b', classification: 'independent-change-unclassified' });
  const desired = { schemaVersion: 1, authority: 'approved', source: 'spec-v1', sharedPackages: [], runtimes: [{ id: 'dev' }, { id: 'fixture' }] };
  const result = reconcileDesiredState(desired, state);
  assert.deepEqual(result.discrepancies.map(item => item.kind), ['shared-projection-drift', 'runtime-absent-from-receipt']);
  assert.equal(result.actions.length, 0);
});

test('malformed or duplicate desired contracts are rejected', () => {
  const desired = { schemaVersion: 1, authority: 'proposal', source: 'x', sharedPackages: [], runtimes: [{ id: 'dev', apiPort: 70000 }] };
  assert.throws(() => reconcileDesiredState(desired, psr), /not a port/);
  desired.runtimes = [{ id: 'dev', plugins: [{ id: 'cards' }, { id: 'cards' }] }];
  assert.throws(() => reconcileDesiredState(desired, psr), /plugin IDs must be unique/);
  desired.runtimes = [{ id: 'dev' }, { id: 'dev' }];
  assert.throws(() => reconcileDesiredState(desired, psr), /runtime IDs must be unique/);
});

test('plugin review actions follow declared dependencies and expose cycles', () => {
  const state = structuredClone(psr);
  state.runtimes[0].known.plugins.push({ id: 'records', version: '1.0.0', dependencies: [], capabilities: [], source: 'forge/app/records.ts' });
  const desired = { schemaVersion: 1, authority: 'proposal', source: 'spec', sharedPackages: [], runtimes: [{ id: 'dev', plugins: [
    { id: 'cards', version: '2.0.0', dependencies: ['records'] },
    { id: 'records', version: '2.0.0', dependencies: [] },
  ] }] };
  const ordered = reconcileDesiredState(desired, state);
  assert.equal(ordered.actionGraphStatus, 'ACYCLIC');
  assert.deepEqual(ordered.actionOrder, ['A0002', 'A0001']);
  assert.deepEqual(ordered.actions[0].dependsOn, ['A0002']);
  desired.runtimes[0].plugins[1].dependencies = ['cards'];
  const cyclic = reconcileDesiredState(desired, state);
  assert.equal(cyclic.actionGraphStatus, 'CYCLE');
  assert.deepEqual(cyclic.actionOrder, []);
});

test('independent telemetry requirement distinguishes unobserved, unavailable and available sources', () => {
  const desired = { schemaVersion: 1, authority: 'approved', source: 'approved-spec', sharedPackages: [], runtimes: [
    { id: 'dev', telemetry: { sourceAvailable: true, metricsAvailable: true } },
  ] };
  const unknown = reconcileDesiredState(desired, psr);
  assert.equal(unknown.liveState, 'NOT_VERIFIED');
  assert.deepEqual(unknown.discrepancies.map(item => item.kind), ['telemetry-not-observed', 'telemetry-not-observed']);
  const unavailable = withObservabilityReceipt(psr, { operation: 'observability-verify', ok: false, status: 'partial',
    verifiedAt: '2026-12-17T12:00:00Z', hours: 24, sourceStatus: { forge: 'unavailable' }, metricSourceStatus: { forge: 'unavailable' } });
  const mismatch = reconcileDesiredState(desired, unavailable);
  assert.equal(mismatch.liveState, 'OAM_PARTIALLY_OBSERVED');
  assert.deepEqual(mismatch.discrepancies.map(item => item.kind), ['telemetry-unavailable', 'telemetry-unavailable']);
  const available = withObservabilityReceipt(psr, { operation: 'observability-verify', ok: true, status: 'available',
    verifiedAt: '2026-12-17T12:00:00Z', hours: 24, sourceStatus: { forge: 'available' }, metricSourceStatus: { forge: 'available' } });
  const aligned = reconcileDesiredState(desired, available);
  assert.equal(aligned.state, 'DESIRED_CHECKS_ALIGNED');
  assert.equal(aligned.liveState, 'OAM_PARTIALLY_OBSERVED');
  assert.equal(aligned.observabilityEvidence.observedAt, '2026-12-17T12:00:00Z');
  assert.equal(aligned.promotionReady, false);
  assert.deepEqual(aligned.discrepancies, []);
  desired.runtimes[0].telemetry = { sourceAvailable: false };
  assert.throws(() => reconcileDesiredState(desired, psr), /telemetry must require/);
});

test('plugin enablement requirement compares an authenticated catalog without treating hidden plugins as disabled', () => {
  const desired = { schemaVersion: 1, authority: 'proposal', source: 'plugin-intent', sharedPackages: [], runtimes: [
    { id: 'dev', plugins: [{ id: 'cards', enabled: true }] },
  ] };
  const unknown = reconcileDesiredState(desired, psr);
  assert.deepEqual(unknown.discrepancies.map(item => item.kind), ['plugin-live-not-observed']);
  const state = structuredClone(psr);
  state.runtimes[0].observed = { livePluginState: { status: 'available', plugins: [
    { id: 'cards', enabled: true, configuredEnabled: true },
  ] } };
  const aligned = reconcileDesiredState(desired, state);
  assert.equal(aligned.state, 'DESIRED_CHECKS_ALIGNED');
  assert.equal(aligned.liveState, 'PLUGIN_CATALOG_PARTIALLY_OBSERVED');
  assert.deepEqual(aligned.discrepancies, []);
  state.runtimes[0].observed.livePluginState.plugins[0].enabled = false;
  const mismatch = reconcileDesiredState(desired, state);
  assert.deepEqual(mismatch.discrepancies.map(item => item.kind), ['plugin-enabled']);
  assert.equal(mismatch.actions[0].executionAllowed, false);
  state.runtimes[0].observed.livePluginState.plugins = [];
  assert.deepEqual(reconcileDesiredState(desired, state).discrepancies.map(item => item.kind), ['plugin-not-visible']);
  desired.runtimes[0].plugins[0].enabled = 'true';
  assert.throws(() => reconcileDesiredState(desired, psr), /enabled must be boolean/);
});


test('desired installation and activation use lifecycle evidence, even when a plugin is not visible', () => {
  const desired = { schemaVersion:1, authority:'approved', source:'installation-intent', sharedPackages:[],
    runtimes:[{ id:'dev', plugins:[{id:'cards',installed:false,enabled:false}] }] };
  const state=structuredClone(psr);
  state.runtimes[0].observed={livePluginState:{status:'available',plugins:[],lifecycle:{status:'available',plugins:[
    {id:'cards',version:'1.0.0',installed:false,enabled:false,configuredEnabled:true},
  ]}}};
  assert.equal(reconcileDesiredState(desired,state).state,'DESIRED_CHECKS_ALIGNED');
  desired.runtimes[0].plugins[0].installed=true;
  assert.deepEqual(reconcileDesiredState(desired,state).discrepancies.map(item=>item.kind),['plugin-installed']);
  state.runtimes[0].observed.livePluginState.plugins.push({id:'cards',version:'1.0.0',enabled:true,configuredEnabled:true});
  assert.deepEqual(reconcileDesiredState(desired,state).discrepancies.map(item=>item.kind),['plugin-observation-conflict']);
  state.runtimes[0].observed.livePluginState.plugins=[];
  state.runtimes[0].observed.livePluginState.lifecycle.plugins=[];
  assert.deepEqual(reconcileDesiredState(desired,state).discrepancies.map(item=>item.kind),['plugin-installation-not-observed','plugin-not-visible']);
});

async function projectionFixture(t, two = false) {
  const root = mkdtempSync(join(tmpdir(), 'orbit-dsr-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const files = [{ source: 'src/example.ts', target: 'src/example.ts' }];
  const config = { schemaVersion: 1, sharedPackages: [{ id: '@orbit/test', path: 'packages/core', version: '1.0.0', files }], runtimes: [{ id: 'dev', app: 'forge/app' }, ...(two ? [{ id: 'prod', app: 'workspace/app' }] : [])] };
  const save = (path, value) => writeFileSync(join(root, path), typeof value === 'string' ? value : JSON.stringify(value));
  const read = path => readFileSync(join(root, path), 'utf8');
  for (const path of ['packages/core/src', ...config.runtimes.map(runtime => `${runtime.app}/src`)]) mkdirSync(join(root, path), { recursive: true });
  save('packages/core/package.json', { name: '@orbit/test', version: '1.0.0', orbit: { files } });
  save('packages/core/src/example.ts', 'old');
  save('orbit.workspace.json', config);
  await shared('shared', ['sync', '--write'], { root, config });
  config.sharedPackages[0].version = '1.0.1';
  save('packages/core/package.json', { name: '@orbit/test', version: '1.0.1', orbit: { files } });
  save('packages/core/src/example.ts', 'approved-new');
  save('orbit.workspace.json', config);
  const desired = { schemaVersion: 1, authority: 'approved', source: 'fixture-approved-release', sharedPackages: [{ id: '@orbit/test', version: '1.0.1' }], runtimes: config.runtimes.map(({ id }) => ({ id })) };
  const receipt = () => {
    const states = config.runtimes.map(runtime => {
      const observed = inspectShared({ root, config }, runtime.id);
      return { id: runtime.id, declared: {}, known: { plugins: [] }, projections: observed.projectionStates.filter(item => item.actual !== item.canonical).map(item => ({ path: item.path, package: item.package, canonicalHash: item.canonical, actualHash: item.actual, classification: item.actual && item.actual === item.locked ? 'stale-projection' : 'independent-change-unclassified' })), findings: observed.locks.map(lock => ({ code: 'stale-lock', path: lock.path })) };
    });
    return { ...psr, status: states.some(state => state.projections.length || state.findings.length) ? 'BLOCK' : 'NOT_VERIFIED', declaredSharedPackages: config.sharedPackages.map(({ id, version }) => ({ id, version })), runtimes: states };
  };
  const observe = () => reconcileDesiredState(desired, receipt());
  return { root, config, desired, save, read, observe, receipt };
}

test('approved DSR fixes a real stale projection and lock atomically, verifies and replays idempotently', async t => {
  const f = await projectionFixture(t), before = f.observe();
  assert.equal(before.state, 'BLOCKED_BY_PSR');
  assert.equal(before.actions.length, 2);assert.ok(before.actions.every(action => action.automatic));
  const plan = await applyDesiredState(f.desired, before, f, f.observe);
  assert.equal(plan.written, false);assert.equal(plan.batches[0].status, 'planned');assert.equal(f.read('forge/app/src/example.ts'), 'old');
  const result = await applyDesiredState(f.desired, before, f, f.observe, true);
  assert.equal(result.ok, true);assert.equal(result.written, true);assert.equal(result.batches[0].verified, true);assert.equal(result.after.state, 'DESIRED_CHECKS_ALIGNED');
  assert.equal(f.read('forge/app/src/example.ts'), 'approved-new');
  assert.equal(JSON.parse(f.read('forge/app/orbit.shared-lock.json')).packages[0].version, '1.0.1');
  const replay = await applyDesiredState(f.desired, f.observe(), f, f.observe, true);
  assert.equal(replay.ok, true);assert.equal(replay.written, false);assert.deepEqual(replay.batches, []);assert.equal(replay.promotionReady, false);
});

test('reconciliation preserves independent runtime edits, does not block unrelated approved projection fixes', async t => {
  const f = await projectionFixture(t, true);
  f.save('workspace/app/src/example.ts', 'independent');
  const result = await applyDesiredState(f.desired, f.observe(), f, f.observe, true);
  assert.equal(result.ok, false);assert.equal(result.written, true);
  assert.equal(result.batches.find(batch => batch.runtime === 'dev').verified, true);
  assert.equal(result.batches.find(batch => batch.runtime === 'prod').status, 'blocked');
  assert.equal(f.read('workspace/app/src/example.ts'), 'independent');
  assert.equal(JSON.parse(f.read('workspace/app/orbit.shared-lock.json')).packages[0].version, '1.0.0');
  assert.ok(result.outstanding.some(item => item.runtime === 'prod' && item.kind === 'shared-projection-drift'));
});

test('unapproved release, deletion, and a changing desired authority cannot overwrite bytes', async t => {
  const f = await projectionFixture(t);
  const proposal = { ...f.desired, authority: 'proposal' };
  await assert.rejects(() => applyDesiredState(proposal, reconcileDesiredState(proposal, f.receipt()), f, f.observe, true), /especificação aprovada/);
  const wrongVersion = { ...f.desired, sharedPackages: [{ id: '@orbit/test', version: '2.0.0' }] };
  const blocked = await applyDesiredState(wrongVersion, reconcileDesiredState(wrongVersion, f.receipt()), f, () => reconcileDesiredState(wrongVersion, f.receipt()), true);
  assert.equal(blocked.written, false);assert.equal(f.read('forge/app/src/example.ts'), 'old');
  const authorityChanged = await applyDesiredState(f.desired, f.observe(), f, f.observe, true, () => { throw new Error('authority changed'); });
  assert.equal(authorityChanged.written, false);assert.equal(authorityChanged.batches[0].status, 'failed');
  rmSync(join(f.root, 'forge/app/src/example.ts'));
  const deleted = await applyDesiredState(f.desired, f.observe(), f, f.observe, true);
  assert.equal(deleted.written, false);assert.equal(deleted.batches[0].status, 'blocked');assert.throws(() => f.read('forge/app/src/example.ts'), /ENOENT/);
});

const makeCard = (number, environmentId = 'orbit-dev') => ({ id: `00000000-0000-4000-8000-${String(number).padStart(12,'0')}`, boardId: '00000000-0000-4000-8000-000000000099', environmentId, expectedCardRevision: 4, expectedDevelopmentFacetRevision: 2 });

test('approved DSR dispatches existing bound Cards in dependency order and verifies desired state after each result', async t => {
  const f = await projectionFixture(t);
  const state = structuredClone(psr);
  state.runtimes[0].known.plugins.push({ id: 'records', version: '1.0.0', dependencies: [], capabilities: [], source: 'forge/app/records.ts' });
  const cards = makeCard(1), records = makeCard(2);
  const desired = { schemaVersion: 1, authority: 'approved', source: 'approved-plugin-contracts', sharedPackages: [], runtimes: [{ id: 'dev', plugins: [
    { id: 'cards', version: '2.0.0', dependencies: ['records'] }, { id: 'records', version: '2.0.0', dependencies: [] },
  ] }], demands: [
    { runtime: 'dev', kind: 'plugin-version', subject: 'cards', card: cards }, { runtime: 'dev', kind: 'plugin-version', subject: 'records', card: records },
  ] };
  const observe = () => reconcileDesiredState(desired, state), calls = [];
  const result = await applyDesiredState(desired, observe(), f, observe, true, () => {}, async (card, key) => {
    calls.push({ card, key });
    const plugin = state.runtimes[0].known.plugins.find(item => item.id === (card.id === records.id ? 'records' : 'cards'));
    plugin.version = '2.0.0';
    return { runId: card.id, status: 'success', terminal: true, stage: 'done' };
  });
  assert.equal(result.ok, true);assert.equal(result.dispatchRequested, true);assert.equal(result.written, false);assert.equal(result.readOnly, false);
  assert.deepEqual(calls.map(item => item.card.id), [records.id,cards.id]);
  assert.ok(calls.every(item => /^dsr:[a-f0-9]{64}$/.test(item.key)));
  assert.ok(result.handoffs.every(item => item.status === 'reconciled'));assert.equal(result.after.state, 'DESIRED_CHECKS_ALIGNED');
  assert.deepEqual(result.outstanding, []);
  const replay = await applyDesiredState(desired, observe(), f, observe, true, () => {}, async () => { throw new Error('must not dispatch again'); });
  assert.equal(replay.ok, true);assert.equal(replay.dispatchRequested, false);
});

test('failed or unverified prerequisite keeps the dependent demand pending and stable retry key', async t => {
  const f = await projectionFixture(t);
  const state = structuredClone(psr);
  state.runtimes[0].known.plugins.push({ id: 'records', version: '1.0.0', dependencies: [], capabilities: [], source: 'forge/app/records.ts' });
  const cards = makeCard(3), records = makeCard(4);
  const desired = { schemaVersion: 1, authority: 'approved', source: 'approved-plugin-contracts', sharedPackages: [], runtimes: [{ id: 'dev', plugins: [
    { id: 'cards', version: '2.0.0', dependencies: ['records'] }, { id: 'records', version: '2.0.0', dependencies: [] },
  ] }], demands: [
    { runtime: 'dev', kind: 'plugin-version', subject: 'cards', card: cards }, { runtime: 'dev', kind: 'plugin-version', subject: 'records', card: records },
  ] };
  const observe = () => reconcileDesiredState(desired, state), keys = [];
  const dispatch = async (card, key) => { assert.equal(card.id, records.id); keys.push(key); return { runId: records.id, status: 'success', terminal: true, stage: 'done' }; };
  const first = await applyDesiredState(desired, observe(), f, observe, true, () => {}, dispatch);
  assert.equal(first.ok, false);
  assert.equal(first.handoffs[0].status, 'execution-completed-state-divergent');
  assert.equal(first.handoffs[1].status, 'waiting-on-dependency');
  await applyDesiredState(desired, observe(), f, observe, true, () => {}, dispatch);
  assert.equal(keys.length, 2);assert.equal(keys[0], keys[1]);
  await assert.rejects(() => applyDesiredState(desired, observe(), f, observe, false, () => {}, dispatch), /aplicação autorizada/);
});
