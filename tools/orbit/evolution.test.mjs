import test from 'node:test';
import {publishSnapshot} from './reconciliation-observation.mjs';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,existsSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {topology} from './topology.mjs';
import {git,head,inspectTree,createVersionManifest,resolveBaseline,fingerprint} from './generation-baseline.mjs';
import {journal,persist,readState,withEnvironmentLocks,syncDevelopment} from './generation-store.mjs';
import {admission} from './generation-release.mjs';
import {laboratoryAuthority,laboratoryOrigin,startDevelopment} from './evolution-laboratory.mjs';
import {pg16TestBin} from './pg16-test-bin.mjs';
import {execute} from './evolution.mjs';

function fixture(t){
  const home=mkdtempSync(join(tmpdir(),'orbit-bsm-'));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  const repo=join(home,'mirror');
  mkdirSync(repo);
  git(repo,'init','-q','--initial-branch=main');
  git(repo,'commit','--allow-empty','-qm','Initial revision');
  const plan=topology(),authority=laboratoryAuthority();
  const composition={registry:'a'.repeat(64),runtimes:[],hash:'b'.repeat(64),scaffold:'c'.repeat(64)};
  const release={version:'1.0.0',tag:'laboratory/1.0.0',artifact:'d'.repeat(64),commit:head(repo)};
  const origin=laboratoryOrigin(plan,composition,release,authority);
  return {repo,home,plan,origin,authority,composition,release};
}

test('T03 | require scope completeness, stable observation, independent signatures and an unambiguous head',t=>{
  const {plan,origin,authority}=fixture(t);
  const {receipt,policy}=origin;
  const resolve=(receipts,options={})=>resolveBaseline(plan,receipts,{...policy,...options});
  const certify=change=>{
    const data=structuredClone(receipt.manifest.payload);
    change(data);
    const manifest=createVersionManifest(data);
    return {manifest,...authority.approve(manifest)};
  };
  assert.equal(resolve([]).baseline,null);
  assert.equal(resolve([receipt]).status,'resolved');
  assert.equal(resolve([receipt],{stage:'prod'}).baseline,null);
  assert.equal(resolve([receipt],{minimumSequence:2}).baseline,null);
  assert.equal(resolve([receipt],{supervisor:policy.approver}).baseline,null);
  assert.equal(resolve([{...receipt,control:receipt.approval}]).baseline,null);
  assert.equal(resolve([certify(value=>value.releases.pop())]).baseline,null);
  assert.equal(resolve([certify(value=>value.releases.push(value.releases[0]))]).baseline,null);
  const other=certify(value=>{value.releases[0].commit='b'.repeat(40);});
  assert.equal(resolve([receipt,other]).status,'blocked');
  assert.equal(resolve([other],{confirm:()=>true}).status,'blocked');
  const newer=certify(value=>{value.sequence++;value.releases[0].artifact='a'.repeat(64);});
  assert.equal(resolve([receipt,newer]).status,'blocked');
  assert.throws(()=>resolveBaseline({...plan,targets:plan.targets.slice(3)},[receipt],policy),/inventory-not-pinned/);
});

test('T04 | DEV interruption, native lock contention, immutable origin and replay',async t=>{
  const {home,repo,plan,origin,authority}=fixture(t);
  await assert.rejects(startDevelopment(home,repo,plan,origin,authority,async()=>{
    assert.ok(!existsSync(join(home,'current-dev.json')));
    await assert.rejects(withEnvironmentLocks(home,['forge-dev'],()=>{}),/environment-busy/);
    throw new Error('simulated-stop');
  }),/simulated-stop/);
  const targets=plan.targets.filter(row=>row.repository==='orbit' && row.stage==='dev');
  const options={home,repo,targets,baseline:origin.resolveProof(),resolveProof:origin.resolveProof,
    observe:row=>({owned:true,inUse:false,checkout:join(home,row.id)})};
  await assert.rejects(syncDevelopment({...options,apply:true}),/sync-not-authorized/);
  await assert.rejects(syncDevelopment({...options,apply:true,resolveProof:()=>null}),/no-reconciled-baseline/);
  const ready=await syncDevelopment({...options,apply:true,authorize:()=>true});
  assert.equal(ready.action,'successor-prepared');
  assert.equal(head(ready.root),head(repo));
  assert.equal(readState(join(home,'current-dev.json')).proof,options.baseline.manifest);
  assert.equal((await syncDevelopment({...options,apply:true,authorize:()=>true})).action,'already-prepared');
  writeFileSync(join(ready.root,'draft'),'preserve');
  await assert.rejects(syncDevelopment({...options,apply:true,authorize:()=>true}),/worktree-preserved/);
  assert.equal(readFileSync(join(ready.root,'draft'),'utf8'),'preserve');
});

