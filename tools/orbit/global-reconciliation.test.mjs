import test from 'node:test';
import assert from 'node:assert/strict';
import {createVersionManifest,fingerprint} from './generation-baseline.mjs';
import {laboratoryAuthority} from './evolution-laboratory.mjs';
import {verifyHistoricalReview,supervisorInventory,analyzerPolicy,dependencyPlan,globalEvidence,validationPolicy,globalProjection,verifyTransition} from './global-reconciliation.mjs';
import {renderGlobalDashboard} from './reconciliation-observation.mjs';
import {loadWorkspaceConfig} from './workspace-config.mjs';
import {topology} from './topology.mjs';
import {compareReplay} from './p06-snapshot.mjs';
import {readFileSync} from 'node:fs';

const baseline='a'.repeat(40),commit='b'.repeat(40),tree='c'.repeat(40);
const api=()=>({id:'core',version:'1.0.0',source:fingerprint('domain'),contract:fingerprint('core/1'),dependencies:[]});
const product=(id,dependencies=[])=>({...api(),id,source:fingerprint(id),dependencies});
const graph=()=>[api(),product('plugin',['core']),product('plugin/extension',['plugin']),
  product('workspace',['plugin/extension']),product('product'),product('control')];
const rules={now:70,verifier:'test-runner',acceptance:'T39-48',configuration:'no-network',defaults:'service/v1'};
function validate(row){
  const tests=[{id:'source',status:'passed',evidenceHash:fingerprint([row.source,row.contract])}];
  return {status:'passed',key:row.key,evidence:fingerprint({key:row.key,tests}),tests,
    expires:10000,testedAt:30,verifier:rules.verifier};
}
const cache=records=>Object.fromEntries(records.map(row=>[row.id,row]));
const prior=cache(globalEvidence(dependencyPlan(graph(),{},validationPolicy(rules)),{},validate));
const run=(rows,previous=prior,scope={})=>dependencyPlan(rows,previous,validationPolicy(rules,scope));
const checks=rows=>rows.filter(row=>row.action==='revalidate').map(row=>row.id);
const touched=rows=>rows.filter(row=>row.changed).map(row=>row.id);

test('T39 T41 | one product, complete graph, execute precisely the uncached validation',()=>{
  const matrix=graph();
  matrix[4].source=fingerprint('new UI');
  const plan=run(matrix),executed=[];
  const records=globalEvidence(plan,prior,row=>{executed.push(row.id);return validate(row);});
  assert.deepEqual(executed,['product']);
  assert.deepEqual(touched(records),executed);
  assert.equal(records.length,matrix.length);
  for(const row of records)if(row.id!=='product')assert.equal(row.proof,prior[row.id].proof);
  globalEvidence(run(matrix,cache(records)),cache(records),()=>assert.fail('unexpected recheck'));
});

test('R10 | bind the reconciled checkpoint to the original event without rewriting P07',()=>{
  const read=file=>readFileSync(new URL('../../'+file,import.meta.url));
  const dir='Data Doc/GOAL_003_CONSOLIDADO/';
  const prior=JSON.parse(read(dir+'P07_EVIDENCE.json')).P06;
  assert.equal(prior.R10,'parcial');
  const policy=analyzerPolicy();
  assert.equal(policy.R10,'resolved');
  assert.equal(policy.referenceHash,prior.historicalReferenceHash);
  for(const suffix of ['P06_CHECKPOINT.json','P06_VERIFICACAO.json','P06_REPRODUCAO.json',
    'P06_CONCILIACAO.md','P06_FONTES/diff-analysis.mjs.txt','P07_EVIDENCE.json']){
    assert.throws(()=>verifyHistoricalReview(file=>file===dir+suffix?Buffer.from('{}'):read(file)),
      /historical-(receipt|input)-drift/);
  }
});

test('R10 | live line shifts preserve the original evidence and both replay adapters stay pinned',()=>{
  const read=file=>readFileSync(new URL('../../'+file,import.meta.url));
  for(const path of ['scripts/p06-replay.mjs','tools/orbit/p06-snapshot.mjs']){
    assert.throws(()=>verifyHistoricalReview(file=>file===path?Buffer.from('other'):read(file)),/replay-adapter-drift/);
  }
  const prior=JSON.parse(read('Data Doc/GOAL_003_CONSOLIDADO/P06_REPRODUCAO.json'));
  const live=structuredClone(prior);
  const first=Object.values(live.bindings)[0];
  first.current.import++;
  assert.equal(compareReplay(prior,live),1);
  for(const change of [
    value=>{value.groups--;},
    value=>{value.referenceHash='0'.repeat(64);},
    value=>{Object.values(value.bindings)[0].candidate.import++;},
    value=>{Object.values(value.bindings)[0].current.import=0;},
    value=>{delete Object.values(value.bindings)[0].current.plugin;}
  ]){
    const tampered=structuredClone(live);
    change(tampered);
    assert.throws(()=>compareReplay(prior,tampered));
  }
});

