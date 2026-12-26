import {readFileSync,writeFileSync} from 'node:fs';
import {generateKeyPairSync,sign} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {registry} from './architecture/registry.mjs';
import {topology} from './topology.mjs';
import {loadWorkspaceConfig} from './workspace-config.mjs';
import {install} from './ucs-fixture.mjs';
import {contextScope,exampleMetadata} from './ucs-examples.mjs';
import {fromCardRevision,envelope} from './ucs-contract.mjs';
import {recordChange,drainOne,reconcileEvent,deliverFromLedger} from './ucs-ledger.mjs';
import {seedEngineeringFixture,qualifyDevelopment,workspaceDemand,isolateDependencies} from './evolution-engineering.mjs';
import {git,head,requireState,hash,fingerprint,sourceComposition,resolveBaseline,createVersionManifest,verifyProof} from './generation-baseline.mjs';
import {persist,syncDevelopment,journal,checkoutAt,readState} from './generation-store.mjs';
import {laboratoryGate} from './reconciliation-laboratory.mjs';
import {composeCandidate,publishCandidate,admission,transitionManager} from './generation-release.mjs';
import {buildFixture,checkArtifact,isolatedAdapter} from './evolution-runtime.mjs';
import {executionCheckpoints,executionCheckpointDDL} from './execution-checkpoint.mjs';

const orbit=resolve(import.meta.dirname,'../..');

export function laboratoryAuthority(){
  const review=generateKeyPairSync('ed25519'),stable=generateKeyPairSync('ed25519');
  function seal(key,value){
    const digest=fingerprint(value);
    return {digest,signature:sign(null,Buffer.from(digest),key.privateKey).toString('base64')};
  }
  return {approver:review.publicKey,supervisor:stable.publicKey,
    approve:value=>({approval:seal(review,value),control:seal(stable,value)})};
}

export function laboratoryOrigin(plan,composition,release,authority,sequence=1){
  const registry=fingerprint({targets:plan.targets,registry:composition.registry});
  const releases=plan.targets.filter(row=>row.stage==='prod' && row.repository!=='orbit-control').map(({id,repository})=>{
    const runtime=composition.runtimes.find(row=>row.id===({forge:'dev',workspace:'prod'}[id]??id));
    return {id,repository,commit:release.commit,version:release.version,tag:release.tag,artifact:release.artifact,
      contract:runtime?.contract??composition.hash,migrations:runtime?.migrations??fingerprint(composition.runtimes.map(r=>r.migrations)),
      scaffold:composition.scaffold,health:'verified'};
  });
  const reconciled=release.reconciliation;
  if(sequence>1){
    const parent=reconciled?.predecessor;
    requireState(reconciled && reconciled.sequence===sequence && parent &&
      reconciled.candidate===release.manifest && reconciled.artifact===release.artifact &&
      reconciled.entries.length && reconciled.matrix===fingerprint(reconciled.entries) &&
      reconciled.entries.every(row=>row.release?.commit && row.release.tag && row.release.version),
      'missing-followup-matrix');
  }
  const manifest=createVersionManifest({stage:'laboratory',operation:'global-reconciled',registry,sequence,releases,
    ...(reconciled?{reconciliation:reconciled}:{})});
  const receipt={manifest,...authority.approve(manifest)};
  const policy={stage:'laboratory',registry,registryHash:composition.registry,approver:authority.approver,supervisor:authority.supervisor,
    confirm:item=>releases.some(row=>fingerprint(row)===fingerprint(item))};
  return {receipt,policy,resolveProof:()=>resolveBaseline(plan,[receipt],policy)};
}

async function registerDemand({pool,projections},request){
  const {demand,revisionHash}=request;
  await pool.query('INSERT INTO cards(id,title,description) VALUES ($1,$2,$3)',[demand.cardId,demand.title,revisionHash]);
  const row=(await pool.query('SELECT * FROM card_revisions WHERE card_id=$1 AND revision=$2',[demand.cardId,demand.revision])).rows[0];
  const item=fromCardRevision(row,exampleMetadata({id:demand.cardId,version:demand.revision,observedAt:new Date().toISOString()}));
  const state=await reconcileRecord({pool,projections},item,demand.executionId);
  return {cardId:demand.cardId,revision:row.revision,digest:row.content_hash,...state};
}