test('T04 | incoming and outgoing commits, unresolved histories and staged edits remain intact',async t=>{
  const {home,repo,plan,origin,authority}=fixture(t);
  const dev=await startDevelopment(home,repo,plan,origin,authority);
  const target=dev.targets[0],path=dev.observe(target).checkout;
  const previous=head(repo);
  git(repo,'commit','--allow-empty','-qm','incoming');
  assert.equal(inspectTree(path,target,head(repo)).status,'behind');
  git(path,'commit','--allow-empty','-qm','local');
  const local=head(path);
  assert.equal(inspectTree(path,target,previous).status,'ahead');
  assert.equal(inspectTree(path,target,head(repo)).status,'divergent');
  writeFileSync(join(path,'note'),'keep me');
  git(path,'add','note');
  const index=git(path,'write-tree');
  const result=await syncDevelopment({...dev.options,apply:true,authorize:dev.authorize});
  assert.equal(result.eligible,false);
  assert.equal(head(path),local);
  assert.equal(git(path,'write-tree'),index);
  assert.equal(readFileSync(join(path,'note'),'utf8'),'keep me');
});

test('T04 | advance the generation only after the final lease and approval checks',async t=>{
  const {home,repo,plan,origin,authority,composition,release}=fixture(t);
  const dev=await startDevelopment(home,repo,plan,origin,authority);
  const pointer=join(home,'current-dev.json');
  const parent=readState(pointer);
  git(repo,'commit','--allow-empty','-qm','Approved successor');
  // This lease-only test supplies the signed successor's exact matrix. The
  // full cycle below sources it from the active supervisor and both receipts.
  const entries=origin.receipt.manifest.payload.releases.map(({id})=>({id,release}));
  assert.throws(()=>laboratoryOrigin(plan,composition,{...release,commit:head(repo)},authority,2),/followup-matrix/);
  const evidence={...release,commit:head(repo),manifest:fingerprint({candidate:head(repo),origin:parent.proof})};
  const successor=laboratoryOrigin(plan,composition,{...evidence,reconciliation:{sequence:2,predecessor:parent.proof,
    candidate:evidence.manifest,artifact:release.artifact,entries,matrix:fingerprint(entries)}},authority,2);
  const options={...dev.options,apply:true,baseline:successor.resolveProof(),resolveProof:successor.resolveProof};
  let approved=true;
  await assert.rejects(syncDevelopment({...options,authorize:()=>approved,interrupt:()=>{approved=false;}}),/sync-approval-expired/);
  assert.deepEqual(readState(pointer),parent);
  const next=await syncDevelopment({...options,authorize:()=>true});
  assert.equal(head(next.root),head(repo));
  assert.equal(head(dev.prepared.root),release.commit);
  assert.equal(readState(pointer).sequence,2);
  await assert.rejects(syncDevelopment({...dev.options,apply:true,authorize:dev.authorize}),/stale-development-generation/);
  assert.equal(readState(pointer).subject,next.subject);
});

test('T06 | immutable receipts, operator log integrity, protected targets and CLI boundary',async t=>{
  const {home}=fixture(t);
  const file=join(home,'receipt.json');
  persist(file,{id:1},{immutable:true});
  assert.throws(()=>persist(file,{id:2},{immutable:true}),/conflicting-immutable/);
  const first=journal(home).append('seed',{target:'homolog'});
  const next=journal(home).append('intent',{target:'homolog',attempt:'restart'});
  assert.equal(next.previous,first.digest);
  persist(join(home,'journal.json'),[{...first,target:'replica'},next]);
  assert.throws(()=>journal(home),/broken-generation-history/);
  assert.throws(()=>admission({},'prod','initial','bypass'),/global-gate/);
  for(const args of [['deploy'],['demo','--apply'],['inspect','--approve']])
    await assert.rejects(execute('evolution',args,{root:home}),/evolution inspect/);
  assert.match(next.digest,/^[a-f0-9]{64}$/);
});

