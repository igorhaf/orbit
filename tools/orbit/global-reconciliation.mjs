// Forge-side extension of Integration Gate. No network, provider, host command
// or mutable runtime is selected by a candidate. Only the supervisor owns ports.
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import {dirty,head,git,hash,stamp,requireState,fingerprint,sourceComposition,
  createVersionManifest,verifyVersionManifest,verifyProof} from './generation-baseline.mjs';
import {loadWorkspaceConfig} from './workspace-config.mjs';
import {inspectImpactGraph} from './catalog.mjs';
import {impactDigest,impactReviewReasons} from './impact-evidence.mjs';
import {destination,valueInventory} from './architecture/value-gate.mjs';
import {connectivityReady} from '../../control/connectivity.mjs';
import {controlContract} from './control-registry.mjs';
import {topology} from './topology.mjs';
import {checkpointScript,replayFile} from './p06-snapshot.mjs';
import {registry} from './architecture/registry.mjs';

const host=resolve(import.meta.dirname,'../..');
const digest=value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
const equal=(a,b)=>fingerprint(a)===fingerprint(b);
const sorted=values=>[...new Set(values)].sort();
const byId=rows=>Object.fromEntries(rows.map(item=>[item.id,item]));
const sources=['diff-analysis','impact-evidence','knowledge-impact','integration-gate','verify','catalog'];
// The host pins both sides of the recovered handoff. A checkout cannot
// replace a receipt together with its self-declared analyzer revision.
export const historicalInputs=Object.freeze({
  "P06_CHECKPOINT.json": "87f246fa0af06abc2dbcec37942a4f6ca5076e8e97dab6d41b85da8e268516cc",
  "P06_VERIFICACAO.json": "5ac762083f9af8ec57304e4b0234237e9771a21ea27b25bc3062691ff09d5f0d",
  "P06_EVIDENCE.json": "28d500bbfad10d176446e372118215fcb6b792436dabe1d5ceae7a82e5a0bddf",
  "P07_CHECKPOINT.json": "f2038c4893e66433e59b1bed26876dc9940455c9a729be82f3936bc1e8ef56c8",
  "P07_EVIDENCE.json": "7383a69d0be808070cf9660c3c9e52bd6bd697d34a9f98ececda842d146ddf03"
});

