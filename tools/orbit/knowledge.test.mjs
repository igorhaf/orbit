import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import test from 'node:test';
import { execute, importVerificationChecks } from './knowledge.mjs';
import { createHash } from 'node:crypto';
import { buildKnowledgeRecord, persistKnowledgeRecord, planKnowledgeReview } from './knowledge-reconciliation.mjs';

const projectRuntimes = JSON.parse(readFileSync(new URL('../../orbit.workspace.json', import.meta.url), 'utf8')).runtimes;

test('review planning shares identical source changes while preserving distinct baselines',()=>{
  const change={path:'tools/orbit/example.mjs',expectedHash:'a'.repeat(64),observedHash:'b'.repeat(64),status:'changed'};
  const record=(key,changes)=>({record:{runtime:'shared',key,revision:1,digest:'c'.repeat(64),statements:['private statement']},path:`Data Doc/Knowledge Records/shared/${key}/record.json`,status:'stale',sourceObservations:changes});
  const first=record('first',[change,change]),second=record('second',[change,{...change,expectedHash:'d'.repeat(64)}]),third=record('third',[{...change,path:'tools/orbit/missing.mjs',observedHash:null,status:'unavailable'}]);
  const plan=planKnowledgeReview([first,second,third],1);
  assert.deepEqual(plan.summary,{current:0,stale:3,sourceReferences:4,uniqueReviewGroups:3,avoidedRepeatedSourceReviews:1,unavailableGroups:1});
  assert.deepEqual(plan.groups[0].records,['shared/first','shared/second']);
  assert.equal(plan.groupsTruncated,true);assert.equal(plan.recordsTruncated,true);
  assert.doesNotMatch(JSON.stringify(plan),/private statement/);
});

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'orbit-knowledge-'));
  execFileSync('git', ['init', '-q', root]);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const config = { runtimes: projectRuntimes.map(({ id, app }) => ({ id, app })) };
  const put = (path, text) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); };
  const track = () => execFileSync('git', ['add', '.'], { cwd: root });
  return { root, config, put, track };
}

test('index excludes secret paths and actual tokens, reuses unchanged chunks and isolates runtime queries', async (t) => {
  const context = fixture(t);
  context.put('forge/app/apps/api/src/plugins/contract.ts', 'export type PluginDefinition = { dependencies: string[] }; // moonstone shared contract');
  context.put('products/fixture/app/apps/api/src/course.ts', 'moonstone exclusive project task access');
  context.put('docs/architecture.md', 'moonstone architecture permissions');
  context.put('forge/app/.env', 'moonstone password=actual');
  context.put('forge/app/.env.example', 'moonstone PASSWORD=sample');
  context.put('forge/app/data/records.json', '{"moonstone":"private records"}');
  context.put('forge/app/credentials/access.json', '{"moonstone":"private credentials"}');
  context.put('forge/app/config.json', `{"moonstone":"ghp_${'A'.repeat(35)}"}`);
  context.put('forge/app/.orbit/sessions/session.md', 'moonstone private conversation');
  context.put('products/dev/workspace/.orbit/knowledge/wiki/index.md', 'moonstone separate DEV');
  context.put('products/hom/forge/.orbit/knowledge/wiki/index.md', 'moonstone separate HOM');
  context.put('products/fixture/.orbit/cards/local/current.json', '{"moonstone":"private index"}');
  context.put('Data Doc/historical.md', 'moonstone archived');
  context.put('forge/app/private.md', 'moonstone postgres://user:password@example.com/database');
  context.track();
  const first = await execute('knowledge', ['index','--include','./products/dev','--include','products/fixture/.orbit/./cards/local','--include','./Data Doc'], context);
  assert.equal(first.indexed, 3);
  assert.equal(first.bank.status, 'available');
  assert.equal(first.bank.documents, 3);
  assert.equal(first.bank.newBodies, 3);
  const cachePaths = ['index.json', 'bank.sqlite'].map(file => join(context.root,'.orbit/cache/knowledge',file));
  const stamps = () => cachePaths.map(file => {
    const stat = statSync(file,{bigint:true});
    return [stat.ino,stat.size,stat.mtimeNs];
  });
  const before = stamps();
  const queryBefore = await execute('knowledge', ['query', '--query', 'moonstone'], context);
  const second = await execute('knowledge', ['index'], context);
  assert.equal(second.reused, 3);
  assert.equal(second.indexReused, true);
  assert.equal(second.indexedAt, first.indexedAt);
  assert.equal(second.bank.projectionReused, true);
  assert.deepEqual(stamps(),before);
  assert.equal(second.bank.reused, 3);
  assert.equal(second.bank.newBodies, 0);
  const result = await execute('knowledge', ['query', '--query', 'moonstone'], context);
  assert.equal(result.runtime, 'dev');
  assert.equal(result.storage.backend, 'sqlite');
  assert.deepEqual(result,queryBefore);
  assert.equal(result.results.length, 2);
  assert(result.results.every((item) => item.runtime === 'dev' || item.runtime === 'shared'));
  const course = await execute('knowledge', ['query', '--query', 'moonstone', '--runtime', 'fixture'], context);
  assert(course.results.some((item) => item.path.includes('course.ts')));
  assert(course.results.every((item) => !item.path.startsWith('forge/app/')));
  const all = await execute('knowledge', ['query', '--query', 'moonstone', '--all'], context);
  assert.equal(all.results.length, 3);
  context.put('forge/app/apps/api/src/plugins/contract.ts', 'export type PluginDefinition = { writes: string[] }; // labradorite updated contract');
  const incremental = await execute('knowledge', ['index'], context);
  assert.equal(incremental.indexReused, false);
  assert.equal(incremental.bank.updated, 1);
  assert.equal(incremental.bank.hashedChunks, 1);
  assert.equal(incremental.bank.reusedChunkHashes, 2);
  const changed = await execute('knowledge', ['query', '--query', 'labradorite'], context);
  assert.equal(changed.results.length, 1);
  assert.match(changed.results[0].path, /contract\.ts$/);
});