test('T42 T43 | transitively invalidate contracts, migrations, configuration and the acceptance rule, including cycles',()=>{
  for(const field of ['contract','migrations','configuration','version']){
    const rows=graph();
    rows[1][field]='updated';
    assert.deepEqual(checks(run(rows)),['plugin','plugin/extension','workspace']);
  }
  const local=run(graph(),prior,{plugin:'new-functional-review'});
  assert.deepEqual(touched(local),[]);
  assert.deepEqual(checks(local),['plugin','plugin/extension','workspace']);
  const shared=graph();
  shared[0].source=fingerprint('v2');
  assert.deepEqual(checks(run(shared)),['core','plugin','plugin/extension','workspace']);
  assert.deepEqual(run(shared)[3].invalidatedBy,['core']);
  shared[1].dependencies.push('workspace');
  assert.deepEqual(checks(run(shared)),['core','plugin','plugin/extension','workspace']);
  for(const field of ['configuration','acceptance','verifier']){
    const criteria=validationPolicy({...rules,[field]:'rotated'});
    assert.equal(checks(dependencyPlan(graph(),prior,criteria)).length,graph().length);
  }
});

test('T39 T44 | discover new components and fail closed on absent inputs, incompatibility, incomplete scope and proof drift',()=>{
  const rows=graph().concat(product('new-app',['core']));
  assert.deepEqual(checks(run(rows)),['new-app']);
  assert.throws(()=>run(rows.concat(api())),/coverage/);
  assert.throws(()=>run(rows.concat(product('x',['unknown']))),/dependency/);
  assert.throws(()=>run(rows.concat({...api(),id:'incomplete',contract:null})),/missing-input/);
  assert.throws(()=>run(rows.concat({...api(),id:'incomplete',source:null})),/missing-input/);
  assert.throws(()=>globalEvidence(run(rows),prior,()=>null),/mandatory-evidence/);
  for(const mutate of [p=>p.status='failed',p=>p.tests[0].status='failed',p=>p.tests=[],p=>p.expires=70,
      p=>p.verifier='untrusted',p=>p.key=fingerprint('other'),p=>p.testedAt=99999]){
    const source=structuredClone(prior);
    mutate(source.product.proof);
    assert.deepEqual(checks(run(graph(),source)),['product']);
  }
  assert.throws(()=>globalEvidence(run(rows),prior,row=>{
    const proof=validate(row);
    proof.tests[0].status='skipped';
    return proof;
  }),/mandatory-evidence/);
});

function homologated(){
  const authority=laboratoryAuthority(),tag='laboratory/2.0.0',artifact=fingerprint('sealed'),version='2.0.0';
  const body={operation:'candidate-only',environment:'laboratory',origin:fingerprint('baseline'),
    commit,version,tag,artifact,configuration:fingerprint('settings'),files:['src/runtime.ts'],
    composition:{tree,hash:fingerprint('image')},gate:fingerprint('ig')};
  const matrix=Object.values(prior).map(item=>({...item,release:{artifact,commit,version,tag}}));
  const gate={previousSource:fingerprint('old-source'),schema:'orbit.global-reconciliation/1',issuer:'forge',authority:'control',stage:'laboratory',
    decision:'approved',origin:body.origin,parent:baseline,sequence:4,revision:commit,tree,source:body.composition.hash,
    diff:fingerprint(body.files),version,tag,artifact,settings:body.configuration,gate:body.gate,
    policy:fingerprint('policy'),desired:fingerprint('desired'),observed:fingerprint('observed'),
    contract:fingerprint('inventory'),analysis:{revision:fingerprint('DA')},scope:matrix.map(item=>item.id),
    matrix,matrixHash:fingerprint(matrix),observedAt:50,expires:1000};
  const signed=createVersionManifest(gate);
  const manifest=createVersionManifest({...body,reconciliation:{body:signed,...authority.approve(signed)}});
  const homolog={digest:fingerprint('receipt'),verification:fingerprint('verified'),type:'healthy',target:'homolog',health:{ok:true},artifact,configuration:body.configuration,
    manifest:manifest.manifestSha256,commit};
  const observed={status:'resolved',healthy:true,checkedAt:45,hash:gate.previousSource,evidence:gate.observed,sequence:3,manifest:body.origin,baseline,live:gate.observed,policy:gate.policy,
    desired:gate.desired,contract:gate.contract,impact:gate.analysis.revision};
  return {manifest,observed,homolog,keys:{...authority,stage:'laboratory'}};
}

