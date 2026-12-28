import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { preflight, aggregate, formatText, execute, withObservabilityReceipt, withOperationalVerdict } from './preflight.mjs';
import { execute as shared } from './shared.mjs';

async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'orbit-preflight-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, content) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), content); };
  const pkg = { id: '@orbit/fixture', version: '1.0.0', path: 'packages/core', files: [{ source: 'src/test.ts', target: 'apps/api/src/test.ts' }] };
  const config = { runtimes: [{ id: 'dev', app: 'forge/app' }], sharedPackages: [pkg] };
  write('packages/core/src/test.ts', 'export const test = true;');
  write('packages/core/package.json', JSON.stringify({ name: pkg.id, version: pkg.version, orbit: { files: pkg.files } }));
  write('forge/app/apps/api/core-version.json', JSON.stringify({ version: '1.0.0', pluginApiVersion: 1 }));
  write('forge/app/apps/api/src/plugins/ai/ai.plugin.ts', "export const aiPlugin={id:'ai',version:'1.0.0',dependencies:[],capabilities:[],actions:[]};");
  write('forge/app/apps/api/src/plugins/feature.ts', "import {aiPlugin} from './ai/ai.plugin'; export const featurePlugin={id:'feature',version:'1.0.0',dependencies:['ai']};");
  await shared('shared', ['sync', '--write'], { root, config });
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe', env: { ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' } });
  git('init', '--quiet'); git('add', '.'); git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '--quiet', '-m', 'fixture');
  return { root, config, write };
}
function tree(root, prefix = '') {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap(item => {
    const path = join(prefix, item.name);
    return item.isDirectory() ? tree(root, path) : [[path, readFileSync(join(root, path)).toString('base64'), statSync(join(root, path)).mtimeMs]];
  }).sort(([a], [b]) => a.localeCompare(b));
}