// The versioned P07 checkpoint is a revision reference, not an exemption from
// checking the exact candidate. P07 preserves the original partial decision.
const archivedInputs=Object.freeze({
  "Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P04_CHECKPOINT.json": "891908c8c188ffa91a8c59aae4f1a91a22f8740357fee60566ada0610a03808d",
  "Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P04_EVIDENCE.json": "04b210dfd02f18653e3eddde209a5db3084b5fc228bf4c457c25e81b23a49849",
  "Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P05_CHECKPOINT.json": "9ed785f9d5191a5a49b4cffb291d2708ca93690c450acefd2c0687729932b526",
  "Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P05_EVIDENCE.json": "47cf37616bf8cec8941291bf017b5d1c262f56bd0b8d99dd7ba26a07594b0d8a",
  "Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P06_CHECKPOINT.json": "7ff31779795749a21bd7fd77cb59d7b2c6b8b0f0d97eab2ef8d45a6f7a49e090"
});
// The replay entry point now uses the committed historical executable and an
// isolated second snapshot. Bind both adapters separately from the P06 inputs.
const replayAdapters=Object.freeze({
  [replayFile]:'b5c7f1e7f6553e9700ccf40cd70a184f7dfcd6679fdfefaafe6dfbbba8b9854a',
  'tools/orbit/p06-snapshot.mjs':'ee8ea35056920c403c3abe126d2bc8af6be3429b7637b3e86fc2938cae7ea853'
});
// Read once and parse the exact verified bytes. This check is not a grant.
// The gate always uses the host directory, never a candidate-supplied path.
export function verifyHistoricalReview(read){
  const dir='Data Doc/GOAL_003_CONSOLIDADO/';
  const receipts={};
  for(const [file,expected] of Object.entries(historicalInputs)){
    const bytes=read(dir+file);
    requireState(hash(bytes)===expected,'historical-receipt-drift:'+file);
    receipts[file]=JSON.parse(bytes);
  }
  for(const [name,expected] of Object.entries(archivedInputs))
    requireState(hash(read(name))===expected,'archive-receipt-drift:'+name.split('/').at(-1));
  const checkpoint=receipts['P06_CHECKPOINT.json'],proof=receipts['P06_VERIFICACAO.json'];
  const history=receipts['P07_EVIDENCE.json'].P06;
  // Only evidence inputs participate. Dispatcher and documentation tooling may evolve.
  for(const [file,expected] of Object.entries(proof.inputs)){
    if(!file.startsWith('Data Doc/') && !file.startsWith('scripts/p06-'))continue;
    const bytes=file===replayFile?checkpointScript():read(file);
    requireState(hash(bytes)===expected,'historical-input-drift:'+file);
  }
  for(const [file,expected] of Object.entries(replayAdapters))
    requireState(hash(read(file))===expected,'replay-adapter-drift:'+file);
  requireState(checkpoint.goal==='P06' && checkpoint.status==='validado' &&
    checkpoint.input_fingerprint===historicalInputs['P06_VERIFICACAO.json'] &&
    checkpoint.tests.some(row=>row.id==='R10' && row.status==='pass') &&
    proof.previousCheckpoint==='3683f51a82bd2310835e6af975d21a6e9747b19f2c4905a53126a49a99c25ad6' &&
    proof.referenceHash===history.historicalReferenceHash && digest(proof.referenceHash),
    'P06-reconciliation-unverified');
  const next=receipts['P07_CHECKPOINT.json'];
  requireState(next.status==='validado' && next.tests.some(row=>row.id==='R11' && row.status==='pass'),
    'P07-analysis-revision-unverified');
  return {R10:'resolved',referenceHash:proof.referenceHash,analyzer:history.analyzerSha256};
}

export function analyzerPolicy(){
  const review=verifyHistoricalReview(file=>readFileSync(join(host,file)));
  requireState(stamp(join(import.meta.dirname,'diff-analysis.mjs'))===review.analyzer,'P07-analysis-revision-unverified');
  return {...review,previousInputs:fingerprint([archivedInputs,historicalInputs,replayAdapters]),checkpoint:historicalInputs['P07_CHECKPOINT.json'],
    validators:Object.fromEntries(sources.map(id=>[id,stamp(join(import.meta.dirname,id+'.mjs'))]))};
}

function inspectRevision(root,baseline,gate,files){
  const graph=files.some(file=>destination(file))?valueInventory():null;
  const delta=inspectImpactGraph(root,loadWorkspaceConfig(root),files,{reference:baseline,graph});
  const revision=impactDigest(delta);
  const current=gate?.impact;
  requireState(Array.isArray(current?.reviewReasons) && current.reviewReasons.length===0 &&
    typeof gate.milestone==='string' && files.every(file=>!file.includes('\n')),'unverified-local-review');
  // Architecture decisions form part of the reviewed tree but carry no code.
  const documented='docs/architecture/value/'+gate.milestone+'.json';
  const unknown=delta.unknownFiles??[];
  // The DA treats the host manifest as unclassified. Its complete shared
  // projection is checked by inspectShared and by the catalog below.
  requireState(unknown.every(file=>file==='orbit.workspace.json' ||
    file===documented && gate.architectureValue.adr===file &&
    gate.architectureValue.status==='accepted' && /^see-[a-f0-9-]{36}$/.test(gate.milestone)),
    'unclassified-impact-review-required');
  requireState(gate?.operation==='integration-gate' && ((gate.scope==='candidate' && gate.ok && gate.decision==='approved' && !gate.blockers.length) ||
      (gate.scope==='promotion' && gate.globalGate?.localPreflight===true &&
       equal(gate.blockers,[{code:'global-reconciliation-required'}]))) &&
    gate.index && gate.candidate.head===baseline && gate.stagedTree===headTree(root) &&
    gate.review.current && gate.review.fingerprint,'candidate-review-required');
  requireState(!impactReviewReasons(delta).length && !current.reviewReasons.length &&
    current.impactDigest===revision &&
    current.knowledgeImpact?.status==='observed' && current.knowledgeImpact.impactDigest===revision &&
    gate.verification.length && gate.verification.every(check=>check.impactDigest===revision &&
      check.status==='passed' && digest(check.evidenceHash) && digest(check.sourceHash)),'impact-revision-or-proof-gap');
  requireState(!gate.architectureValue.blockers.length && ['accepted','outside-scope'].includes(gate.architectureValue.status),
    'architecture-value-required');
  return {revision,checks:gate.verification,fitness:fingerprint(gate.architectureValue),
    consumers:delta.runtimes.map(row=>row.id),knowledge:fingerprint(current.knowledgeImpact)};
}
const headTree=root=>git(root,'rev-parse','HEAD^{tree}');