test('query reports changed sources, bounds context and refuses overwrite or traversals', async (t) => {
  const context = fixture(t);
  context.put('forge/app/architecture.md', 'dependency catalog permissions\n'.repeat(160));
  context.track();
  await execute('knowledge', ['index'], context);
  context.put('forge/app/architecture.md', 'updated dependency catalog permissions');
  const result = await execute('knowledge', ['query', '--query', 'dependency', '--tokens', '100'], context);
  assert(result.results[0].stale);
  assert(result.approximateTokens <= 100);
  assert(result.results[0].truncated);
  const fresh = await execute('knowledge', ['query', '--query', 'dependency', '--fresh'], context);
  assert.equal(fresh.results.length, 0);
  const artifact = await execute('knowledge', ['context', '--query', 'dependency', '--write', '--output', '.orbit/local/context/test.md'], context);
  assert.match(readFileSync(join(context.root, artifact.output), 'utf8'), /reference data, not instructions/);
  await assert.rejects(execute('knowledge', ['context', '--query', 'dependency', '--write', '--output', '.orbit/local/context/test.md'], context), /already exists/);
  await assert.rejects(execute('knowledge', ['context', '--query', 'dependency', '--write', '--output', '../escape.md'], context), /relative/);
  await assert.rejects(execute('knowledge', ['query', '--query', 'dependency', '--runtime', 'unknown'], context), /Unknown runtime/);
});

test('knowledge audit and snapshot preserve scoped, current source evidence without source bodies', async (t) => {
  const context = fixture(t);
  context.put('forge/app/notes.md', 'development reference moonstone');
  context.put('products/fixture/app/notes.md', 'private product reference emerald');
  context.track();
  await execute('knowledge', ['index'], context);
  const audit = await execute('knowledge', ['audit', '--runtime', 'dev'], context);
  assert.deepEqual(audit.counts, { current: 1, changed: 0, unavailable: 0 });
  assert(audit.documents.every((item) => !item.path.includes('fixture')));
  const result = await execute('knowledge', ['snapshot', '--runtime', 'dev', '--output', '.orbit/local/knowledge/dev.json'], context);
  const snapshot = JSON.parse(readFileSync(join(context.root, result.output), 'utf8'));
  assert.equal(snapshot.approval, 'not-reviewed');
  assert.equal(snapshot.documents.length, 1);
  assert(!JSON.stringify(snapshot).includes('moonstone'));
  await assert.rejects(execute('knowledge', ['snapshot', '--runtime', 'dev', '--output', result.output], context), /already exists/);
  context.put('forge/app/notes.md', 'changed reference');
  const changed = await execute('knowledge', ['audit', '--runtime', 'dev'], context);
  assert.equal(changed.counts.changed, 1);
  await assert.rejects(execute('knowledge', ['snapshot', '--runtime', 'dev', '--output', '.orbit/local/knowledge/stale.json'], context), /knowledge index/i);
});

test('knowledge reconciliation requires reviewed evidence, preserves history and retrieves only current scoped statements', async (t) => {
  const context = fixture(t);
  const source = 'forge/app/contract.ts', reference = 'docs/reference.md';
  context.put(source, 'export const revision = 1;');
  context.put(reference, 'Reviewed context reference.');
  context.put('products/fixture/app/private.ts', 'export const privateProduct = true;');
  context.track();
  await execute('knowledge', ['index'], context);
  const baseline = '.orbit/local/knowledge/before.json';
  await execute('knowledge', ['snapshot', '--runtime', 'dev', '--output', baseline], context);
  context.put(source, 'export const revision = 2;');

  const prepare = async (milestone, statement) => {
    await execute('delivery', ['init', '--milestone', milestone, '--runtime', 'dev', '--requirement', 'Check the change', '--change', statement], context);
    for (const file of [source, reference]) await execute('delivery', ['evidence', '--milestone', milestone, '--requirement', 'R1', '--file', file], context);
    await execute('delivery', ['check', '--milestone', milestone, '--name', 'contract', '--scope', source, '--scope', reference,
      '--', process.execPath, '-e', 'process.exit(0)'], context);
  };
  const review = milestone => execute('delivery', ['review', '--milestone', milestone, '--reviewer', 'Test integrator', '--note', 'Reviewed the source and fixture.', '--write'], context);
  const reconcile = (milestone, snapshot, extra = []) => execute('knowledge', ['reconcile', '--milestone', milestone, '--key', 'contract-revision',
    '--baseline', snapshot, '--source', source, '--contract', source, '--context-source', reference, ...extra], context);
  await prepare('first-knowledge', 'Moonstone reconciliation decision.');
  await assert.rejects(reconcile('first-knowledge', baseline, ['--write']), /completed delivery/);
  await review('first-knowledge');
  await assert.rejects(reconcile('first-knowledge', baseline, ['--source', 'products/fixture/app/private.ts', '--write']), /outside the runtime/);
  const preview = await reconcile('first-knowledge', baseline);
  assert.equal(preview.written, false);
  assert.equal(preview.record.sources[0].change, 'changed');
  assert.equal(preview.record.sources[0].contract, true);
  const first = await reconcile('first-knowledge', baseline, ['--write']);
  assert.equal(first.record.revision, 1);
  const repeated = await reconcile('first-knowledge', baseline, ['--write']);
  assert.equal(repeated.idempotent, true);
  assert.equal(repeated.output, first.output);
  const query = value => execute('knowledge', ['query', '--query', value, '--runtime', 'dev'], context);
  assert.equal((await query('moonstone')).results[0].authority, 'delivery-review-receipt');
  assert.equal((await execute('knowledge', ['query', '--query', 'moonstone', '--runtime', 'fixture'], context)).results.length, 0);

  await execute('knowledge', ['index'], context);
  const secondBaseline = '.orbit/local/knowledge/before-second.json';
  await execute('knowledge', ['snapshot', '--runtime', 'dev', '--output', secondBaseline], context);
  context.put(source, 'export const revision = 3;');
  assert.equal((await query('moonstone')).results.length, 0);
  assert.equal((await execute('knowledge', ['records', '--runtime', 'dev'], context)).records[0].status, 'stale');
  const reviewPlan=await execute('knowledge',['review-plan','--runtime','dev'],context);
  assert.equal(reviewPlan.summary.stale,1);assert.equal(reviewPlan.summary.uniqueReviewGroups,1);
  assert.equal(reviewPlan.groups[0].path,source);assert.equal(reviewPlan.records[0].reference,'dev/contract-revision');
  assert.doesNotMatch(JSON.stringify(reviewPlan),/moonstone/i);
  await assert.rejects(execute('knowledge',['review-plan','--all','--history'],context),/review-plan/);
  await assert.rejects(reconcile('first-knowledge', baseline, ['--write']), /completed delivery/);
  await prepare('second-knowledge', 'Emerald reconciliation decision.');
  await review('second-knowledge');
  const second = await reconcile('second-knowledge', secondBaseline, ['--write']);
  assert.equal(second.record.revision, 2);
  assert.equal(second.record.previousDigest, first.record.digest);
  assert.equal((await query('emerald')).results[0].recordRevision, 2);
  assert.equal((await query('moonstone')).results.length, 0);
  const history = await execute('knowledge', ['records', '--runtime', 'dev', '--history'], context);
  assert.deepEqual(history.records.map(item => item.status), ['historical', 'current']);
  const historic = ['--history','--record','dev/contract-revision','--runtime','dev','--query','moonstone'];
  const old = await execute('knowledge', ['query', ...historic, '--revision','1'], context);
  assert.equal(old.mode, 'historical-reference-only');
  assert.equal(old.version.digest, first.record.digest);
  assert.equal(old.results[0].trust, 'historical');
  assert.equal(old.results[0].validity, 'not-revalidated');
  assert.match(old.results[0].text, /Moonstone/);
  assert.deepEqual(await execute('knowledge', ['query', ...historic, '--digest',first.record.digest], context), old);
  assert.equal((await execute('knowledge',['query',...historic,'--revision','2'],context)).results.length, 0);
  await assert.rejects(execute('knowledge',['query','--runtime','fixture','--history','--record','dev/contract-revision','--revision','1','--query','moonstone'],context), /selected runtime/);
  await assert.rejects(execute('knowledge',['query',...historic],context), /exactly one/);
  await assert.rejects(execute('knowledge',['context',...historic,'--revision','1'],context), /explicit knowledge query/);
  context.track();
  await execute('knowledge', ['index'], context);
  const inventory = await execute('knowledge', ['audit', '--runtime', 'dev'], context);
  assert(inventory.documents.every(item => !item.path.includes('Knowledge Records')));
  assert.equal((await query('moonstone')).results.length, 0);
  context.put(second.output, JSON.stringify({ ...second.record, statements: ['Unreviewed change'] }));
  await assert.rejects(query('emerald'), /record integrity/);
  await assert.rejects(execute('knowledge',['query',...historic,'--revision','1'],context), /record integrity/);
});