test('synchronized sources pass statically; full readiness remains explicitly unverified', async t => {
  const f = await fixture(t), result = preflight(f, 'dev');
  assert.equal(result.projections[0].status, 'PASS');
  assert.ok(result.findings.some(item => item.code === 'shared-integrity' && item.status === 'PASS'));
  assert.equal(result.status, 'NOT_VERIFIED');
  assert.equal(result.ok, false); assert.equal(result.promotionReady, false);
  assert.ok(result.imports.some(item => item.kind === 'direct-ai-import'));
  assert.ok(result.runtimes[0].plugins.find(item => item.id === 'feature').dependencies.includes('ai'));
});
test('unmapped cross-runtime source differences are enumerated without being approved', async t => {
  const f = await fixture(t);
  f.config.runtimes.push({ id: 'prod', app: 'workspace/app' });
  f.write('workspace/app/apps/api/core-version.json', JSON.stringify({ version: '1.0.0', pluginApiVersion: 1 }));
  f.write('workspace/app/apps/api/src/plugins/ai/ai.plugin.ts', "export const aiPlugin={id:'ai',version:'1.0.0',dependencies:[],capabilities:[],actions:[]};");
  f.write('workspace/app/apps/api/src/plugins/feature.ts', "export const featurePlugin={id:'feature',version:'1.0.0',dependencies:['ai'],description:'workspace variant'};");
  f.write('forge/app/apps/web/.next-native-dev/server/app/page.js', 'forge generated build output');
  f.write('workspace/app/apps/web/.next-dev/types/page.ts', 'workspace generated build output');
  f.write('forge/app/apps/web/next-env.d.ts', 'forge generated Next declarations');
  f.write('workspace/app/apps/web/next-env.d.ts', 'workspace generated Next declarations');
  await shared('shared', ['sync', '--write'], f);
  const result = preflight(f);
  const finding = result.findings.find(item => item.code === 'runtime-owned-product-differences');
  assert.equal(result.status, 'NOT_VERIFIED');
  assert.equal(finding.status, 'NOT_VERIFIED');
  assert.equal(finding.count, 1);
  assert.equal(finding.paths[0].path, 'apps/api/src/plugins/feature.ts');
  assert.deepEqual(finding.paths[0].copies.map(copy => copy.runtime), ['dev', 'prod']);
  assert.equal(formatText(result).includes('apps/api/src/plugins/feature.ts [dev, prod]'), true);
  assert.equal(preflight(f, 'dev').findings.find(item => item.code === 'runtime-owned-product-differences').count, 1);
});
test('divergent projection is blocked and local edits survive without any persistent cache', async t => {
  const f = await fixture(t);
  f.write('forge/app/apps/api/src/test.ts', 'independent product code');
  const before = tree(f.root);
  const first = preflight(f), second = preflight(f);
  assert.equal(first.status, 'BLOCK'); assert.deepEqual(first, second);
  assert.ok(first.findings.some(item => item.code === 'local-drift' && item.status === 'BLOCK'));
  assert.equal(first.projections[0].classification, 'independent-change-unclassified');
  assert.deepEqual(tree(f.root), before);
});
test('source edits without bump, stale locks and missing sources remain detectable', async t => {
  const f = await fixture(t);
  f.write('packages/core/src/test.ts', 'updated canonical');
  let result = preflight(f);
  for (const code of ['version-not-bumped', 'stale-projection', 'stale-lock']) assert.ok(result.findings.some(item => item.code === code && item.status === 'BLOCK'), code);
  rmSync(join(f.root, 'packages/core/src/test.ts'));
  result = preflight(f);
  assert.ok(result.findings.some(item => item.code === 'shared-inspection-failed' && item.status === 'BLOCK'));
});
test('existing catalog detects missing, circular and incompatible dependencies through preflight', async t => {
  const f = await fixture(t);
  f.write('forge/app/apps/api/src/plugins/feature.ts', "export const featurePlugin={id:'feature',version:'1.0.0',dependencies:['other','missing'],coreCompatibility:{minVersion:'9.0.0'}}; export const otherPlugin={id:'other',version:'1.0.0',dependencies:['feature']};");
  const result = preflight(f);
  for (const code of ['missing-dependency', 'dependency-cycle', 'incompatible-core']) assert.ok(result.findings.some(item => item.code === code && item.status === 'BLOCK'), code);
});
test('classification, formatter and argument contracts are deterministic and reject writes', async t => {
  assert.equal(aggregate([]), 'PASS');
  assert.equal(aggregate([{ status: 'WARN' }]), 'WARN');
  assert.equal(aggregate([{ status: 'NOT_VERIFIED' }, { status: 'BLOCK' }]), 'BLOCK');
  const f = await fixture(t);
  assert.match(formatText(preflight(f)), /Checks recommended \(not executed\)/);
  await assert.rejects(execute('preflight', ['--write'], f), /requires a value/);
  await assert.rejects(execute('preflight', ['--runtime', 'absent'], f), /Unknown runtime/);
  await assert.rejects(execute('preflight', ['--format', 'yaml'], f), /Unknown preflight argument/);
  const compact = await execute('preflight', ['--summary'], f);
  assert.equal(compact.operation, 'preflight-summary');
  assert.equal(compact.status, 'NOT_VERIFIED');
  assert.equal(compact.runtimes[0].declaredPluginCount > 0, true);
  assert.equal(compact.git.changeCount, 0);
  assert.equal(JSON.stringify(compact).includes('apps/api/src/plugins/feature.ts'), false);
});