// The independent supervisor is versioned on main, outside the 15 product
// targets. Its live source must participate in proof invalidation alongside
// the historical Control candidate without inheriting its deployment status.
export const supervisorInputs=Object.freeze(['control','scripts/control-observe.sh','scripts/provision-control-git.mjs',
  'tools/orbit/control-registry.mjs','tools/orbit/control','orbit.composition.json']);
export function supervisorInventory(root,revision,plan){
  const control=controlContract(),{supervisor}=plan;
  requireState(supervisor?.repository==='orbit'&&supervisor.branch==='main'&&equal(supervisor.stages,['main'])&&
    supervisor.path==='control'&&supervisor.bios==='control/bios.mjs'&&control.repository===supervisor.repository&&
    control.stages.length===1&&control.stages[0].branch===supervisor.branch&&
    !plan.targets.some(target=>target.component==='control'),'invalid-supervisor-placement');
  const files=git(root,'ls-tree','-r',revision,'--',...supervisorInputs);
  const paths=new Set(files.split('\n').map(row=>row.split('\t')[1]));
  requireState([supervisor.bios,'control/native-promotions.mjs','control/observe.mjs','control/traffic-service.mjs',
    'scripts/control-observe.sh',control.evidence].every(file=>paths.has(file)),'missing-supervisor-source');
  return {id:'control',kind:'supervisor',path:supervisor.path,version:supervisor.branch,source:hash(files),
    contract:fingerprint({control,supervisor}),dependencies:[]};
}