async function reconcileRecord({pool,projections},item,eventId){
  const authorize=body=>body.hash===item.hash;
  const {key}=await recordChange(pool,{eventId,item,expectedVersion:0,authorize});
  for(let i=0;i<4;i++)await drainOne(pool,projections,authorize);
  const state=await reconcileEvent(pool,key,projections,authorize);
  requireState(state.status==='reconciled' && !state.gaps.length,'workspace-demand-out-of-sync');
  return {key,document:item.hash,status:state.status,commit:state.git_commit,receipts:state.desired};
}

// One versioned record, one edge to the actual demand, and a single set of
// destinations from G09. A missing registry node or delayed projection is visible.
async function consolidate(fixture,workspace,manifest,receipt,history){
  const components=['cli','orchestrator','git','gate','control'];
  const nodes=components.map(id=>registry.nodes.find(node=>node.id===id));
  requireState(nodes.every(Boolean) && receipt.type==='healthy','unverified-registry-link');
  const transitions=history.filter(event=>event.type==='global-reconciliation');
  requireState(transitions.length===2 && transitions.every(event=>event.observation.component==='gate' &&
    event.observation.referenceHash===manifest.payload.reconciliation.body.manifestSha256 &&
    event.observation.nodes.includes('gate')),'missing-global-observations');
  const inputs={demand:workspace.digest,manifest:manifest.manifestSha256,gate:manifest.payload.gate,
    reconciliation:transitions.map(row=>row.digest),
    registry:fingerprint(JSON.parse(JSON.stringify(nodes))),release:receipt.digest,commit:receipt.commit,
    restored:history.filter(event=>event.type==='rolled-back').map(event=>event.digest)};
  const text=JSON.stringify(inputs);
  const contentHash=hash(text);
  await fixture.pool.query('CREATE TABLE laboratory_receipt(digest text PRIMARY KEY, body text NOT NULL)');
  await fixture.pool.query('INSERT INTO laboratory_receipt(digest,body) VALUES ($1,$2)',[contentHash,text]);
  const stored=await fixture.pool.query("SELECT encode(sha256(convert_to(body,'UTF8')),'hex') AS digest FROM laboratory_receipt WHERE digest=$1",[contentHash]);
  requireState(stored.rows[0].digest===contentHash,'unverified-evidence-record');
  const id='generation-'+receipt.commit;
  const item=envelope(exampleMetadata({id,observedAt:new Date().toISOString(),
    dependencies:[{id:workspace.cardId,version:workspace.revision,hash:workspace.document}]}),'evidence',
    {criterion:'T03',summary:'Laboratory generation verified '+receipt.commit,essential:true,
      blob:{key:id,bytes:Buffer.byteLength(text),hash:hash(text)}});
  const outcome=await reconcileRecord(fixture,item,id);
  requireState(outcome.status==='reconciled' && outcome.commit,'missing-projection-commit');
  return {components,inputs,...outcome};
}

// This independent observation uses the host's active releases, local tags,
// service probes and artifact store. The signed declaration alone is insufficient.
async function observeRelease(home,repo,adapter,origin,source,release){
  const proof=origin.resolveProof();
  const artifact=checkArtifact(home,release);
  const observations=[];
  for(const target of ['homolog','replica']){
    const active=readState(join(home,'deployed-'+target+'.json'));
    const receipt=journal(home).events.find(row=>row.digest===active.receipt);
    const observed=await adapter.health(target,active);
    requireState(receipt?.health?.ok && receipt.target===target && observed.ok && active.commit===release.commit &&
      active.artifact===release.artifact && active.configuration===release.configuration &&
      active.composition===source.hash && active.version===release.version && active.tag===release.tag,'unhealthy-active-release');
    observations.push({target,revision:active.commit,artifact:active.artifact,receipt:active.receipt});
  }
  const pinned=origin.policy.confirm;
  origin.policy.confirm=row=>pinned(row) && !source.differences.length && source.revision===row.commit &&
    source.tree===git(repo,'rev-parse',row.commit+'^{tree}') && git(repo,'rev-parse',row.tag+'^{commit}')===row.commit &&
    artifact.every(item=>item.ok) && observations.every(item=>item.revision===row.commit && item.artifact===row.artifact);
  requireState(proof.manifest && origin.resolveProof().manifest===proof.manifest,'source-authority-drift');
  return observations;
}