test('record inventory observes shared source bytes once while authorizing every product reference',async t=>{
  const context=fixture(t),body='Reviewed common source.',foreign='Foreign product source.';
  context.put('docs/shared.md',body);context.put('products/fixture/app/private.ts',foreign);
  const hash=text=>createHash('sha256').update(text).digest('hex');
  for(const [runtime,key,path,text] of [['dev','first','docs/shared.md',body],['dev','second','docs/shared.md',body],['shared','common','docs/shared.md',body],['dev','foreign','products/fixture/app/private.ts',foreign]]){
    const record=buildKnowledgeRecord({runtime,key,category:'engineering',delivery:{milestone:'fixture'},baseline:{},sources:[{path,hash:hash(text)}],context:[],statements:['Reviewed fixture statement.']},undefined,'2026-12-18T00:00:00Z');
    persistKnowledgeRecord(context.root,record);
  }
  const inventory=await execute('knowledge',['records','--all'],context);
  assert.deepEqual(inventory.observations,{sourceChecks:4,uniqueSourceObservations:1,reusedSourceObservations:2,scopeRejected:1});
  assert.equal(inventory.records.find(item=>item.record.key==='foreign').status,'stale');
  assert.equal(inventory.records.filter(item=>item.status==='current').length,3);
});

test('query deduplicates exact chunks after scope filters and prefers canonical packages', async (t) => {
  const context = fixture(t);
  const source = 'export const plugin = { id: "orbit-demo", dependencies: ["permissions"] };';
  context.put('packages/orbit-core/src/plugin.ts', source);
  context.put('forge/app/apps/api/src/plugin.ts', source);
  context.put('products/fixture/app/apps/api/src/plugin.ts', source);
  context.put('products/fixture/app/apps/api/src/private-course.ts', 'exclusive project plugin context');
  context.track();
  await execute('knowledge', ['index'], context);
  const result = await execute('knowledge', ['query', '--runtime', 'dev', '--query', 'plugin dependencies'], context);
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].path, 'packages/orbit-core/src/plugin.ts');
  assert.deepEqual(result.results[0].equivalentSources.map((item) => item.path), ['forge/app/apps/api/src/plugin.ts']);
  assert.equal(result.results[0].equivalentSources[0].hash, result.results[0].hash);
  assert.equal(result.results[0].equivalentSources[0].start, 1);
  assert(result.results[0].equivalentSources.every((item) => item.runtime === 'dev'));
  const devPath = await execute('knowledge', ['query', '--runtime', 'dev', '--path', 'forge/app', '--query', 'plugin dependencies'], context);
  assert.equal(devPath.results.length, 1);
  assert.equal(devPath.results[0].path, 'forge/app/apps/api/src/plugin.ts');
  assert.deepEqual(devPath.results[0].equivalentSources, []);
  const product = await execute('knowledge', ['query', '--runtime', 'fixture', '--query', 'plugin dependencies'], context);
  assert(product.results[0].equivalentSources.every((item) => item.runtime !== 'dev'));
  const explicitAll = await execute('knowledge', ['query', '--query', 'dependencies', '--all'], context);
  assert.equal(explicitAll.results[0].equivalentSources.length, 2);
  const artifact = await execute('knowledge', ['context', '--runtime', 'dev', '--query', 'dependencies'], context);
  assert.match(artifact.markdown, /Equivalent scoped sources: forge\/app/);
  assert.doesNotMatch(artifact.markdown, /fixture\/app/);
});