test('T44 T46 | verify exact approval, provenance, current state and identical bytes at the consuming boundary',()=>{
  const {manifest,keys,observed,homolog}=homologated();
  const check=(input=manifest,state=observed,port=homolog,at=80)=>verifyTransition(input,keys,state,port,at);
  assert.equal(check(),true);
  for(const key of ['impact','desired','live','policy','contract','manifest','sequence','baseline']){
    assert.throws(()=>check(manifest,{...observed,[key]:null}));
  }
  for(const key of ['artifact','manifest','commit','configuration','health']){
    assert.throws(()=>check(manifest,observed,{...homolog,[key]:null}));
  }
  assert.throws(()=>check(manifest,observed,homolog,1000));
  for(const key of ['artifact','configuration','files','origin','commit','version','tag','gate','reconciliation']){
    const forged=createVersionManifest({...manifest.payload,[key]:null});
    assert.throws(()=>check(forged,observed,null));
  }
  const candidate=structuredClone(manifest.payload);
  candidate.reconciliation.control=candidate.reconciliation.approval;
  assert.throws(()=>check(createVersionManifest(candidate),observed,null),/approval/);
  assert.throws(()=>verifyTransition(manifest,{...keys,stage:'prod'},observed,homolog,80),/global/);
});

test('T48 | missing, delayed, future and blocked events, safe HTML for registry values',()=>{
  const absent=globalProjection([]);
  assert.equal(absent.tokens,null);
  assert.equal(absent.status,'unknown');
  const events=[{at:100,stage:'homolog',gate:'blocked',targets:[],blockers:['<script>approve()</script>'],components:[]}];
  assert.equal(globalProjection(events,61000).status,'late');
  assert.equal(globalProjection(events,0).status,'unknown');
  assert.equal(globalProjection(events,120).tokens,null);
  const html=renderGlobalDashboard(events,120);
  assert.match(html,/blocked/);
  assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/<script>/i);
});

test('T05 T44 | all configured consumers and the product registry must match the topology',()=>{
  const plan=topology(),hosts=loadWorkspaceConfig(process.cwd()).runtimes;
  assert.ok(hosts.length>=4);
  const known=new Set(plan.targets.map(item=>item.component));
  assert.deepEqual([...known].sort(),['core','forge','gastro-oceanica','rumo','workspace']);
  assert.equal(plan.targets.length,15);
  for(const component of known)assert.deepEqual(plan.targets.filter(t=>t.component===component).map(t=>t.branch).sort(),
    [component,component+'-dev',component+'-hom']);
  const row=supervisorInventory(process.cwd(),plan.baseline,plan);
  assert.equal(row.kind,'supervisor');
  assert.equal(row.version,'main');
  assert.notEqual(row.source,plan.control.sourceHash);
  assert.throws(()=>supervisorInventory(process.cwd(),plan.baseline,{...plan,targets:[...plan.targets,{component:'control'}]}),
    /invalid-supervisor-placement/);
  assert.throws(()=>supervisorInventory(process.cwd(),plan.baseline,{...plan,supervisor:{...plan.supervisor,branch:'dev'}}),
    /invalid-supervisor-placement/);
  assert.ok(plan.acm.source && plan.control.operationalAuthority===false);
  assert.equal(new Set(plan.targets.map(item=>item.id)).size,plan.targets.length);
  assert.equal(JSON.parse(readFileSync('orbit.workspace.json','utf8')).schemaVersion,1);
});

test('production permits provider-free deployment only for a signed and confirmed local scope',()=>{
  const {manifest,observed,homolog,keys}=homologated();
  function transition(files,classification,live){
    const gate=createVersionManifest({...manifest.payload.reconciliation.body.payload,stage:'prod',
      connectivity:classification,diff:fingerprint(files)});
    const release=createVersionManifest({...manifest.payload,files,environment:'prod',
      reconciliation:{body:gate,...keys.approve(gate)}});
    return verifyTransition(release,{...keys,stage:'prod'},{...observed,...live},
      {...homolog,manifest:release.manifestSha256},80);
  }
  const local={connectivity:'local-only'},files=['apps/web/Sidebar.tsx','src/plugins/ai/codex-provider.policy.spec.ts'];
  assert.equal(transition(files,'local-only',local),true);
  for(const live of [{},{...local,acm:{required:true}},{...local,acm:{healthy:false}}])
    assert.throws(()=>transition(files,'local-only',live),/acm-required/);
  assert.throws(()=>transition(files,'required',local),/acm-required/);
  for(const file of ['src/plugins/ai/codex-provider.ts','services/acm/main.ts','providers/index.spec.ts',
    'api/oauth/client.ts','../escape','api/provider-sessions.ts','cloudflare-tunnel/index.ts']){
    assert.throws(()=>transition([file],'local-only',local),/acm-required/);
    assert.equal(transition([file],'required',{acm:{healthy:true}}),true);
  }
});