// The catalog is walked once. Reuse its registered projection instead of
// inventing a second plugin discovery algorithm.
export function inventoryAt(root,plan=topology(),{preview=false}={}){
  requireState(preview || !dirty(root),'dirty-candidate');
  const components=[],paths=new Map();
  const composition=sourceComposition(root,(catalog,config)=>{
    for(const runtime of catalog.runtimes)paths.set(runtime.id,runtime.plugins.filter(row=>row.registered));
  });
  requireState(preview || !composition.differences.length,'incompatible-catalog-or-projection');
  const config=loadWorkspaceConfig(root);
  const apps=new Map(plan.targets.filter(row=>row.stage==='prod').map(row=>[row.path,row.component]));
  const shared=byId(composition.sharedPackages);
  const projections=new Map(config.runtimes.map(row=>[row.id,[]]));
  for(const pkg of config.sharedPackages){
    const info=shared[pkg.id];
    requireState(info?.version && info.integrity,'incomplete-package:'+pkg.id);
    const id=pkg.path==='packages/orbit-core'?'core':pkg.id;
    components.push({id,kind:'shared',path:pkg.path,version:info.version,source:composition.components[pkg.id],
      contract:info.integrity,dependencies:[]});
    for(const runtime of config.runtimes){
      if(pkg.files.some(row=>!row.runtimes || row.runtimes.includes(runtime.id)))projections.get(runtime.id).push(id);
    }
  }
  const blobs=new Map(git(root,'ls-tree','-r','--full-tree',composition.revision,'--',...composition.runtimes.map(row=>row.app+'/apps/api/src')).split('\n').map(entry=>{
    const [metadata,path]=entry.split('\t');
    return [path,metadata];
  }));
  const directories=new Map();
  for(const [file,object] of blobs){
    if(!file)continue;
    const folder=file.slice(0,file.lastIndexOf('/')+1);
    if(!directories.has(folder))directories.set(folder,[]);
    directories.get(folder).push([file,object]);
  }
  const directoryHashes=new Map([...directories].map(([path,items])=>[path,fingerprint(items)]));
  for(const runtime of composition.runtimes){
    const name=apps.get(runtime.app)??runtime.id;
    const plugins=paths.get(runtime.id);
    const ids=plugins.map(row=>name+'/'+row.id);
    components.push({id:name,runtime:runtime.id,path:runtime.app,kind:'application',version:runtime.version,
      source:runtime.tree,contract:runtime.contract,dependencies:sorted([...projections.get(runtime.id),...ids]),
      migrations:runtime.migrations,configuration:fingerprint([runtime.dependencies,runtime.projection,runtime.api])});
    for(const plugin of plugins){
      const packageRoot=plugin.path.slice(0,plugin.path.lastIndexOf('/')+1);
      const source=blobs.has(plugin.path)?directoryHashes.get(packageRoot):null;
      const contract=JSON.parse(JSON.stringify({api:plugin.coreCompatibility,events:plugin.events,
        parent:plugin.parentPlugin??null,capabilities:plugin.capabilities}));
      components.push({id:name+'/'+plugin.id,kind:'plugin',path:plugin.path,source,version:plugin.version,
        contract:fingerprint(contract),dependencies:sorted([...plugin.dependencies,...(plugin.parentPlugin?[plugin.parentPlugin]:[])]
          .map(dep=>name+'/'+dep).concat('core'))});
    }
  }
  const acm=plan.acm;
  components.push(supervisorInventory(root,composition.revision,plan));
  // G18 owns the future migration. Observe the actual Forge provider now.
  const provider=git(root,'ls-tree',composition.revision,'--',acm.source);
  components.push({id:'acm',kind:'connection',path:acm.source,version:acm.status,
    source:provider?hash(provider):null,contract:fingerprint(acm),dependencies:[]});
  const registered=sorted(plan.targets.map(t=>t.component));
  const included=new Set(components.map(c=>c.id));
  requireState(components.length===included.size && registered.every(id=>included.has(id)),'incomplete-registered-scope');
  requireState(head(root)===composition.revision && (preview||!dirty(root)),'inventory-drift');
  return {composition,components:components.sort((a,b)=>a.id.localeCompare(b.id,'en')),
    registered,architecture:fingerprint(registry),topology:fingerprint({targets:plan.targets,supervisor:plan.supervisor})};
}

// A component digest is a build input. A proof key also covers the complete
// dependency closure, including cycles, and the independent validation policy.
function completeProof(proof,key){
  return proof?.status==='passed' && proof.key===key && digest(proof.evidence) &&
    Array.isArray(proof.tests) && proof.tests.length>0 &&
    proof.tests.every(test=>test?.status==='passed' && test.id && digest(test.evidenceHash)) &&
    proof.evidence===fingerprint({key,tests:proof.tests});
}

