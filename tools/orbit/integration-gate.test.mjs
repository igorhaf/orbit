import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { authorizeIndex, evaluateVerification, inspectStagedTree } from './integration-gate.mjs';
import { execute as verify, verificationScopes } from './verify.mjs';
import { execute as catalog } from './catalog.mjs';
import { execute as dsr } from './desired-state.mjs';
import { execute as pce } from './consistency.mjs';
import { execute as delivery } from './knowledge.mjs';

const context = { root: '/tmp', config: { runtimes: [{ id: 'dev', app: 'forge/app' }] } };
const required = [{ id: 'dev:api:typecheck', cwd: 'forge/app', command: ['node', 'tsc', '--noEmit'], env: { NODE_ENV: 'test' } }];
const sourceHash = 'a'.repeat(64);
const command = [process.execPath, 'tsc', '--noEmit'];
const sourceKey = createHash('sha256').update(JSON.stringify({
  id: required[0].id, command, cwd: required[0].cwd, environment: required[0].env, snapshot: sourceHash,
})).digest('hex');
const evidence = () => ({
  name: required[0].id, command, cwd: required[0].cwd, status: 'passed', evidenceVerified: true, sourcesCurrent: true,
  evidenceHash: 'b'.repeat(64),
  provenance: { kind: 'orbit-verify', verificationId: required[0].id, sourceHash, verificationKey: sourceKey, scopes: verificationScopes(context.config, required[0]) },
});
const report = checks => ({ status: 'completed', functionalReviewCurrent: true, manifest: { mode: 'implementation', checks } });

test('the integration decision accepts only a current reviewed receipt matching the exact impact plan', () => {
  const result = evaluateVerification(report([evidence()]), required, context);
  assert.deepEqual(result.blockers, []);
  assert.equal(result.checks[0].status, 'passed');
  assert.equal(result.checks[0].sourceHash, sourceHash);
});

test('a stale review, stale evidence, edited command or changed check policy cannot authorize integration', () => {
  const input = report([evidence()]);
  input.functionalReviewCurrent = false;
  assert.equal(evaluateVerification(input, required, context).blockers[0].code, 'review-required');
  for (const mutation of [
    { sourcesCurrent: false }, { evidenceVerified: false }, { status: 'failed' },
    { command: [process.execPath, 'tsc'] }, { provenance: undefined }, { superseded: true },
  ]) {
    const result = evaluateVerification(report([{ ...evidence(), ...mutation }]), required, context);
    assert.equal(result.blockers[0].code, 'required-verification-missing');
  }
  const policy = [{ ...required[0], env: { NODE_ENV: 'production' } }];
  assert.equal(evaluateVerification(report([evidence()]), policy, context).blockers[0].code, 'required-verification-missing');
  assert.equal(evaluateVerification(report([evidence()]), [], context).blockers[0].code, 'no-impact-checks');
});

test('the actual staged blobs must match tested content and all verification sources', async t => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-integration-index-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  git('init', '-q'); git('config', 'user.name', 'Gate Test'); git('config', 'user.email', 'gate@example.invalid');
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'src/a.ts'), 'old\n');
  writeFileSync(join(root, 'src/dependency.ts'), 'original\n');
  git('add', '.'); git('commit', '-qm', 'fixture');
  writeFileSync(join(root, 'src/a.ts'), 'verified\n'); git('add', 'src/a.ts');
  const candidate = () => ({ files: [{path:'src/a.ts',state:'present',mode:0o644,sha256:createHash('sha256').update(readFileSync(join(root,'src/a.ts'))).digest('hex')}] });
  const accepted = inspectStagedTree(root, candidate(), ['src']);
  assert.deepEqual(accepted.blockers, []);
  assert.equal(accepted.tree, git('write-tree'));
  writeFileSync(join(root, 'src/a.ts'), 'different working copy\n');
  assert.equal(inspectStagedTree(root, candidate(), ['src']).blockers[0].code, 'staged-content-mismatch');
  writeFileSync(join(root, 'src/a.ts'), 'verified\n');
  writeFileSync(join(root, 'src/dependency.ts'), 'changed outside index\n');
  assert.equal(inspectStagedTree(root, candidate(), ['src']).blockers[0].code, 'uncommitted-verification-source');
  const blocked = await authorizeIndex({}, { root, config: context.config });
  assert.equal(blocked.decision, 'blocked');
  assert.equal(blocked.blockers[0].code, 'review-milestone-unavailable');
  assert.equal(JSON.parse(readFileSync(join(root, blocked.record), 'utf8')).decision, 'blocked');
});

