import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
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

test('T29 - link actual Card revision, EVR, confirmed checkpoint and pinned agent on private DEV PostgreSQL', {timeout:60000},async t=>{
  const {pool}=await install(t);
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
  const evr=await cards.execution({card,executionId:job.executionId,attempt:1,baseline,tree:git('rev-parse','HEAD^{tree}'),
    status:'completed',snapshotHash:snapshot.body.hash,contextHash:job.contextHash,
    detail:{context:[fixed,difference]},ndjson:'',metadata});
  await assert.rejects(executionLink({...host,cardScope:{...cardScope,workspaceId:'other'}}),/foreign-card-scope/);
  const verify=await executionLink(host);
  const describe=ctx=>({...laboratoryWork(ctx),definition,instanceVersion:digest(instance),agent:'principal'});
  const registry=performanceRegistry({...lab.host,authorize,verify,describe,source:'laboratory'});
  const receipt=registry.ingest(job);
  const {run}=registry.read(job.executionId);
  assert.equal(run.cardEvidence,evr.body.hash);
  assert.equal(run.attempts[0].agentReceipt,digest(await agents.read(job.executionId,1)));
  assert.equal(registry.ingest(job),receipt);
  assert.doesNotMatch(JSON.stringify(run),/private-marker|Keep the required|Optional difference/);
});