test('project-state receipt separates source-known contracts from declared ports and uninspected runtime state', async t => {
  const f = await fixture(t);
  f.config.runtimes[0].webPort = 3001;
  f.config.runtimes[0].apiPort = 4001;
  const before = tree(f.root);
  const state = await execute('preflight', ['--runtime', 'dev', '--state'], f);
  assert.equal(state.operation, 'project-state');
  assert.equal(state.scope, 'source-known');
  assert.equal(state.readOnly, true);
  assert.equal(state.promotionReady, false);
  assert.equal(state.git.workingTreeChangeCount, 0);
  assert.deepEqual(state.runtimes[0].declared.webPort, 3001);
  assert.equal(state.runtimes[0].known.coreVersion.version, '1.0.0');
  assert.ok(state.runtimes[0].known.plugins.some(plugin => plugin.id === 'feature' && plugin.dependencies.includes('ai')));
  assert.match(state.runtimes[0].known.plugins.find(plugin => plugin.id === 'feature').sourceSha256, /^[0-9a-f]{64}$/);
  assert.equal(state.runtimes[0].observed.databaseState, 'not-inspected');
  assert.equal(state.runtimes[0].projectionSummary.passed, 1);
  assert.equal(state.runtimes[0].projectionSummary.divergent, 0);
  assert.deepEqual(state.runtimes[0].projections, []);
  assert.deepEqual(tree(f.root), before);
  await assert.rejects(execute('preflight', ['--summary', '--state'], f), /either --summary or --state/);
  await assert.rejects(execute('preflight', ['--plugin-config'], f), /--plugin-config with --state/);
  await assert.rejects(execute('preflight', ['--live-plugins'], f), /--live-plugins with --state/);
});

test('OAM receipt adds scoped observations without certifying services, plugins or database', async () => {
  const state = { operation: 'project-state', limitations: ['source-state-only', 'operational-state-not-inspected'],
    runtimes: ['dev', 'prod', 'fixture', 'example-b'].map(id => ({ id, observed: { serviceHealth: 'not-inspected', livePluginState: 'not-inspected', databaseState: 'not-inspected' } })) };
  const observed = withObservabilityReceipt(state, { operation: 'observability-verify', ok: false, status: 'partial',
    verifiedAt: '2026-12-17T12:00:00.000Z', hours: 24,
    sourceStatus: { forge: 'available', workspaceNative: 'unavailable', fixtureNative: 'available', exampleBNative: 'unexpected' },
    metricSourceStatus: { forge: 'available', workspaceNative: 'unavailable', fixtureNative: 'available' } });
  assert.deepEqual(observed.runtimes.map(item => item.observed.telemetry.status), ['available', 'unavailable', 'available', 'missing']);
  assert.deepEqual(observed.runtimes.map(item => item.observed.telemetry.metricStatus), ['available', 'unavailable', 'available', 'missing']);
  assert.ok(observed.runtimes.every(item => item.observed.serviceHealth === 'not-inspected' && item.observed.databaseState === 'not-inspected'));
  assert.equal(observed.observabilityProbe.ok, false);
  assert.equal(observed.observabilityProbe.observedAt, '2026-12-17T12:00:00.000Z');
  assert.ok(observed.limitations.includes('service-plugin-and-database-health-not-verified'));
  await assert.rejects(execute('preflight', ['--observe'], { root: '/tmp', config: { runtimes: [], sharedPackages: [] } }), /--state --observe/);
});

test('local runtime evidence discharges only the observed static placeholder', () => {
  const state={status:'NOT_VERIFIED',ok:false,scope:'source-known',promotionReady:false,globalFindings:[{status:'WARN',code:'working-tree'}],
    limitations:['source-state-only','provider-health-not-verified'],runtimeHealth:{status:'aligned'},runtimes:[{id:'dev',findings:[{status:'NOT_VERIFIED',code:'live-plugin-state'}]}]};
  const observed=withOperationalVerdict(state);
  assert.equal(observed.sourceStatus,'NOT_VERIFIED');assert.equal(observed.status,'WARN');assert.equal(observed.ok,true);
  assert.equal(observed.promotionReady,false);assert.deepEqual(observed.runtimes[0].findings,[]);
  assert.ok(observed.limitations.includes('provider-health-not-verified'));
  assert.equal(withOperationalVerdict({...state,runtimeHealth:{status:'divergent'}}).status,'BLOCK');
  assert.equal(withOperationalVerdict({...state,planningMap:{status:'divergent',activeChanges:1}}).status,'BLOCK');
  assert.equal(withOperationalVerdict({...state,planningMap:{status:'unavailable'}}).status,'NOT_VERIFIED');
  assert.equal(withOperationalVerdict({...state,planningMap:{status:'aligned'}}).status,'WARN');
  assert.equal(withOperationalVerdict({...state,observabilityProbe:{ok:false}}).status,'NOT_VERIFIED');
  assert.equal(withOperationalVerdict({...state,runtimes:[{id:'dev',findings:[...state.runtimes[0].findings,{status:'NOT_VERIFIED',code:'unresolved-contract-fields'}]}]}).status,'NOT_VERIFIED');
});