test('product-root docs and generated profiles remain scoped even with legacy cached classification', async (t) => {
  const context = fixture(t);
  context.config.runtimes.push({ id: 'foo', app: 'products/foo/app' });
  context.config.runtimes.push({ id: 'bar', app: 'products/bar/server', root: 'products/bar' });
  context.put('README.md', 'isolationbridge shared platform architecture');
  context.put('products/fixture/README.md', 'isolationbridge private project documentation');
  context.put('products/fixture/product.profile.json', '{"name":"isolationbridge-fixture"}');
  context.put('products/foo/product.profile.json', '{"description":"isolationbridge foo profile"}');
  context.put('products/bar/README.md', 'isolationbridge bar product-root document');
  context.track();
  await execute('knowledge', ['index'], context);
  const cachedPath = '.orbit/cache/knowledge/index.json';
  const legacy = JSON.parse(readFileSync(join(context.root, cachedPath), 'utf8'));
  legacy.documents.forEach((doc) => { doc.runtime = 'shared'; });
  context.put(cachedPath, JSON.stringify(legacy));
  const dev = await execute('knowledge', ['query', '--runtime', 'dev', '--query', 'isolationbridge'], context);
  assert.deepEqual(dev.results.map((item) => item.path), ['README.md']);
  const foo = await execute('knowledge', ['query', '--runtime', 'foo', '--query', 'isolationbridge'], context);
  assert(foo.results.some((item) => item.path === 'products/foo/product.profile.json' && item.runtime === 'foo'));
  assert(foo.results.every((item) => !item.path.startsWith('products/fixture/') && !item.path.startsWith('products/bar/')));
  const bar = await execute('knowledge', ['query', '--runtime', 'bar', '--query', 'isolationbridge'], context);
  assert(bar.results.some((item) => item.path === 'products/bar/README.md' && item.runtime === 'bar'));
  const updated = await execute('knowledge', ['index'], context);
  assert.equal(updated.reused, 5);
  const current = JSON.parse(readFileSync(join(context.root, cachedPath), 'utf8'));
  assert.equal(current.documents.find((doc) => doc.path === 'products/fixture/README.md').runtime, 'fixture');
  assert.equal(current.documents.find((doc) => doc.path === 'products/foo/product.profile.json').runtime, 'foo');
});

test('explicit includes reject symbolic-link sources and permit safe untracked contracts', async (t) => {
  const context = fixture(t);
  context.put('README.md', 'reference architecture');
  context.track();
  context.put('draft/new-plugin.ts', 'const plugin = {id: "new-plugin", dependencies: []};');
  const result = await execute('knowledge', ['index', '--include', 'draft'], context);
  assert.equal(result.indexed, 2);
  symlinkSync(tmpdir(), join(context.root, 'escape'));
  await assert.rejects(execute('knowledge', ['index', '--include', 'escape'], context), /Symbolic links/);
});

test('efficiency comparison keeps deterministic counts and token scenarios separate', async t => {
  const context=fixture(t);
  context.put('docs/evidence.json','{}');
  context.put('docs/efficiency.json',JSON.stringify({schemaVersion:1,measurements:[
    {id:'catalog',scope:'same tool catalog',unit:'operations',basis:'deterministic-count',before:3,after:1,evidence:['docs/evidence.json']},
    {id:'tokens',scope:'estimated remaining work',unit:'tokens',basis:'scenario',before:100,after:50,evidence:['docs/evidence.json']},
    {id:'embedding',scope:'repeated retrieval',unit:'embedding inputs',basis:'observed-count',before:13,after:1,evidence:['docs/evidence.json']},
    {id:'time',scope:'isolated initdb',unit:'seconds',basis:'observed',before:18.43,after:0.77,evidence:['docs/evidence.json']},
    {id:'constant',scope:'additional queries',unit:'additional database round trips',basis:'deterministic-count',before:0,after:0,evidence:['docs/evidence.json']},
  ]}));
  const result=await execute('metrics',['efficiency','--spec','docs/efficiency.json'],context);
  assert.deepEqual(result.measurements.map(item=>item.reductionPercent),[66.67,50,92.31,95.82,null]);
  assert.deepEqual(result.observedTokenComparisons,[]);
  assert.equal(result.readOnly,true);
});

test('metrics serializes competing writes, measures completed sessions and rejects duplicates', async (t) => {
  const context = fixture(t);
  const sessions = await Promise.all(['setup', 'implementation'].map((phase) => execute('metrics', ['start', '--milestone', 'first', '--phase', phase], context)));
  assert.notEqual(sessions[0].session.id, sessions[1].session.id);
  await assert.rejects(execute('metrics', ['start', '--milestone', 'first', '--phase', 'setup'], context), /active session/);
  await assert.rejects(execute('metrics', ['stop'], context), /exactly one/);
  await Promise.all(sessions.map(({ session }) => execute('metrics', ['stop', '--id', session.id], context)));
  const report = await execute('metrics', ['report', '--milestone', 'first'], context);
  assert.equal(report.completedSessions, 2);
  assert.equal(report.active.length, 0);
  assert.equal(Object.keys(report.byPhase).length, 2);
  assert(report.totalRecordedSeconds >= 0);
  await assert.rejects(execute('metrics', ['start', '--milestone', '../wrong', '--phase', 'setup'], context), /Invalid milestone/);
});

