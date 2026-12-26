import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {digest} from './ucs-contract.mjs';
import {install} from './ucs-fixture.mjs';
import {executionCheckpoints,executionCheckpointDDL} from './execution-checkpoint.mjs';
import {agentContinuity,agentContinuityDDL} from './agent-continuity.mjs';
import {routingLaboratory,task,scope,fixed,difference} from './mpr-laboratory.mjs';
import {routingCheckpoint} from './mpr-checkpoint.mjs';
import {effectivePolicy} from './mpr-policy.mjs';

test('T27/T28 - durable G16 handoff G17 continuity, one confirmed effect and fresh authorized context', {timeout:90000},async t=>{
  const {pool}=await install(t);
  await pool.query(executionCheckpointDDL);
  await pool.query(agentContinuityDDL);
  const verified=new Set();
  const runner=executionCheckpoints({pool,scope,authorize:()=>true,
    verifyEvidence:proof=>verified.has(digest(proof))});
  const principalHash=digest('definition');
  const authorize=({operation})=>operation!=='collaborate';
  const agents=agentContinuity({pool,scope,namespace:'engineering',enabled:true,authorize,
    selectPrincipal:({identity})=>({agentId:identity.agent,policyHash:identity.policy,documentHash:principalHash,
      strategy:'pinned',attempts:[{strategy:'pinned',outcome:'accepted'}]}),
    readInstance:({key})=>({key,enabled:true,frozen:true})});
  const packets=[];
  const checkpoint=routingCheckpoint({runner,agents,scope,verify:({document,job,route})=>{
    packets.push(document);
    return job.taskId===document.identity.cardId&&route.key==='expert'&&
      document.effects.every(effect=>effect.status==='confirmed')&&document.context===digest(fixed);
  }});
  const lab=await routingLaboratory(t,{checkpoint});
  const job={...task,preparer:'preparer',executionId:randomUUID()};
  const marker=digest('fixture');
  const prepare=async job=>{
    const identity={executionId:job.executionId,cardId:job.taskId,revision:job.revision,baseline:'b'.repeat(40),
      worktree:marker,contract:marker,objective:job.contextHash,criteria:['T27','T28'],
      policy:effectivePolicy(scope,job,lab.layers).hash,agent:'principal',budget:4};
    let current=await runner.register(identity);
    current=await runner.lease(job.executionId,current.sequence,'preparer',60000);
    for(const phase of ['preparing','context-resolved'])
      current=await runner.transition(job.executionId,current.sequence,'preparer',phase,{receipt:marker});
    return current;
  };
  const confirm=checkpoint.confirm;
  let interrupted=true;
  checkpoint.confirm=async specification=>{
    const {job,binding,result}=specification;
    const state=await runner.read(job.executionId);
    verified.add(digest({kind:'effect',effectId:binding.effectId,input:state.effects[binding.effectId].input,receipt:result}));
    await confirm(specification);
    if(interrupted){
      interrupted=false;
      throw Error('exit after authoritative effect receipt');
    }
  };
  const stage=await prepare(job);
  assert.equal(stage.phase,'context-resolved');
  lab.state.failures.set('second','rate-limited');
  lab.layers[0].transfer=['second:third'];
  await assert.rejects(lab.router.run(job),/exit after authoritative/);
  assert.equal(lab.calls.length,1);
  const {providerRouter}=await import('./mpr.mjs');
  const resumed=providerRouter(lab.host);
  assert.equal((await resumed.run(job)).status,'validated');
  assert.deepEqual(lab.calls.map(item=>item.id),['second','third']);
  assert.ok(lab.calls.every(call=>call.text.includes(fixed)));
  assert.ok(lab.calls[0].text.includes(difference));
  assert.equal(lab.calls[1].text,fixed);
  assert.equal(packets.length,1);
  assert.equal(packets[0].effects.length,1);
  assert.equal(packets[0].effects[0].status,'confirmed');
  assert.doesNotMatch(JSON.stringify(packets),/credential|session_id|Optional difference|Keep the required/);
  const receipts=await Promise.all([1,2].map(n=>agents.read(job.executionId,n)));
  assert.deepEqual(receipts.map(r=>r.route.provider),['codex','claude']);
  const {renderTrail}=await import('./mpr-console.mjs');
  const consoleReport=renderTrail(resumed.explain(job));
  assert.match(consoleReport,/strong.*expert/);
  assert.ok(consoleReport.includes(digest(fixed)));
  assert.match(consoleReport,/rate-limited|limite transitório|limite temporário/i);
  assert.doesNotMatch(consoleReport,/credential|session_id|Optional difference|Keep the required/);
  t.diagnostic(consoleReport.split('\n').filter(line=>line.includes('→')||line.includes('SHA-256')).join(' / '));
  assert.equal(receipts[1].principal,receipts[0].principal);
  assert.equal(receipts[1].instance,receipts[0].instance);
  assert.equal(receipts[1].definition,receipts[0].definition);
  assert.equal((await runner.read(job.executionId)).attempt,2);
  assert.equal((await resumed.run(job)).status,'already-validated');
  assert.equal(lab.calls.length,2);
  const history=resumed.explain(job);
  assert.doesNotMatch(JSON.stringify(history),/Keep the required|Optional difference|synthetic-secret/);
  assert.equal(history.filter(event=>event.kind==='dispatch').length,2);
  t.diagnostic(JSON.stringify({attempts:2,handoff:1,confirmedBeforeTransfer:true,samePrincipal:true,
    sameInstance:true,authorizedBlocks:1,replayed:0,strict:true}));
});