export async function startDevelopment(home,repo,plan,origin,authority,interrupt){
  const targets=plan.targets.filter(item=>item.stage==='dev' && item.repository==='orbit');
  const observe=target=>({owned:true,inUse:false,checkout:join(home,target.id)});
  for(const target of targets)
    git(repo,'worktree','add','--quiet','-b',target.branch,observe(target).checkout,origin.resolveProof().baseline);
  const options={repo,home,baseline:origin.resolveProof(),targets,observe,resolveProof:origin.resolveProof};
  const preview=await syncDevelopment(options);
  const grant=authority.approve({...preview,dryRun:false});
  const authorize=plan=>verifyProof(grant.approval,authority.approver,plan) && verifyProof(grant.control,authority.supervisor,plan);
  const prepared=await syncDevelopment({...options,authorize,apply:true,interrupt});
  const replay=await syncDevelopment({...options,authorize,apply:true});
  requireState(prepared.root===replay.root && replay.action==='already-prepared','dev-replay-drift');
  return {targets,observe,preview,prepared,options,authorize};
}

async function driftScenario(dev,repo){
  const target=dev.targets.find(row=>row.id==='workspace-dev'),path=dev.observe(target).checkout;
  const file=join(path,'work-in-progress.txt');
  const content='private synthetic work in progress\n';
  persist(file,{content});
  const report=await syncDevelopment({...dev.options,apply:true,authorize:dev.authorize});
  const occupied=await syncDevelopment({...dev.options,observe:row=>({...dev.observe(row),inUse:row.id==='forge-dev'})});
  const preserved=readState(file).content===content && head(path)===head(repo);
  requireState(!report.eligible && report.conflicts.some(c=>c.status==='dirty') &&
    occupied.conflicts.some(row=>row.status==='in-use-or-unowned') && preserved,'unsafe-dev-overwrite');
  return {conflicts:report.conflicts,lease:occupied.conflicts,preserved};
}