export function dependencyPlan(rows,previous,policy){
  const index=new Map(rows.map(row=>[row.id,row]));
  requireState(index.size===rows.length && rows.length>0 && rows.every(row=>typeof row.id==='string' &&
    /^[a-z0-9@][a-z0-9./@_-]{0,200}$/.test(row.id) && !Object.hasOwn(Object.prototype,row.id)),'invalid-coverage');
  const keys=new Map();
  for(const row of rows){
    requireState(row.version && row.source && row.contract && Array.isArray(row.dependencies),'missing-input:'+row.id);
    keys.set(row.id,fingerprint({row,policy:policy.components[row.id]??policy.defaults,
      validator:policy.validator,acceptance:policy.acceptance,configuration:policy.configuration}));
  }
  return rows.map(row=>{
    const dependencies=new Set([row.id]);
    for(const id of dependencies){
      requireState(index.has(id),'unresolved-dependency:'+id);
      for(const dependency of index.get(id).dependencies)dependencies.add(dependency);
    }
    const inputs=sorted(dependencies).map(id=>[id,keys.get(id)]);
    const key=fingerprint(inputs),prior=previous[row.id];
    const stale=prior?.key!==key || !completeProof(prior.proof,key) || !policy.valid(prior.proof);
    return {...row,key,changed:prior?.source!==row.source || prior?.version!==row.version,
      action:stale?'revalidate':'reuse',invalidatedBy:inputs.filter(([id,value])=>previous[id]?.input!==value).map(([id])=>id),
      input:keys.get(row.id)};
  });
}

export function globalEvidence(plan,previous,validate){
  const records=[];
  for(const row of plan){
    const proof=row.action==='reuse'?previous[row.id].proof:validate(row);
    requireState(completeProof(proof,row.key),
      'mandatory-evidence-missing:'+row.id);
    records.push({...row,proof});
  }
  return records;
}

// The reviewer and the supervisor bind evidence independently. A cache file,
// an artifact digest or a caller-controlled "approved" boolean grants nothing.
export function certifySet(manifest,keys,expected,now=Date.now()){
  requireState(verifyVersionManifest(manifest?.body) && !keys.approver.equals(keys.supervisor) &&
    verifyProof(manifest.approval,keys.approver,manifest.body) &&
    verifyProof(manifest.control,keys.supervisor,manifest.body),'unverified-global-approval');
  const body=manifest.body.payload;
  requireState(body.schema==='orbit.global-reconciliation/1' && body.stage===keys.stage &&
    body.decision==='approved' && body.issuer==='forge' && body.origin===expected.origin &&
    body.revision===expected.revision && body.artifact===expected.artifact &&
    body.settings===expected.settings && body.gate===expected.gate && body.tree===expected.tree &&
    body.authority==='control' && body.sequence===expected.sequence &&
    Number.isSafeInteger(now) && Number.isSafeInteger(body.observedAt) && Number.isSafeInteger(body.expires) &&
    body.observedAt<=now && now<body.expires && body.expires-body.observedAt<=300000 &&
    digest(body.matrixHash) && body.matrixHash===fingerprint(body.matrix) &&
    body.matrix.length && equal(body.scope,body.matrix.map(row=>row.id)) &&
    body.matrix.every(row=>row.dependencies.every(id=>body.scope.includes(id))) &&
    new Set(body.scope).size===body.scope.length && digest(body.analysis?.revision) &&
    body.matrix.every(row=>completeProof(row.proof,row.key) && row.proof.testedAt<=now && row.proof.expires>now &&
      digest(row.release?.artifact) && row.release.commit && row.version && row.contract),
    'global-composition-expired-or-drifted');
  return body;
}