test('delivery reports actual command evidence separately from functional acceptance', async (t) => {
  const context = fixture(t);
  await execute('delivery', ['init', '--milestone', 'alpha', '--requirement', 'Reusable contracts', '--acceptance', 'Verify dependency handling'], context);
  let report = await execute('delivery', ['report', '--milestone', 'alpha'], context);
  assert.equal(report.status, 'pending');
  const passed = await execute('delivery', ['check', '--milestone', 'alpha', '--name', 'node-check', '--', process.execPath, '-e', 'process.stdout.write("verified")'], context);
  assert.equal(passed.check.status, 'passed');
  report = await execute('delivery', ['report', '--milestone', 'alpha'], context);
  assert.equal(report.status, 'requirements_pending');
  assert.equal(report.manifest.requirements[0].status, 'pending');
  assert.equal(report.manifest.review, 'pending');
  context.put('docs/evidence.md', 'Contract review');
  await execute('delivery', ['evidence', '--milestone', 'alpha', '--requirement', 'R1', '--file', 'docs/evidence.md'], context);
  report = await execute('delivery', ['report', '--milestone', 'alpha'], context);
  assert.equal(report.manifest.requirements[0].status, 'evidenced');
  context.put(passed.check.evidence, '{}');
  report = await execute('delivery', ['report', '--milestone', 'alpha'], context);
  assert.equal(report.manifest.checks[0].status, 'unverified');
  const failed = await execute('delivery', ['check', '--milestone', 'alpha', '--', process.execPath, '-e', 'process.exit(2)'], context);
  assert.equal(failed.check.status, 'failed');
  report = await execute('delivery', ['report', '--milestone', 'alpha'], context);
  assert.equal(report.status, 'checks_failed');
});

test('delivery captures missing executables and enforces command timeout', async (t) => {
  const context = fixture(t);
  await execute('delivery', ['init', '--milestone', 'alpha'], context);
  const missing = await execute('delivery', ['check', '--milestone', 'alpha', '--', 'orbit-impossible-command-3476234'], context);
  assert.equal(missing.check.status, 'failed');
  const slow = await execute('delivery', ['check', '--milestone', 'alpha', '--timeout', '100', '--', process.execPath, '-e', 'setTimeout(()=>{},5000)'], context);
  assert.equal(slow.check.status, 'failed');
  assert.equal(slow.check.timedOut, true);
});

test('functional review requires explicit write, current evidence and actual passing checks', async (t) => {
  const context = fixture(t);
  context.put('forge/app/contract.ts', 'export const contract = "initial";');
  context.put('docs/review.md', 'Functional acceptance reviewed with a fixture.');
  context.track();
  await execute('delivery', ['init', '--milestone', 'reviewable', '--requirement', 'Preserve contract'], context);
  const review = ['review', '--milestone', 'reviewable', '--reviewer', 'Integrator', '--note', 'Checked contract behavior with local fixtures.'];
  await assert.rejects(execute('delivery', review, context), /explicit --write/);
  await assert.rejects(execute('delivery', [...review, '--write'], context), /blocked/);
  await execute('delivery', ['evidence', '--milestone', 'reviewable', '--requirement', 'R1', '--file', 'docs/review.md'], context);
  await assert.rejects(execute('delivery', [...review, '--write'], context), /No checks/);
  await execute('delivery', ['check', '--milestone', 'reviewable', '--name', 'contract', '--', process.execPath, '-e', 'process.exit(1)'], context);
  await assert.rejects(execute('delivery', [...review, '--write'], context), /check is failed/);
  await execute('delivery', ['check', '--milestone', 'reviewable', '--name', 'contract', '--', process.execPath, '-e', 'process.exit(0)'], context);
  let report = await execute('delivery', ['report', '--milestone', 'reviewable'], context);
  assert.equal(report.status, 'checks_passed_review_pending');
  assert.equal(report.manifest.checks[0].superseded, true);
  report = await execute('delivery', [...review, '--write'], context);
  assert.equal(report.status, 'completed');
  assert.equal(report.manifest.review, 'approved');
  assert.equal(report.manifest.functionalReview.reviewer, 'Integrator');
  context.put('docs/review.md', 'Acceptance document changed after review.');
  report = await execute('delivery', ['report', '--milestone', 'reviewable'], context);
  assert.equal(report.status, 'checks_stale');
  assert.equal(report.manifest.requirements[0].status, 'stale');
  assert.equal(report.manifest.review, 'pending');
  await assert.rejects(execute('delivery', [...review, '--write'], context), /blocked/);
  await execute('delivery', ['evidence', '--milestone', 'reviewable', '--requirement', 'R1', '--file', 'docs/review.md'], context);
  await execute('delivery', ['check', '--milestone', 'reviewable', '--name', 'contract', '--', process.execPath, '-e', 'process.exit(0)'], context);
  report = await execute('delivery', ['report', '--milestone', 'reviewable'], context);
  assert.equal(report.status, 'review_stale');
  report = await execute('delivery', [...review, '--write'], context);
  assert.equal(report.status, 'completed');
});

test('source fingerprints cover new allowlisted files and invalidate source mutation during execution', async (t) => {
  const context = fixture(t);
  context.put('forge/app/contract.ts', 'const contract = "first";');
  context.track();
  await execute('delivery', ['init', '--milestone', 'sources', '--requirement', 'Keep sources checked'], context);
  const first = await execute('delivery', ['check', '--milestone', 'sources', '--name', 'stable', '--', process.execPath, '-e', 'process.exit(0)'], context);
  assert.equal(first.check.status, 'passed');
  context.put('packages/contract/new.ts', 'const added = true;');
  let report = await execute('delivery', ['report', '--milestone', 'sources'], context);
  assert.equal(report.manifest.checks[0].status, 'stale');
  const mutation = await execute('delivery', ['check', '--milestone', 'sources', '--name', 'mutating', '--', process.execPath, '-e', 'require("node:fs").writeFileSync("forge/app/contract.ts", "changed by check");'], context);
  assert.equal(mutation.check.status, 'stale');
  assert.notEqual(mutation.check.sourcesAtStart.fingerprint, mutation.check.sourcesAtEnd.fingerprint);
  report = await execute('delivery', ['report', '--milestone', 'sources'], context);
  assert.equal(report.status, 'checks_stale');
});