async function run(home,fixture,monitor){
  const repo=join(home,'mirror');
  mkdirSync(repo,{mode:0o700});
  const plan=topology();
  const initial=await seedEngineeringFixture(repo,loadWorkspaceConfig(orbit));
  const stable=sourceComposition(repo);
  const request=workspaceDemand(repo);
  const record=monitor?.start({execution:request.demand.executionId,card:request.demand.cardId,
    revision:request.demand.revision,project:contextScope.projectId,workspace:contextScope.workspaceId,
    scope:fingerprint(contextScope),code:initial})??(()=>{});
  const workspace=await registerDemand(fixture,request);
  record('registered',workspace.document,{count:workspace.revision});
  persist(join(home,'request.json'),request,{immutable:true});
  const adapter=await isolatedAdapter(fixture.pool,home);
  const authority=laboratoryAuthority();
  const original=buildFixture(repo,'1.0.0');
  const seed={commit:initial,version:'1.0.0',tag:'laboratory/1.0.0',artifact:hash(original),configuration:fingerprint(adapter.settings),
    composition:stable.hash};
  persist(join(home,'artifacts',seed.artifact+'.json'),JSON.parse(original),{immutable:true});
  git(repo,'tag','-a',seed.tag,initial,'-m','Disposable predecessor');
  for(const target of ['homolog','replica']){
    const previous={...seed,target};
    await adapter.switchTo(target,previous);
    const health=await adapter.health(target,previous);
    requireState(health.ok,'seed-readiness:'+JSON.stringify(health));
    const receipt=journal(home).append('seed',{...previous,health});
    persist(join(home,'deployed-'+target+'.json'),{...previous,receipt:receipt.digest});
  }
  const origin=laboratoryOrigin(plan,stable,seed,authority);
  const observed=await observeRelease(home,repo,adapter,origin,stable,seed);
  const baseline=origin.resolveProof();
  requireState(baseline.status==='resolved' && baseline.baseline===initial,'unverified-seed');
  record('baseline',baseline.manifest,{count:observed.length});
  const dev=await startDevelopment(home,repo,plan,origin,authority);
  const conflicts=await driftScenario(dev,repo);
  const work=checkoutAt(repo,join(home,'development'),baseline.baseline);
  const tools=isolateDependencies(work,loadWorkspaceConfig(work));
  const trusted=readState(join(home,'request.json'));
  await fixture.pool.query(executionCheckpointDDL);
  const {executionId}=trusted.demand;
  const verifiedEvidence=new Set();
  const checkpoint=executionCheckpoints({pool:fixture.pool,scope:contextScope,
    authorize:({context})=>context.executionId===executionId,
    verifyEvidence:entry=>verifiedEvidence.has(fingerprint(entry))});
  const contract=fingerprint({revisionHash:trusted.revisionHash,protocol:'EBC/1'});
  const cardPin={id:workspace.cardId,version:workspace.revision,hash:workspace.document};
  const host={scope:contextScope,consumer:'CC',actorId:'reviewer',product:'prod',
    aclVersion:'generation-laboratory/1',required:[cardPin.id],maxBytes:32000,
    authorize:body=>body.hash===cardPin.hash};
  let stage=await checkpoint.register({executionId,cardId:workspace.cardId,revision:workspace.revision,
    baseline:baseline.baseline,worktree:fingerprint(work),contract,objective:trusted.revisionHash,
    criteria:['T36'],policy:fingerprint(host.aclVersion),agent:'fixture-author',budget:1});
  stage=await checkpoint.lease(executionId,stage.sequence,'laboratory',300000);
  record('leased',contract,{count:stage.sequence});
  const advance=async(phase,receipt,metadata={})=>{
    stage=await checkpoint.transition(executionId,stage.sequence,'laboratory',phase,{receipt,...metadata});
    record(phase,receipt,{count:stage.sequence,attempt:stage.attempt});
  };
  await advance('preparing',baseline.manifest);
  const delivery=await deliverFromLedger(fixture.pool,[cardPin],host,fixture.projections);
  await advance('context-resolved',delivery.manifestHash);
  await advance('routed',fingerprint({adapter:'local-validation'}));
  await advance('queued',workspace.key);
  await advance('running',trusted.revisionHash);
  const result=await qualifyDevelopment(work,request,(gate,context)=>
    trusted.revisionHash===context.revisionHash && gate.candidate.head===baseline.baseline && trusted.demand.cardId===workspace.cardId);
  const candidate=checkoutAt(repo,join(home,'candidate'),result.commit);
  record('qualified',fingerprint(result.checks),{commit:result.commit,count:result.checks.length});
  const artifact=buildFixture(candidate,result.version);
  const draft=composeCandidate({root:candidate,origin:baseline,result,artifact,settings:adapter.settings,
    compatibility:'expand',demand:trusted.demand});
  const image=JSON.parse(artifact);
  const probe=join(home,'artifacts',draft.payload.artifact+'.json');
  persist(probe,image,{immutable:true});
  const exercise=checkArtifact(home,draft.payload);
  const reconciliation=laboratoryGate({root:candidate,repo,origin,baseline,seed,observed,plan,authority,result,
    request,service:exercise,artifact,home});
  const approved=reconciliation.reconcile(draft);
  const manifest=createVersionManifest({...draft.payload,reconciliation:approved});
  const candidateEvidence={artifact:draft.payload.artifact,composition:draft.payload.composition.hash,
    code:result.commit,diff:hash(git(candidate,'diff','--binary',baseline.baseline,result.commit))};
  await advance('validating',fingerprint(result.checks),{candidate:candidateEvidence});
  requireState(result.gate.decision==='approved' && result.checks.length>0 && exercise.every(probe=>probe.ok) &&
    approved.body.payload.matrix.length>0,'candidate-evidence-incomplete');
  const receipts={implementation:fingerprint(result.gate),functional:fingerprint(exercise),
    compatibility:approved.body.manifestSha256};
  const entries=Object.entries(receipts).map(([kind,evidence])=>({criterion:'T36',kind,...candidateEvidence,contract,
    evidence,test:fingerprint({kind,checks:result.checks}),result:'pass'}));
  for(const entry of entries)verifiedEvidence.add(fingerprint(entry));
  await advance('reconciling',manifest.manifestSha256,{entries});
  publishCandidate(repo,home,manifest,artifact);
  const service=exercise;
  requireState(service.every(host=>host.ok),'invalid-candidate-readiness');
  const manager=transitionManager({repo,home,...authority,adapter,reconciliation,
    verifyEvidence:value=>value.manifestSha256===manifest.manifestSha256 &&
      fingerprint(value)===fingerprint(readState(join(home,'versions',manifest.manifestSha256+'.json'))),
    admitted:subject=>subject.manifest===manifest.manifestSha256 && subject.predecessor===initial});
  const ticket=(attempt,target='homolog',homolog=null)=>({manifest,target,attempt,homolog,
    authorization:authority.approve(admission(manifest,target,initial,attempt,homolog))});
  const refused=[];
  async function reject(label,input,expected){
    let error;
    try{await manager.deploy(input);}catch(issue){error=issue;}
    requireState(error?.message===expected,'unexpected-transition-result:'+label+':'+(error?.message??'approved'));
    refused.push({label,reason:error.message});
  }
  await reject('real-target',{...ticket('real'),target:'prod'},'global-gate-required');
  const substitution=ticket('wrong-signer');
  substitution.authorization.control=substitution.authorization.approval;
  await reject('self-approval',substitution,'independent-approval-required');
  await reject('skip-homolog',ticket('skip','replica'),'homolog-required');
  const tampered=structuredClone(manifest);
  tampered.payload.version='2.0.0';
  await reject('edited-manifest',{...ticket('edited'),manifest:tampered},'candidate-drift');
  const failures=[];
  for(const phase of ['migration','cutover','smoke']){
    adapter.inject(phase);
    let error;
    try{await manager.deploy(ticket(phase));}catch(issue){error=issue;}
    const events=journal(home).events;
    const rollback=events.at(-1);
    requireState(error && rollback.type==='rolled-back' && rollback.attempt===phase && rollback.reason===phase &&
      manager.current('homolog').commit===initial && (await adapter.health('homolog',seed)).ok,
      'expected-compensation:'+phase+':'+(error?.stack??'unexpected-success'));
    record('restored',rollback.digest,{cause:phase});
    failures.push({phase,reason:error.code??error.message,restored:rollback.restored,data:rollback.data,healthy:rollback.health.ok});
  }
  const prior=manager.current('homolog');
  const stranded=ticket('interrupted');
  const snapshot=await adapter.backup('homolog',stranded.attempt);
  requireState(snapshot.verified,'bad-recovery-snapshot');
  journal(home).append('intent',{...admission(manifest,'homolog',initial,stranded.attempt),
    prior,snapshot,authorization:stranded.authorization});
  await adapter.switchTo('homolog',manifest.payload);
  await reject('pending-recovery',ticket('blocked'),'recovery-required');
  const interrupted=await manager.recover('homolog');
  requireState(interrupted.restored===initial && interrupted.health.ok &&
    (await manager.recover('homolog')).action==='nothing-pending','interruption-replay');
  record('recovered',fingerprint({attempt:interrupted.attempt,restored:interrupted.restored,healthy:interrupted.health.ok}));
  const homolog=await manager.deploy(ticket('qualified'));
  const homologGate=reconciliation.record(manifest,'homolog',[homolog],baseline.manifest);
  record('homolog',homolog.digest,{gate:homologGate,count:homologGate.components.length});
  await reject('replay',ticket('qualified'),'attempt-already-recorded');
  // The operator cannot substitute a new digest between health and activation.
  const driftPath=join(home,'artifacts',manifest.payload.artifact+'.json');
  const pinned=readFileSync(driftPath);
  const refusedArtifact=async()=>{
    try{
      writeFileSync(driftPath,Buffer.concat([pinned,Buffer.from(' ')]));
      await reject('altered-after-homolog',ticket('tamper','replica',homolog.digest),'candidate-drift');
    }finally{writeFileSync(driftPath,pinned);}
  };
  await refusedArtifact();
  const replica=await manager.deploy(ticket('replicated','replica',homolog.digest));
  requireState(replica.artifact===homolog.artifact && replica.commit===homolog.commit,'release-rebuilt');
  const matrix=manifest.payload.reconciliation.body.payload.matrix;
  const nextRelease={...replica,health:'verified',reconciliation:{sequence:baseline.sequence+1,predecessor:baseline.manifest,
    candidate:manifest.manifestSha256,artifact:replica.artifact,replicaEvidence:replica.digest,homologEvidence:homolog.digest,
    analysis:approved.body.payload.analysis.revision,receipt:approved.body.manifestSha256,
    entries:matrix,matrix:fingerprint(matrix)}};
  const followup=laboratoryOrigin(plan,manifest.payload.composition,nextRelease,authority,2);
  const verified=await observeRelease(home,repo,adapter,followup,manifest.payload.composition,nextRelease);
  const next=resolveBaseline(plan,[origin.receipt,followup.receipt],followup.policy);
  requireState(next.status==='resolved' && next.baseline===result.commit,'new-origin-not-verified');
  const replicaGate=reconciliation.record(manifest,'replica',[replica],next.manifest);
  record('replica',replica.digest,{gate:replicaGate,count:replicaGate.components.length});
  const history=journal(home).events;
  const evidence=await consolidate(fixture,workspace,manifest,replica,history);
  record('projected',evidence.document,{count:evidence.components.length});
  const drift=await syncDevelopment({...dev.options,baseline:next,resolveProof:followup.resolveProof});
  requireState(!drift.eligible && drift.conflicts.some(item=>item.status==='dirty'),'work-in-progress-lost');
  // A separate idle cohort can consume the same proof. The leased DEV group
  // keeps its own origin and an outstanding reconciliation.
  const clean=join(home,'idle');
  mkdirSync(clean,{mode:0o700});
  const idleOptions={...dev.options,home:clean,baseline:next,resolveProof:followup.resolveProof,
    observe:target=>({owned:true,inUse:false,checkout:join(clean,target.id)})};
  const preview=await syncDevelopment(idleOptions);
  const grant=authority.approve({...preview,dryRun:false});
  const successor=await syncDevelopment({...idleOptions,apply:true,authorize:plan=>
    verifyProof(grant.approval,authority.approver,plan) && verifyProof(grant.control,authority.supervisor,plan)});
  requireState(head(successor.root)===result.commit && head(dev.prepared.root)===initial,'successor-drift');
  record('aligned',next.manifest,{count:drift.conflicts.length});
  const pending={revision:next.baseline,conflicts:drift.conflicts,origin:dev.prepared.subject};
  persist(join(home,'reconciliation.json'),pending,{immutable:true});
  const nextDemand=workspaceDemand(successor.root);
  const following=await registerDemand(fixture,nextDemand);
  const followingPin={id:following.cardId,version:following.revision,hash:following.document};
  const nextContext=await deliverFromLedger(fixture.pool,[cardPin,followingPin],{...host,
    required:[cardPin.id,followingPin.id],authorize:body=>[cardPin.hash,followingPin.hash].includes(body.hash),
    previous:delivery.manifest.entries.map(entry=>({...entry,policy:delivery.manifest.policy}))},fixture.projections);
  const reused=nextContext.manifest.entries.filter(entry=>entry.reason==='already-delivered').length;
  requireState(reused===1,'approved-context-not-reused');
  record('next-context',nextContext.manifestHash,{count:reused});
  verifiedEvidence.add(fingerprint({kind:'effective-state',receipt:next.manifest,candidate:candidateEvidence}));
  await advance('completed',next.manifest);
  return {ok:true,operation:'isolated-generation-rehearsal',environment:'laboratory',operationalAuthority:false,
    promotionAuthorized:false,workspace,baseline,observed,
    execution:{phase:stage.phase,sequence:stage.sequence,attempt:stage.attempt,receipts:stage.receipts,
      acceptance:stage.acceptance,reusedContext:reused,delivery:delivery.manifestHash,
      nextCard:following.cardId,nextContext:nextContext.manifestHash},development:{targets:dev.preview.observations,action:dev.prepared.action,
      origin:dev.prepared.subject,replay:true,tools},conflicts,
    candidate:{commit:result.commit,tree:result.tree,version:result.version,files:result.files,tag:manifest.payload.tag,
      artifact:manifest.payload.artifact,manifest:manifest.manifestSha256,checks:result.checks,context:result.context,service,
      consumers:result.consumers,gate:result.gate.decision,scope:result.gate.scope},
    reconciliation:reconciliation.summary(),evidence,refused,failures,recovery:{attempt:interrupted.attempt,reason:interrupted.reason,restored:interrupted.restored,
      healthy:interrupted.health.ok,idempotent:true},homolog,replica,history:history.map(({type,sequence,digest,target,attempt,phase,snapshot})=>
      ({type,sequence,digest,target,attempt,phase,backupVerified:snapshot?.verified})),
    next:{revision:next.baseline,manifest:next.manifest,verified,idle:successor.action,previous:head(dev.prepared.root),pending,eligible:drift.eligible,observations:drift.observations}};
}

export async function rehearse({monitor=null}={}){
  const home=mkdtempSync(join(tmpdir(),'orbit-see-'));
  const cleanup=[];
  try{
    const fixture=await install({after:callback=>cleanup.unshift(callback)});
    return await run(home,fixture,monitor);
  }finally{
    try{for(const close of cleanup)await close();}
    finally{rmSync(home,{recursive:true,force:true});}
  }
}