test('T03 T04 T06 | actual DEV cycle and stable supervisor recovery', {
  skip:existsSync(join(pg16TestBin(),'pg_ctl'))?false:'ORBIT_TEST_PG16_BIN required for the native fixture',
  timeout:120000
},async t=>{
  const report=await execute('evolution',['demo'],{root:process.cwd()});
  const {candidate,baseline,development,workspace,conflicts,failures,recovery,history,homolog,replica,evidence,next}=report;
  assert.equal(report.environment,'laboratory');
  assert.equal(report.execution.phase,'completed');
  assert.equal(report.execution.acceptance.length,3);
  assert.equal(report.execution.reusedContext,1);
  assert.notEqual(report.execution.nextCard,workspace.cardId);
  assert.equal(report.execution.receipts.completed,next.manifest);
  assert.equal(report.operationalAuthority,false);
  assert.equal(report.promotionAuthorized,false);
  assert.equal(workspace.status,'reconciled');
  assert.equal(evidence.status,workspace.status);
  assert.equal(evidence.inputs.demand,workspace.digest);
  assert.equal(evidence.inputs.release,replica.digest);
  assert.equal(development.targets.length,3);
  assert.ok(development.targets.every(row=>row.head===baseline.baseline));
  assert.ok(development.replay && conflicts.preserved);
  assert.equal(next.eligible,false);
  assert.ok(next.observations.some(row=>row.status==='dirty'));
  assert.equal(next.revision,candidate.commit);
  assert.equal(next.previous,baseline.baseline);
  assert.equal(next.idle,'successor-prepared');
  assert.equal(candidate.gate,'approved');
  assert.equal(candidate.scope,'candidate');
  assert.ok(candidate.checks.length && candidate.checks.every(row=>/^[a-f0-9]{64}$/.test(row.evidenceHash)));
  assert.equal(candidate.consumers.length,4);
  assert.ok(candidate.files.some(path=>path.endsWith('001_generation.sql')));
  for(const field of ['artifact','commit','tag','manifest']){
    assert.equal(homolog[field],candidate[field]);
    assert.equal(replica[field],homolog[field]);
  }
  assert.equal(replica.migrationDigest,homolog.migrationDigest);
  assert.equal(report.refused.length,7);
  assert.ok(report.refused.some(row=>row.label==='altered-after-homolog'));
  const {events,projection}=report.reconciliation;
  assert.deepEqual(events.map(row=>row.stage),['homolog','replica']);
  assert.ok(events.every(row=>row.component==='gate' && row.nodes.includes('gate') &&
    row.referenceHash===events[0].referenceHash && row.measured.calls===0 && row.measured.tokens===0));
  assert.equal(events[1].baseline,next.manifest);
  assert.equal(events[0].targets[0].artifact,events[1].targets[0].artifact);
  assert.equal(projection.cycle,'replica');
  assert.equal(projection.gate,'approved');
  const place=mkdtempSync(join(tmpdir(),'orbit-grg-proof-'));
  t.after(()=>rmSync(place,{recursive:true,force:true}));
  const view=publishSnapshot(place,report);
  t.after(()=>rmSync(dirname(view.dashboard),{recursive:true,force:true}));
  assert.match(readFileSync(view.dashboard,'utf8'),/Integration Gate/);
  assert.deepEqual(JSON.parse(readFileSync(view.evidencePath,'utf8')),report.reconciliation);
  assert.throws(()=>publishSnapshot(place,{...report,environment:'prod'}),/snapshot/);
  assert.throws(()=>publishSnapshot(place,{...report,operationalAuthority:true}),/snapshot/);
  assert.throws(()=>publishSnapshot(place,{...report,next:{...next,manifest:next.revision}}),/snapshot/);
  assert.deepEqual(events[1].reused,['acm','control']);
  assert.ok(events[1].revalidated.includes('core') && events[1].revalidated.length===5);
  assert.ok(events[1].components.filter(row=>row.action==='reuse').every(row=>row.commit===report.baseline.baseline));
  assert.ok(events[1].components.every(row=>row.source && row.tag && row.proof));
  assert.equal(failures.length,3);
  assert.equal(failures[0].reason,'22012');
  for(const item of failures){
    assert.equal(item.restored,baseline.baseline);
    assert.ok(item.healthy && item.data.compatible && !item.data.automaticRestore);
    assert.ok(!history.some(event=>event.type==='healthy' && event.attempt===item.phase));
  }
  assert.ok(recovery.healthy && recovery.idempotent);
  assert.equal(history.filter(entry=>entry.type==='rolled-back').length,4);
  const intents=history.filter(entry=>entry.type==='intent');
  assert.equal(intents.length,6);
  assert.ok(intents.every(entry=>entry.backupVerified));
  assert.equal(history.at(-1).type,'global-reconciliation');
  assert.equal(history.at(-2).type,'healthy');
  assert.equal(history.at(-2).digest,replica.digest);
  assert.equal(report.evidence.inputs.reconciliation.at(-1),history.at(-1).digest);
  t.diagnostic(JSON.stringify({execution:report.execution,tests:['T36','T05','T40','T43','T44','T45','T46','T47','T48'],
    candidate:candidate.commit,manifest:candidate.manifest,
    baseline:baseline.manifest,baselineAfter:next.manifest,clean:next.idle,development:next.previous,
    eligible:next.eligible,homolog:homolog.artifact,replica:replica.artifact,refused:report.refused,
    components:events[1].components.map(row=>({id:row.id,commit:row.commit,version:row.version,
      artifact:row.artifact,action:row.action,invalidatedBy:row.invalidatedBy,proof:row.proof})),
    transitions:events.map(({digest,referenceHash,matrixHash,stage,gate,measured,nodes,at,baseline})=>
      ({digest,referenceHash,matrixHash,stage,gate,measured,nodes,at,baseline})),
    evidence:report.evidence.inputs.reconciliation}));
});