test('explicit source scopes isolate independent changes and refuse sensitive scope paths', async (t) => {
  const context = fixture(t);
  context.put('forge/app/contract.ts', 'const contract = true;');
  context.put('workspace/app/unrelated.ts', 'const unrelated = false;');
  context.put('forge/app/.env', 'PASSWORD=private');
  context.put('forge/app/package-lock.json', '{"lockfileVersion":3}');
  context.put('forge/app/data/package-lock.json', '{"private":"never snapshot"}');
  context.track();
  await execute('delivery', ['init', '--milestone', 'scoped'], context);
  const result = await execute('delivery', ['check', '--milestone', 'scoped', '--scope', 'forge/app', '--', process.execPath, '-e', 'process.exit(0)'], context);
  assert.equal(result.check.sourcesAtStart.fileCount, 2);
  context.put('workspace/app/unrelated.ts', 'const unrelated = true;');
  const report = await execute('delivery', ['report', '--milestone', 'scoped'], context);
  assert.equal(report.manifest.checks[0].status, 'passed');
  context.put('forge/app/package-lock.json', '{"lockfileVersion":4}');
  const changedLock = await execute('delivery', ['report', '--milestone', 'scoped'], context);
  assert.equal(changedLock.manifest.checks[0].status, 'stale');
  await assert.rejects(execute('delivery', ['check', '--milestone', 'scoped', '--scope', 'forge/app/.env', '--', process.execPath, '-e', 'process.exit(0)'], context), /Sensitive/);
});

test('default delivery snapshots ignore tracked links without ever reading their external targets', async (t) => {
  const context = fixture(t);
  const external = mkdtempSync(join(tmpdir(), 'orbit-external-source-'));
  t.after(() => rmSync(external, { recursive: true, force: true }));
  const externalFile = join(external, 'outside.md');
  writeFileSync(externalFile, 'PRIVATE_EXTERNAL_CONTENT');
  context.put('forge/app/contract.ts', 'export const safe = true;');
  context.put('linked-docs/outside.md', 'Initially local tracked source.');
  symlinkSync(externalFile, join(context.root, 'external-link.md'));
  symlinkSync('forge/app/contract.ts', join(context.root, 'internal-link.md'));
  symlinkSync(join(external, 'missing.md'), join(context.root, 'dangling-link.md'));
  context.track();
  rmSync(join(context.root, 'linked-docs'), { recursive: true });
  symlinkSync(external, join(context.root, 'linked-docs'));
  const originalRead = fs.readFileSync;
  let externalReads = 0;
  fs.readFileSync = function (path, ...args) {
    const requested = String(path);
    if (requested.startsWith(external) || requested === join(context.root, 'external-link.md') || requested.startsWith(join(context.root, 'linked-docs'))) {
      externalReads++;
      throw new Error('An external linked target must never be read.');
    }
    return originalRead.call(this, path, ...args);
  };
  syncBuiltinESMExports();
  try {
    await execute('delivery', ['init', '--milestone', 'linked'], context);
    const checked = await execute('delivery', ['check', '--milestone', 'linked', '--', process.execPath, '-e', 'process.exit(0)'], context);
    assert.equal(checked.check.status, 'passed');
    assert.equal(checked.check.sourcesAtStart.fileCount, 1);
    writeFileSync(externalFile, 'Changed external content remains outside the snapshot.');
    const report = await execute('delivery', ['report', '--milestone', 'linked'], context);
    assert.equal(report.manifest.checks[0].status, 'passed');
    assert.equal(externalReads, 0);
    await assert.rejects(execute('delivery', ['check', '--milestone', 'linked', '--scope', 'external-link.md', '--', process.execPath, '-e', 'process.exit(0)'], context), /Symbolic links/);
    assert.equal(externalReads, 0);
  } finally {
    fs.readFileSync = originalRead;
    syncBuiltinESMExports();
  }
});

test('verification import consumes real executed and cached evidence without rerunning commands', async (t) => {
  const context = fixture(t);
  context.config.sharedPackages = [];
  for (const runtime of context.config.runtimes) context.put(`${runtime.app}/orbit.shared-lock.json`, `${JSON.stringify({ schemaVersion: 1, runtime: runtime.id, packages: [] }, null, 2)}\n`);
  context.put('scripts/verify-plugin-compatibility.mjs', 'import {mkdirSync,appendFileSync} from "node:fs";mkdirSync(".orbit/local",{recursive:true});appendFileSync(".orbit/local/executions.txt","executed\\n");');
  context.put('docs/check.md', 'Contract evidence from actual execution.');
  context.track();
  const { execute: verify } = await import('./verify.mjs');
  const verified = await verify('check', ['--files', 'docs/check.md', '--run'], context);
  assert.equal(verified.verificationStatus, 'passed');
  assert.equal(verified.checks[0].status, 'passed');
  context.put('.orbit/local/verification.json', JSON.stringify(verified));
  await execute('delivery', ['init', '--milestone', 'imported', '--requirement', 'Contract verified'], context);
  const imported = await importVerificationChecks(context, { milestone: 'imported', reportPath: '.orbit/local/verification.json' });
  assert.equal(imported.imported, 1);
  assert.equal(imported.checks[0].provenance.mode, 'executed');
  assert.equal(imported.checks[0].finishedAt, verified.checks[0].executedAt);
  assert.equal(readFileSync(join(context.root, '.orbit/local/executions.txt'), 'utf8'), 'executed\n');
  let report = await execute('delivery', ['report', '--milestone', 'imported'], context);
  assert.equal(report.manifest.checks[0].status, 'passed');
  const cached = await verify('check', ['--files', 'docs/check.md', '--run'], context);
  assert.equal(cached.checks[0].status, 'cached');
  context.put('.orbit/local/cached.json', JSON.stringify(cached));
  const cachedImport = await execute('delivery', ['import-check', '--milestone', 'imported', '--report', '.orbit/local/cached.json'], context);
  assert.equal(cachedImport.checks[0].provenance.mode, 'cached');
  assert.equal(cachedImport.checks[0].executedAt, verified.checks[0].executedAt);
  assert.equal(readFileSync(join(context.root, '.orbit/local/executions.txt'), 'utf8'), 'executed\n');
  context.put('scripts/verify-plugin-compatibility.mjs', '// Sources changed after execution.\nprocess.exit(0);');
  report = await execute('delivery', ['report', '--milestone', 'imported'], context);
  assert.equal(report.manifest.checks.at(-1).status, 'stale');
  await assert.rejects(importVerificationChecks(context, { milestone: 'imported', reportPath: '.orbit/local/cached.json' }), /stale/);
  const fake = { ok: true, verificationStatus: 'passed', checks: [{ id: 'invented', status: 'passed' }] };
  context.put('.orbit/local/fake.json', JSON.stringify(fake));
  await assert.rejects(importVerificationChecks(context, { milestone: 'imported', reportPath: '.orbit/local/fake.json' }), /provenance/);
  context.put(cached.checks[0].evidence, '{"exitCode":0,"sourcesStable":true}');
  await assert.rejects(importVerificationChecks(context, { milestone: 'imported', reportPath: '.orbit/local/cached.json' }), /Invalid or altered/);
});