export function verifyTransition(manifest,policy,observed,homolog,now=Date.now()){
  const body=manifest.payload;
  requireState(verifyVersionManifest(manifest) && body.operation==='candidate-only','unsealed-release');
  // Each hop rechecks the bytes and the independently witnessed live state.
  requireState(observed.healthy && observed.checkedAt<=now && now-observed.checkedAt<=60000 &&
    observed.hash && digest(observed.evidence),'expired-transition-observation');
  const expected={origin:body.origin,revision:body.commit,tree:body.composition.tree,gate:body.gate,
    artifact:body.artifact,settings:body.configuration,sequence:observed.sequence+1};
  const accepted=certifySet(body.reconciliation,policy,expected,now);
  requireState(accepted.source===body.composition.hash && accepted.stage===body.environment &&
    accepted.version===body.version && accepted.tag===body.tag && accepted.diff===fingerprint(body.files) &&
    observed.status==='resolved' && observed.manifest===body.origin && observed.baseline===accepted.parent &&
    observed.hash===accepted.previousSource && observed.live===accepted.observed && observed.policy===accepted.policy && observed.desired===accepted.desired &&
    observed.contract===accepted.contract && observed.impact===accepted.analysis.revision,
    'unreconciled-global-state');
  if(policy.stage==='prod')requireState(connectivityReady(observed,accepted.connectivity,body.files),
    'acm-required-for-connected-release');
  if(homolog){
    requireState(digest(homolog.digest) && digest(homolog.verification),'missing-approved-receipt');
    requireState(homolog.manifest===manifest.manifestSha256 && homolog.artifact===accepted.artifact &&
      homolog.commit===accepted.revision && homolog.configuration===accepted.settings &&
      homolog.health?.ok && homolog.target==='homolog' && homolog.type==='healthy','homolog-content-drift');
  }
  return true;
}

export function validationPolicy(criteria,components={}){
  return {validator:fingerprint([analyzerPolicy(),stamp(import.meta.filename),criteria.verifier]),configuration:criteria.configuration,
    defaults:criteria.defaults,acceptance:criteria.acceptance,components,
    valid:(proof,when=criteria.now)=>proof.expires>when && proof.testedAt<=when && proof.testedAt<proof.expires &&
      proof.expires-proof.testedAt<=86400000 && proof.verifier===criteria.verifier};
}