test('changed plugin source propagates impact only through declared plugin dependencies', async t => {
  const f = await fixture(t);
  f.write('forge/app/apps/api/src/plugins/ai/ai.plugin.ts', "export const aiPlugin={id:'ai',version:'1.0.0',dependencies:[],capabilities:[],actions:[],description:'edited'};");
  const state = await execute('preflight', ['--state'], f);
  const impact = state.runtimes[0].pluginDependencyImpact;
  assert.deepEqual(impact.changedPlugins, ['ai']);
  assert.deepEqual(impact.affectedPlugins, ['feature']);
  assert.equal(state.runtimes[0].known.plugins.find(plugin => plugin.id === 'ai').sourceChangedInWorkingTree, true);
  assert.equal(state.runtimes[0].known.plugins.find(plugin => plugin.id === 'feature').sourceChangedInWorkingTree, false);
  assert.equal(state.runtimes[0].observed.livePluginState, 'not-inspected');
});

test('static schemas and capability references are checked without invoking plugin actions', async t => {
  const f = await fixture(t);
  const localRequire = createRequire(fileURLToPath(new URL('../../forge/app/package.json', import.meta.url)));
  const ajvRoot = dirname(localRequire.resolve('ajv/package.json'));
  f.write('forge/app/package.json', '{}');
  mkdirSync(join(f.root, 'forge/app/node_modules'), { recursive: true });
  symlinkSync(ajvRoot, join(f.root, 'forge/app/node_modules/ajv'), 'dir');
  f.write('forge/app/apps/api/src/plugins/feature.ts', `
    throw new Error('Never evaluate plugin code');
    export const featurePlugin={id:'feature',version:'1.0.0',dependencies:['ai'],capabilities:[],
      actions:[{id:'broken',requiredCapabilities:['undeclared'],inputSchema:{type:'invented'},execute:()=>{throw new Error('Never invoke')}}],
      contributions:{recordKinds:{example:{schema:{type:'invented'}}}}};`);
  const result=preflight(f);
  for (const code of ['invalid-action-schema','missing-action-capability','invalid-record-schema']) assert.ok(result.findings.some(item=>item.code===code && item.status==='BLOCK'),code);
});

test('record schema preflight accepts the Orbit Core textarea format', async t => {
  const f = await fixture(t);
  const localRequire = createRequire(fileURLToPath(new URL('../../forge/app/package.json', import.meta.url)));
  const ajvRoot = dirname(localRequire.resolve('ajv/package.json'));
  f.write('forge/app/package.json', '{}');
  mkdirSync(join(f.root, 'forge/app/node_modules'), { recursive: true });
  symlinkSync(ajvRoot, join(f.root, 'forge/app/node_modules/ajv'), 'dir');
  f.write('forge/app/apps/api/src/plugins/feature.ts', `
    export const featurePlugin={id:'feature',version:'1.0.0',dependencies:['ai'],contributions:{
      recordKinds:{note:{schema:{type:'object',properties:{body:{type:'string',format:'textarea'}}}}}
    }};`);
  const result = preflight(f);
  assert.equal(result.findings.some(item=>item.code==='invalid-record-schema' && item.kind==='note'), false);
});

test('partially unresolved nested schema is reported instead of accepted as complete', async t => {
  const f=await fixture(t);
  f.write('forge/app/apps/api/src/plugins/feature.ts', "export const featurePlugin={id:'feature',version:'1.0.0',dependencies:['ai'],actions:[{id:'dynamic',inputSchema:{type:'object',properties:unknownProperties()}}]};");
  const result=preflight(f);
  assert.ok(result.findings.some(item=>item.code==='unresolved-contract-fields' && item.fields.includes('actions.0.inputSchema.properties') && item.status==='NOT_VERIFIED'));
});