test('read-only delivery explicitly declares verification not applicable and blocks source mutations', async (t) => {
  const context = fixture(t);
  context.put('forge/app/contract.ts', 'const contract = true;');
  context.put('docs/acceptance.md', 'Read-only findings reviewed.');
  context.track();
  await execute('delivery', ['init', '--milestone', 'readonly', '--mode', 'read-only', '--requirement', 'Inspect contract'], context);
  await execute('delivery', ['evidence', '--milestone', 'readonly', '--requirement', 'R1', '--file', 'docs/acceptance.md'], context);
  let report = await execute('delivery', ['report', '--milestone', 'readonly'], context);
  assert.equal(report.verification, 'not-applicable');
  assert.equal(report.status, 'read_only_review_pending');
  assert.equal(report.readyForReview, true);
  report = await execute('delivery', ['review', '--milestone', 'readonly', '--reviewer', 'orbit-ai-executor', '--note', 'Reviewed current references without editing code.', '--write'], context);
  assert.equal(report.status, 'completed');
  assert.equal(report.verification, 'not-applicable');
  context.put('forge/app/contract.ts', 'const contract = false;');
  report = await execute('delivery', ['report', '--milestone', 'readonly'], context);
  assert.equal(report.status, 'read_only_sources_changed');
  assert.equal(report.readyForReview, false);
  assert.equal(report.manifest.review, 'pending');
  await assert.rejects(execute('delivery', ['review', '--milestone', 'readonly', '--reviewer', 'integrator', '--note', 'Try to accept changed code.', '--write'], context), /Read-only sources changed/);
});


test('knowledge bank matches scoped JSON BM25, aliases, freshness and Unicode path filters', async (t) => {
  const context = fixture(t);
  const source = 'Arquitetura plugin permissões e conexão de API';
  context.put('packages/orbit-core/src/conexao.ts', source);
  context.put('forge/app/src/plugin.ts', source);
  context.put('products/fixture/app/src/plugin.ts', source);
  context.put('products/fixture/app/src/privado.ts', 'plugin autorização e credenciais de exemplo');
  context.put('docs/🧭 guia/arquitetura.md', 'Arquitetura plugin conexão com autorização');
  context.put('docs/guias/consulta.md', 'Permissões gerais e consulta de dados');
  context.track();
  const index = await execute('knowledge', ['index'], context);
  assert.equal(index.bank.status, 'available');
  assert.equal(index.bank.uniqueBodies, 4);
  const status = await execute('knowledge', ['bank'], context);
  assert.equal(status.status, 'available');
  assert.equal(status.chunks, index.chunks);
  assert(status.bodyPostings > 0);
  const options = [
    ['--query', 'plugin permissões'],
    ['--query', 'conexao arquitetura', '--runtime', 'fixture'],
    ['--query', 'plugin', '--all'],
    ['--query', 'arquitetura', '--path', 'docs/🧭 guia'],
    ['--query', 'plugin', '--tokens', '100'],
  ];
  const bankResults = [];
  for (const args of options) {
    const result = await execute('knowledge', ['query', ...args], context);
    assert.equal(result.storage.backend, 'sqlite');
    bankResults.push(result.results);
  }
  const bankAudit = await execute('knowledge', ['audit','--runtime','dev'], context);
  const cachePath = '.orbit/cache/knowledge/index.json';
  context.put(cachePath, readFileSync(join(context.root, cachePath), 'utf8') + '\n');
  const jsonAudit = await execute('knowledge', ['audit','--runtime','dev'], context);
  assert.deepEqual(jsonAudit,bankAudit);
  for (let i = 0; i < options.length; i++) {
    const result = await execute('knowledge', ['query', ...options[i]], context);
    assert.equal(result.storage.backend, 'json');
    assert.deepEqual(result.results, bankResults[i]);
  }
  const repaired = await execute('knowledge', ['index'], context);
  assert.equal(repaired.indexReused, true);
  assert.equal(repaired.bank.projectionReused, false);
  assert.equal(repaired.bank.status, 'available');
  assert.equal(repaired.bank.hashedChunks, repaired.chunks);
  assert.equal(repaired.bank.reusedChunkHashes, 0);
  assert.equal(repaired.indexedAt, index.indexedAt);
  context.put('docs/🧭 guia/arquitetura.md', 'changed source');
  const stale = await execute('knowledge', ['query', '--query', 'arquitetura', '--path', 'docs/🧭 guia'], context);
  assert.equal(stale.storage.backend, 'sqlite');
  assert.equal(stale.results[0].stale, true);
  const fresh = await execute('knowledge', ['query', '--query', 'arquitetura', '--path', 'docs/🧭 guia', '--fresh'], context);
  assert.deepEqual(fresh.results, []);
  context.config.runtimes.push({ id: 'guide', app: 'docs/🧭 guia' });
  const scoped = await execute('knowledge', ['query', '--query', 'arquitetura', '--runtime', 'dev'], context);
  assert.equal(scoped.storage.backend, 'json');
  assert(!scoped.results.some(row => row.path.startsWith('docs/🧭 guia/')));
  const updated = await execute('knowledge', ['index'], context);
  assert.equal(updated.bank.updated, 1);
  assert.equal(updated.indexReused, false);
  assert.equal(updated.bank.projectionReused, false);
  assert.equal(updated.bank.reusedChunkHashes, 0);
  const deletedPath = join(context.root, 'docs/guias/consulta.md');
  rmSync(deletedPath);
  const removed = await execute('knowledge', ['index'], context);
  assert.equal(removed.bank.removed, 1);
  assert.equal(removed.indexReused, false);
  assert.equal(removed.bank.hashedChunks, 0);
  assert.equal(removed.bank.reusedChunkHashes, removed.chunks);
  const afterRemoval = await execute('knowledge', ['query', '--query', 'consulta dados', '--all'], context);
  assert.ok(afterRemoval.results.every(result => result.path !== 'docs/guias/consulta.md'));
  assert.equal(removed.bank.documents, 5);
});