export function reconcileCandidate({baseline,prior,observed,desired,root,candidate,policy,validator,measure,clock=Date.now}){
  const before=clock(),{payload:body}=candidate;
  requireState(candidate.payload.reconciliation===undefined &&
    policy.validation.verifier && policy.validation.configuration && policy.validation.defaults &&
    digest(policy.validation.acceptance) && policy.validation.components &&
    measure && typeof validator==='function','incomplete-mandatory-policy');
  requireState(verifyVersionManifest(candidate) && baseline.status==='resolved' && baseline.baseline===prior.composition.revision &&
    baseline.manifest===body.origin && prior.baseline===baseline.manifest && prior.anchor===policy.originDigest && prior.anchor===fingerprint({manifest:baseline.manifest,composition:prior.composition.hash,matrix:prior.matrixHash}) &&
    prior.matrixHash===fingerprint(prior.matrix),'unverified-global-baseline');
  requireState(body.environment===policy.stage && body.commit===head(root) && !dirty(root) &&
    git(root,'rev-list','--parents','-1',body.commit)===body.commit+' '+baseline.baseline &&
    git(root,'rev-parse','refs/heads/'+body.branch)===body.commit,'candidate-origin-drift');
  const delta=git(root,'diff','--name-only','--no-renames',baseline.baseline,body.commit).split('\n').sort();
  requireState(equal(delta,body.files) && delta.length && equal(policy.approvedFiles,delta),'unauthorized-delta');
  requireState(typeof policy.originDigest==='string' && measure && validator &&
    digest(policy.validation?.configuration) && digest(policy.validation.acceptance) && policy.validation.defaults &&
    policy.validation.verifier && policy.validation.components,'invalid-validation-contract');
  const analysis=inspectRevision(root,baseline.baseline,policy.gate,delta);
  requireState(body.gate===fingerprint(policy.gate) && analysis.revision===policy.impact &&
    equal(body.checks,analysis.checks.map(({id,evidenceHash})=>({id,evidenceHash}))),
    'impact-attestation-drift');
  requireState(policy.stage==='laboratory' || policy.stage==='prod' && body.operation==='release-only',
    'non-promotable-stage');
  const state=inventoryAt(root,policy.topology);
  requireState(equal(body.composition,state.composition),'candidate-inventory-drift');
  requireState(state.architecture===policy.architecture && state.topology===policy.registry,'registry-drift');
  requireState(state.composition.hash===desired.hash && desired.revision===body.commit &&
    desired.impactDigest===analysis.revision && desired.authority==='approved' && desired.status==='aligned','desired-state-drift');
  requireState(observed.healthy && observed.manifest===baseline.manifest && observed.baseline===baseline.baseline && observed.hash===prior.composition.hash &&
    observed.evidence && observed.checkedAt<=before && before-observed.checkedAt<=60000,'live-drift');
  if(policy.stage==='prod'){
    requireState(policy.topology.control.operationalAuthority===true,
      'production-handover-incomplete');
    requireState(analyzerPolicy().R10==='resolved' && policy.gate.globalGate?.localPreflight && policy.gate.scope==='promotion',
      'production-pending-historical-reconciliation');
    requireState(policy.gate.scope==='promotion' && policy.gate.desiredState?.state==='DESIRED_CHECKS_ALIGNED' &&
      policy.gate.desiredState.impactDigest===analysis.revision && policy.gate.desiredState.specHash===desired.specHash &&
      policy.gate.desiredState.independent && policy.gate.desiredState.authority==='approved' &&
      observed.control?.stage==='prod' && observed.control.authority===true && observed.control.commit &&
      connectivityReady(observed,policy.connectivity,delta,policy.topology.acm.status==='active') &&
      policy.historicalReview==='resolved','live-global-approval-required');
  }else requireState(policy.stage==='laboratory','unapproved-supervisor');
  requireState(prior.matrix.length===policy.previousScope.length && equal(prior.matrix.map(row=>row.id),policy.previousScope) && new Set(prior.matrix.map(row=>row.id)).size===prior.matrix.length &&
    prior.matrix.every(item=>item.source && item.release && item.release.commit && item.release.tag && item.release.version &&
      digest(item.release.artifact)),'incomplete-baseline-selection');
  const previous=byId(prior.matrix);
  const active=new Set(state.components.map(row=>row.id));
  const removed=prior.matrix.filter(row=>!active.has(row.id));
  requireState(!removed.length,'component-removal-needs-review');
  requireState(baseline.sequence>=1 && Number.isSafeInteger(baseline.sequence) && state.components.length>=prior.matrix.length,
    'invalid-baseline-sequence');
  const changedPaths=delta.filter(path=>!state.components.some(row=>path===row.path||path.startsWith(row.path+'/')));
  const policyInputs={...policy.validation,now:before};
  const validation=validationPolicy(policyInputs,policy.validation.components);
  // The authority pins toolchain, thresholds, commands and proof issuer.
  // New cross-cutting files need a reviewed impact disposition.
  const outside=changedPaths.filter(file=>file!=='docs/architecture/value/'+policy.gate.milestone+'.json' && file!=='orbit.workspace.json');
  requireState(outside.every(file=>digest(policy.dispositions?.[file])),'unapproved-noncomponent-input');
  const plan=dependencyPlan(state.components,previous,validation);
  const contracts=state.components.filter(row=>row.kind==='plugin'||row.kind==='application');
  for(const row of contracts){
    requireState(row.runtime || row.path && row.dependencies.includes('core'),'unscoped-dependency:'+row.id);
  }
  const matrix=globalEvidence(plan,previous,request=>{
    const proof=validator(request);
    requireState(validation.valid(proof,clock()),'stale-validation:'+request.id);
    return proof;
  });
  const publish=matrix.filter(row=>row.changed && row.kind==='application').map(row=>row.runtime);
  const gates=new Set(analysis.consumers);
  requireState(matrix.filter(row=>row.kind==='application' && row.changed).every(row=>gates.has(row.runtime)),
    'consumer-not-validated-by-da');
  requireState(body.artifact===measure.artifact && measure.verified && equal(sorted(publish),sorted(measure.targets)),
    'unverified-artifact-coverage');
  const revisions=matrix.map(row=>{
    const old=previous[row.id];
    // Refreshing a proof preserves the release pins of input-identical bytes.
    const release=row.changed?{commit:body.commit,tag:body.tag,version:body.version,
      artifact:measure.artifacts[row.id]}:old.release;
    requireState(release?.commit && release.tag && release.version && digest(release.artifact),'unpinned-component:'+row.id);
    return {...row,release};
  });
  requireState(!dirty(root) && head(root)===body.commit && clock()>=before && clock()-observed.checkedAt<=60000,'changed-after-reconciliation');
  const payload={previousSource:prior.composition.hash,schema:'orbit.global-reconciliation/1',issuer:'forge',authority:'control',stage:policy.stage,
    decision:'approved',origin:body.origin,parent:baseline.baseline,sequence:baseline.sequence+1,
    ...(policy.stage==='prod'?{connectivity:policy.connectivity==='local-only'?'local-only':'required'}:{}),
    revision:body.commit,tree:body.composition.tree,source:body.composition.hash,diff:fingerprint(delta),
    version:body.version,tag:body.tag,artifact:body.artifact,settings:body.configuration,gate:body.gate,
    policy:fingerprint(policy.validation),desired:fingerprint(desired),observed:observed.evidence,
    contract:fingerprint([state.topology,state.architecture]),analysis,scope:revisions.map(row=>row.id),
    matrix:revisions,matrixHash:fingerprint(revisions),crossCuttingFiles:changedPaths,
    observedAt:before,expires:Math.min(before+300000,observed.checkedAt+60000,...revisions.map(row=>row.proof.expires))};
  return createVersionManifest(payload);
}