for (const ambiguous of [false, true]) {
  test('impact through verification and gate — ' + (ambiguous ? 'ambiguous import' : 'safe change'), async t => {
  const root=mkdtempSync(join(tmpdir(),'orbit-integration-reviewed-'));
    t.after(()=>rmSync(root,{recursive:true,force:true}));
    const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
    git('init','-q');git('config','user.name','Gate Test');git('config','user.email','gate@example.invalid');
    mkdirSync(join(root,'scripts'));mkdirSync(join(root,'tools/orbit'),{recursive:true});
    mkdirSync(join(root,'forge/app/apps/api/src'),{recursive:true});
    writeFileSync(join(root,'.gitignore'),'.orbit/\n');
    writeFileSync(join(root,'forge/app/apps/api/core-version.json'),JSON.stringify({version:'1.0.0',pluginApiVersion:1}));
    writeFileSync(join(root,'forge/app/apps/api/package.json'),JSON.stringify({scripts:{}}));
    writeFileSync(join(root,'forge/app/apps/api/src/main.ts'),'export const value = 1;\n');
    writeFileSync(join(root,'forge/app/orbit.shared-lock.json'),JSON.stringify({schemaVersion:1,runtime:'dev',packages:[]},null,2)+'\n');
    writeFileSync(join(root,'tools/orbit/logic.mjs'),'export const value=1;\n');
    writeFileSync(join(root,'tools/orbit/logic.test.mjs'),"import assert from 'node:assert/strict'; import {value} from './logic.mjs'; assert.ok(value>0);\n");
    writeFileSync(join(root,'scripts/verify-plugin-compatibility.mjs'),"import assert from 'node:assert/strict'; import {value} from '../tools/orbit/logic.mjs'; assert.ok(Number.isInteger(value));\n");
    const config={schemaVersion:1,runtimes:[{id:'dev',app:'forge/app',apiPort:4001,webPort:3001}],sharedPackages:[]};
    writeFileSync(join(root,'orbit.workspace.json'),JSON.stringify(config));
    git('add','.');git('commit','-qm','fixture baseline');
    git('commit','--allow-empty','-qm','same sources, different revision');
    const path='tools/orbit/logic.mjs',fixture={root,config};
    const extra = ambiguous ? 'export function load(path) { return import(path) }' : '';
    writeFileSync(join(root,path),'export const value=2;\n'+extra);git('add',path);
    const impact = await catalog('impact',['--files',path],fixture);
    const consistency = await pce('pce',['inspect','--files',path],fixture);
    assert.match(impact.impactDigest,/^[0-9a-f]{64}$/);
    assert.equal(impact.knowledgeImpact.status,'observed');
    assert.equal(impact.knowledgeImpact.impactDigest,impact.impactDigest);
    assert.equal(consistency.impactDigest,impact.impactDigest);
    const desired = await dsr('dsr',['inspect','--files',path,'--base','HEAD'],fixture);
    assert.equal(desired.impactDigest,impact.impactDigest);
    assert.equal(desired.consistencyEvidence.impact.structural.base,git('rev-parse','HEAD'));
    const report=await verify('check',['--files',path,'--run','--no-cache'],fixture);
    assert.equal(report.verificationStatus,'passed',JSON.stringify(report.checks));
    assert.equal(report.impactDigest,impact.impactDigest);
    assert.deepEqual(report.testSelection,impact.testSelection);
    const milestone='reviewed-index',reportPath='.orbit/local/checks.json';
    mkdirSync(join(root,'.orbit/local'),{recursive:true});
    await delivery('delivery',['init','--milestone',milestone,'--runtime','dev','--requirement','Value remains valid','--acceptance','Tests pass'],fixture);
    writeFileSync(join(root,reportPath), JSON.stringify({...report,impactDigest:'0'.repeat(64)}));
    await assert.rejects(delivery('delivery',['import-check','--milestone',milestone,'--report',reportPath],fixture),/Impact digest/);
    writeFileSync(join(root,reportPath),JSON.stringify(report));
    await delivery('delivery',['import-check','--milestone',milestone,'--report',reportPath],fixture);
    await delivery('delivery',['evidence','--milestone',milestone,'--requirement','R1','--file',path,'--note','Reviewed fixture change'],fixture);
    await delivery('delivery',['review','--milestone',milestone,'--reviewer','Independent fixture reviewer','--note','Verified value and checks','--write'],fixture);
    const decision=await authorizeIndex({milestone},fixture);
    assert.equal(decision.impact.impactDigest,impact.impactDigest);
    assert.equal(decision.impact.knowledgeImpact.impactDigest,impact.impactDigest);
    assert.ok(decision.verification.length > 0);
    assert.ok(decision.verification.every(check=>check.status==='passed' && check.impactDigest===report.impactDigest));
    t.diagnostic(JSON.stringify({
      scenario:ambiguous?'ambiguous':'safe', base:impact.structural.base,
      consumers:{pce:consistency.impactDigest,dsr:desired.impactDigest,validation:report.impactDigest,
        oke:impact.knowledgeImpact.impactDigest,gate:decision.impact.impactDigest},
      impactDigest:impact.impactDigest,decision:decision.decision,checks:decision.verification.map(item=>item.id),
      blockers:decision.blockers, promotionReady:decision.promotionReady,
    }));
    if (ambiguous) {
      assert.equal(decision.decision,'blocked');
      assert.equal(decision.promotionReady,false);
      assert.deepEqual(decision.blockers,[{code:'impact-review-required',reasons:['computed-module-review']}]);
      return;
    }
    assert.equal(decision.decision,'approved',JSON.stringify(decision.blockers));
    assert.equal(decision.stagedTree,git('write-tree'));
    assert.equal(decision.candidate.head,git('rev-parse','HEAD'));
    // The two commits have identical trees. Only the impact revision changes.
    const runAt = base => verify('check', ['--files', path, '--base', base, '--run'], fixture);
    const cached = await runAt('HEAD');
    assert.equal(cached.impactDigest, report.impactDigest);
    assert.deepEqual(cached.checks.map(check => check.key), report.checks.map(check => check.key));
    assert.ok(cached.checks.every(check => check.status === 'cached'));
    const otherBase = await runAt('HEAD^');
    assert.notEqual(otherBase.impactDigest,report.impactDigest);
    assert.deepEqual(otherBase.checks.map(item=>item.id),report.checks.map(item=>item.id));
    assert.equal(otherBase.verificationStatus, 'passed');
    for (const [index, check] of otherBase.checks.entries()) {
      const previous = report.checks[index];
      assert.equal(check.status, 'passed');
      assert.notEqual(check.key, previous.key);
      const proof = JSON.parse(readFileSync(join(root, check.evidence), 'utf8'));
      const original = JSON.parse(readFileSync(join(root, previous.evidence), 'utf8'));
      assert.match(proof.sourceHash, /^[a-f0-9]{64}$/);
      assert.equal(proof.sourceHash, original.sourceHash);
      assert.equal(proof.impactDigest, otherBase.impactDigest);
    }
    const imported = await delivery('delivery',['report','--milestone',milestone],fixture);
    const stale = evaluateVerification(imported,impact.checks,fixture,otherBase.impactDigest);
    assert.ok(stale.blockers.some(item=>item.code==='required-verification-missing'));
    const auto=await authorizeIndex({},fixture);
    assert.equal(auto.decision,'approved',JSON.stringify(auto.blockers));
    writeFileSync(join(root,path),'export const value=3;\n');
    const blocked=await authorizeIndex({milestone},fixture);
    assert.equal(blocked.decision,'blocked');
    assert.ok(blocked.blockers.some(item=>item.code==='staged-content-mismatch'));
  });
}
