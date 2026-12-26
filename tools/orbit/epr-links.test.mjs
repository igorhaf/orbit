import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {git as runGit} from './generation-baseline.mjs';
import {install} from './ucs-fixture.mjs';
import {digest} from './ucs-contract.mjs';
import {exampleMetadata} from './ucs-examples.mjs';
import {cardsJson,cardsJsonDDL} from './cards-json.mjs';
import {executionCheckpoints,executionCheckpointDDL} from './execution-checkpoint.mjs';
import {agentContinuity,agentContinuityDDL} from './agent-continuity.mjs';
import {routingLaboratory,task,scope as base,fixed,difference} from './mpr-laboratory.mjs';
import {routingCheckpoint} from './mpr-checkpoint.mjs';
import {effectivePolicy} from './mpr-policy.mjs';
import {executionLink} from './epr-links.mjs';
import {laboratoryWork} from './epr-laboratory.mjs';
import {performanceRegistry} from './epr.mjs';

import {cardCause} from './oke-sources.mjs';
import {knowledgePortal,portalAnnotations} from './knowledge-portal.mjs';
import {knowledgeLaboratory} from './oke-laboratory.mjs';

test('T29/T32 - link actual Card revision, EVR, confirmed checkpoint and pinned agent on private DEV PostgreSQL', {timeout:60000},async t=>{
  const fixture=await install(t);
  const {pool}=fixture;
  await pool.query(cardsJsonDDL);
  await pool.query(executionCheckpointDDL);
  await pool.query(agentContinuityDDL);
  const scope={...base,projectId:randomUUID()};
  const cardScope={runtimeId:scope.runtimeId,workspaceId:scope.workspaceId,projectId:scope.projectId,
    environment:'dev',repositoryId:randomUUID()};
  const job={...task,taskId:randomUUID(),executionId:randomUUID(),preparer:'preparer'};
  const root=mkdtempSync(join(tmpdir(),'orbit-epr-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>runGit(root,...args);
  git('init','--initial-branch=dev','--quiet');
  git('commit','--allow-empty','-qm','Fixture');
  const baseline=git('rev-parse','HEAD');
  const authorize=()=>true;
  const cards=cardsJson({pool,root,scope:cardScope,enabled:true,authorize});
  await pool.query('INSERT INTO cards (id,title,description) VALUES ($1,$2,$3)',[job.taskId,'Fixture','private-marker']);
  const metadata=exampleMetadata({visibility:{actors:['fixture'],products:['dev'],consumers:['OKE']}});
  const card={id:job.taskId,version:job.revision};
  const snapshot=await cards.snapshot({card,metadata});
  const verified=new Set();
  const runner=executionCheckpoints({pool,scope,authorize,verifyEvidence:proof=>verified.has(digest(proof))});
  const definition=digest('def');
  const instance={key:job.instanceKey,enabled:true,frozen:true};
  const agents=agentContinuity({pool,scope,namespace:'engineering',enabled:true,authorize,
    selectPrincipal:({identity})=>({agentId:identity.agent,policyHash:identity.policy,documentHash:definition,
      strategy:'pinned',attempts:[{strategy:'pinned',outcome:'accepted'}]}),readInstance:()=>instance});
  const checkpoint=routingCheckpoint({runner,agents,scope,verify:()=>true});
  const lab=await routingLaboratory(t,{scope,checkpoint});
  const pin=digest('epr');
  const identity={executionId:job.executionId,cardId:job.taskId,revision:job.revision,baseline,worktree:pin,
    contract:pin,objective:job.contextHash,criteria:['T29'],policy:effectivePolicy(scope,job,lab.layers).hash,agent:'principal',budget:2};
  let state=await runner.register(identity);
  state=await runner.lease(job.executionId,state.sequence,'preparer',60000);
  for(const phase of ['preparing','context-resolved'])
    state=await runner.transition(job.executionId,state.sequence,'preparer',phase,{receipt:pin});
  const confirm=checkpoint.confirm;
  checkpoint.confirm=async input=>{
    const state=await runner.read(job.executionId);
    const effectId=input.binding.effectId;
    verified.add(digest({kind:'effect',effectId,input:state.effects[effectId].input,receipt:input.result}));
    await confirm(input);
  };
  assert.equal((await lab.router.run(job)).status,'validated');
  const host={scope,job,cards,agents,runner,cardScope};
  await assert.rejects(executionLink(host),/unlinked-evr/);
  const offline=await knowledgeLaboratory(t,{fixture,scope:cardScope});
  offline.commit(2);
  const baseFacts=await offline.registry.publish(offline.notification('contract','checkout'));
  await offline.flush();
  const portal=knowledgePortal({engine:offline.registry,host:offline.host,
    annotations:await portalAnnotations(pool),allow:()=>true});
  const prior=await portal.capture({targets:['guide']});
  const original=await portal.read(prior,'oke-guide');
  await portal.annotate({version:prior,id:'oke-guide',base:original.document.signature,
    expected:0,body:'Conferir com o solicitante da jornada.'});
  writeFileSync(join(root,'api.json'),JSON.stringify({minimum:4,extra:'out-of-scope'}));
  git('add','api.json');
  git('commit','-qm','Update contract minimum');
  const evr=await cards.execution({card,executionId:job.executionId,attempt:1,baseline,tree:git('rev-parse','HEAD^{tree}'),
    status:'completed',snapshotHash:snapshot.body.hash,contextHash:job.contextHash,
    detail:{context:[fixed,difference]},ndjson:'',metadata});
  await assert.rejects(executionLink({...host,cardScope:{...cardScope,workspaceId:'other'}}),/foreign-card-scope/);
  const verify=await executionLink(host);
  const describe=ctx=>({...laboratoryWork(ctx),definition,instanceVersion:digest(instance),agent:'principal'});
  const registry=performanceRegistry({...lab.host,authorize,verify:ctx=>ctx.operation==='attest'?ctx.source==='fixture'&&ctx.actor==='peer':verify(ctx),describe,source:'laboratory'});
  const receipt=registry.ingest(job);
  const {run}=registry.read(job.executionId);
  assert.equal(run.cardEvidence,evr.body.hash);
  assert.equal(run.attempts[0].agentReceipt,digest(await agents.read(job.executionId,1)));
  assert.equal(registry.ingest(job),receipt);
  assert.doesNotMatch(JSON.stringify(run),/private-marker|Keep the required|Optional difference/);
  // T32 reuses the real G13 receipt, G16 checkpoint and G21 observation.
  const currentCheckpoint=await runner.read(job.executionId);
  const input={job,epr:registry,evr:evr.body,scope:cardScope,checkpoint:currentCheckpoint,
    verify:({item,receipt:review})=>item.hash===run.cardEvidence&&review===receipt};
  assert.throws(()=>cardCause(input),/unverified-card/);
  let expected=registry.read(job.executionId).revision;
  for(const [channel,value] of Object.entries({tests:true,engineering:true,independent:true,regression:false})){
    expected=registry.attest(job.executionId,{channel,value,actor:'peer',at:Date.now(),source:'fixture',expected,
      evidence:digest([channel,job.executionId,expected])});
  }
  const cause=cardCause(input);
  assert.equal(cause.quality,expected);
  assert.throws(()=>cardCause({...input,scope:{...cardScope,workspaceId:'foreign'}}),/unverified-card/);
  const reviewed=offline.commit(4);
  assert.equal(offline.git('rev-parse',reviewed+'^{tree}'),cause.tree);
  offline.state.receipt={id:cause.id,version:cause.version,hash:cause.hash};
  const changed=await offline.registry.publish({...offline.notification('contract','checkout'),cause:digest(cause)});
  assert.equal(changed.affected.length,4);
  assert.deepEqual(changed.invalidated,baseFacts.affected.map(row=>row.hash).sort());
  await offline.flush();
  const delivered=await offline.registry.slice(['guide'],offline.host);
  assert.equal(delivered.items[0].cause,digest(cause));
  assert.ok((await offline.registry.inspect('checkout')).origin.pins.some(pin=>pin.hash===evr.body.hash));
  assert.equal(delivered.items.at(-1).statements[0],'minimum = 4');
  assert.doesNotMatch(JSON.stringify(delivered),/private-marker|fixture-session|worktree|private-note/);
  const updated=await portal.capture({targets:['guide'],cause});
  const differences=await portal.compare(prior,updated,'oke-guide');
  assert.equal(differences.delta.length,4);
  const revised=await portal.read(updated,'oke-guide');
  assert.equal(revised.notes[0].body,'Conferir com o solicitante da jornada.');
  assert.equal(revised.document.status,'conflitante');
  assert.equal(revised.document.sections[0].body,'minimum = 4');
  const contract=await portal.read(updated,'oke-checkout');
  assert.equal(contract.document.source.cause,digest(cause));
  assert.ok(contract.document.sections.some(block=>block.body.includes(job.taskId)&&block.body.includes(job.executionId)));
  assert.equal((await portal.read(prior,'oke-guide')).document.status,'desatualizado');
  await assert.rejects(portal.capture({targets:['guide'],cause:{...cause,tree:baseline}}),/unrelated-card/);
  t.diagnostic('Card v1 → EVR → checkpoint → EPR → OKE → portal, four authorized facts');
});