export function globalProjection(events,now=Date.now()){
  const last=events.at(-1);
  if(!last)return {status:'unknown',tokens:null,observedAt:null,gate:'unknown',baseline:null};
  const delay=now-last.at;
  return {status:delay<0?'unknown':delay>60000?'late':'observed',ageMs:delay<0?null:delay,
    observedAt:last.at,gate:last.gate,versions:last.versions,cycle:last.stage,blockers:last.blockers,
    targets:last.targets,components:last.components,baseline:last.baseline,
    measured:last.measured,tokens:last.measured?.tokens??null,avoidedInference:null,
    revalidated:last.revalidated,reused:last.reused,nodes:last.nodes,proof:last.referenceHash,durationMs:last.durationMs};
}

export function globalEvent(payload,{stage,baseline,targets,blockers=[],started,measured}){
  const nodes=registry.nodes.map(row=>row.id);
  const verifiedIds=['gate','git','control','forge','oam','delivery'];
  requireState(verifiedIds.every(id=>nodes.includes(id)),'unregistered-gate-telemetry');
  const components=payload.matrix.map(row=>({id:row.id,version:row.version,source:row.source,dependencies:row.dependencies,
    componentVersion:row.version,kind:row.kind,expected:row.key,contract:row.contract,
    action:row.action,invalidatedBy:row.invalidatedBy,proof:row.proof.evidence,...row.release}));
  return {schema:'orbit.grg-event/1',component:'gate',nodes:verifiedIds,
    cycleId:payload.gate,componentIndex:payload.scope,hostAuthority:payload.authority,
    topology:payload.contract,gateHash:payload.gate,matrixHash:payload.matrixHash,analysis:payload.analysis.revision,
    referenceHash:createVersionManifest(payload).manifestSha256,at:Date.now(),stage,baseline,targets,components,blockers,
    gate:blockers.length?'blocked':payload.decision,measured,versions:{dev:payload.parent,candidate:payload.revision},
    durationMs:Math.round(performance.now()-started),deterministic:components.length,
    revalidated:components.filter(item=>item.action==='revalidate').map(item=>item.id),
    reused:components.filter(item=>item.action==='reuse').map(item=>item.id)};
}