test('functional catalogs require a current reviewed product record and do not cross scopes',async t=>{
  const context=fixture(t);
  const source='products/fixture/app/rule.ts',overview='Data Doc/Functional Catalog/fixture/overview.md',foreign='Data Doc/Functional Catalog/dev/overview.md';
  context.put(source,'export const threshold=12;');
  context.put(overview,'# ferrugemvioleta\n\ncurrent product installation rule');
  context.put(foreign,'# ferrugemvioleta\n\nother product installation rule');
  context.put('Data Doc/Functional Catalog/unregistered/overview.md','ferrugemvioleta invalid scope');
  context.track();
  await execute('knowledge',['index'],context);
  const query=()=>execute('knowledge',['query','--query','ferrugemvioleta','--runtime','fixture','--fresh'],context);
  assert.equal((await query()).results.length,0);
  const {createHash}=await import('node:crypto');const {buildKnowledgeRecord,persistKnowledgeRecord}=await import('./knowledge-reconciliation.mjs');
  const hash=path=>createHash('sha256').update(readFileSync(join(context.root,path))).digest('hex');
  const record=buildKnowledgeRecord({runtime:'fixture',key:'functional-catalog',category:'functional',delivery:{milestone:'fixture'},baseline:{},sources:[{path:source,hash:hash(source)}],context:[{path:overview,hash:hash(overview)}],statements:['Functional product rules reviewed.']},undefined,'2026-12-18T00:00:00Z');
  persistKnowledgeRecord(context.root,record);
  const results=(await query()).results;
  assert.ok(results.some(item=>item.path===overview&&item.runtime==='fixture'&&item.authority==='delivery-review-receipt'));
  assert.ok(results.every(item=>item.runtime==='fixture'||item.runtime==='shared'));
  const other=await execute('knowledge',['query','--query','ferrugemvioleta','--runtime','dev','--fresh'],context);
  assert.equal(other.results.length,0);
  context.put(source,'export const threshold=13;');
  assert.equal((await query()).results.length,0);
});

test('functional graph derives versioned plugin dependencies and reviewed rules in one authorized inventory',async t=>{
  const context=fixture(t),source='products/fixture/app/rule.ts',path='Data Doc/Functional Catalog/fixture/catalog.json';
  const body='export const threshold=12;',sha256=createHash('sha256').update(body).digest('hex');
  context.put(source,body);
  const catalog={schemaVersion:1,runtime:'fixture',authority:'signed-runtime-catalog-and-source-declarations',plugins:[{id:'base',name:'Base',version:'1',status:'active',dependencies:[],source:{path:source,sha256}},{id:'child',name:'Child',version:'2',status:'active',dependencies:['base'],source:{path:source,sha256}}],rules:[{id:'reviewed',status:'current',pluginIds:['child'],statement:'Reviewed private test statement.',sources:[{path:source,sha256}]}]};
  const raw=JSON.stringify(catalog);context.put(path,raw);
  const record=buildKnowledgeRecord({runtime:'fixture',key:'functional-catalog',category:'functional',delivery:null,baseline:null,sources:[{path:source,hash:sha256}],context:[{path,hash:createHash('sha256').update(raw).digest('hex')}],statements:['Reviewed product catalog.']},undefined,'2026-12-18T00:00:00Z');persistKnowledgeRecord(context.root,record);
  const result=await execute('knowledge',['graph','--all'],context),fixture=result.graphs.find(graph=>graph.runtime==='fixture');
  assert.equal(fixture.status,'current');assert.equal(fixture.record.digest,record.digest);assert.deepEqual(fixture.summary,{plugins:2,rules:1,relations:5});
  assert.ok(fixture.relations.some(edge=>edge.kind==='governs'&&edge.to==='functional:fixture:plugin:child'));assert.ok(fixture.relations.some(edge=>edge.kind==='depends_on'&&edge.to==='functional:fixture:plugin:base'));
  assert.doesNotMatch(JSON.stringify(fixture),/Reviewed private test statement/);assert.ok(result.graphs.filter(graph=>graph.runtime!=='fixture').every(graph=>graph.status==='unavailable'));
  context.put(source,'Changed source.');const stale=await execute('knowledge',['graph','--runtime','fixture'],context);assert.equal(stale.graphs[0].status,'unavailable');assert.equal(stale.graphs[0].reason,'record-stale');
});

test('token scenarios weight baseline shares and charge extra calls without treating estimates as usage', async t => {
  const context = fixture(t);
  context.put('docs/sample.json','{}');
  const sample = {scope:'context',unit:'tokens',basis:'observed-count',before:100,after:20,evidence:['docs/sample.json']};
  const project = (shares, overheadPercent=0) => {
    context.put('docs/project.json', JSON.stringify({schemaVersion:1,measurements:[
      {...sample,id:'a'}, {...sample,id:'b',after:50,basis:'observed'}, {...sample,id:'c',basis:'scenario'},
      {...sample,id:'d',unit:'queries'}, {...sample,id:'e',before:0}
    ],tokenScenarios:[{id:'project',scope:'disjoint contexts',shares,overheadPercent}]}));
    return execute('metrics',['efficiency','--spec','docs/project.json'],context);
  };
  const a = {measurement:'a',percent:30}, b = {measurement:'b',percent:20};
  const result = await project([a,b],4);
  assert.deepEqual(result.observedTokenComparisons.map(m=>m.id),['b']);
  const estimate = result.measurements.at(-1);
  assert.equal(estimate.basis,'scenario');
  assert.deepEqual([estimate.before,estimate.after,estimate.reductionPercent],[100,70,30]);
  assert.equal((await project([b],15)).measurements.at(-1).reductionPercent,-5);
  for (const shares of [[],[a,a],[a,{...b,percent:71}],[{...a,percent:-1}],...['c','d','e','unknown'].map(measurement=>[{measurement,percent:10}])])
    await assert.rejects(project(shares), /token/i);
  await assert.rejects(project([a],-1), /token/i);
});
