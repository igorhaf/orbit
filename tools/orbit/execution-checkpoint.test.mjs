import test from 'node:test';
import assert from 'node:assert/strict';
import {install} from './ucs-fixture.mjs';
import {digest} from './ucs-contract.mjs';
import {executionCheckpoints,executionCheckpointDDL} from './execution-checkpoint.mjs';

const marker=digest('controlled fixture');
const identity={executionId:'fixture-run',cardId:'fixture-card',revision:1,baseline:'b'.repeat(40),
  worktree:marker,contract:marker,objective:marker,criteria:['T27'],policy:marker,agent:'forge',budget:2};
const scope={runtimeId:'dev',projectId:'test'};

test('T27 checkpoints limit and transient failure across reentry without duplicating an effect',{timeout:90000},async t=>{
  const {pool}=await install(t);
  await pool.query(executionCheckpointDDL);
  await pool.query('CREATE TABLE external_fixture (id text PRIMARY KEY, result text NOT NULL)');
  const independent=new Set();
  const config={pool,scope,authorize:({operation,context})=>operation!=='transfer'||context.packet.recipient!=='unapproved',
    verifyEvidence:entry=>independent.has(digest(entry))};
  let runner=executionCheckpoints(config);
  let state=await runner.register(identity);
  let owner='provider-one';
  const seq=()=>state.sequence;
  const run=identity.executionId;
  const advance=async(phase,extra={})=>{
    state=await runner.transition(run,seq(),owner,phase,{receipt:marker,...extra});
  };
  state=await runner.lease(run,seq(),owner,60000);
  await assert.rejects(runner.lease(run,seq(),'other',60000),/leased/);
  await assert.rejects(advance('completed'),/transition/);
  for(const phase of ['preparing','context-resolved','routed','queued','running'])await advance(phase);
  state=await runner.reserveEffect(run,seq(),owner,'one-operation',marker);
  // The database insert stands in for a remote action completed before the acknowledgement was lost.
  await pool.query('INSERT INTO external_fixture VALUES($1,$2)',['one-operation',marker]);
  await assert.rejects(runner.reserveEffect(run,seq(),owner,'one-operation',marker),/confirmation/);
  const args={recipient:'provider-two',context:marker,next:marker,checkpoint:marker,code:identity.baseline};
  await assert.rejects(runner.handoff(run,seq(),owner,{...args,recipient:'unapproved',reason:'limit'}),/denied/);
  state=await runner.handoff(run,seq(),owner,{...args,reason:'limit'});
  const receipt=state.handoffHash;
  assert.equal(state.handoff.effects[0].status,'reserved');
  runner=executionCheckpoints(config);
  state=await runner.read(run);
  await assert.rejects(runner.lease(run,seq(),'provider-one',60000),/circuit open/);
  owner='provider-two';
  state=await runner.lease(run,seq(),owner,60000);
  await assert.rejects(advance('running'),/verified by the receiver/);
  await assert.rejects(runner.receive(run,seq(),owner,receipt,()=>false),/Unverified/);
  state=await runner.receive(run,seq(),owner,receipt,packet=>packet.context===marker&&packet.identity.policy===marker);
  const {rows:[external]}=await pool.query('SELECT result FROM external_fixture WHERE id=$1',['one-operation']);
  await assert.rejects(runner.confirmEffect(run,seq(),owner,'one-operation',external.result),/unverified/);
  independent.add(digest({kind:'effect',effectId:'one-operation',input:marker,receipt:external.result}));
  state=await runner.confirmEffect(run,seq(),owner,'one-operation',external.result);
  const compared=await runner.reserveEffect(run,seq(),owner,'one-operation',marker);
  assert.equal(compared.sequence,seq());
  assert.equal(compared.effects['one-operation'].status,'confirmed');
  state=await runner.handoff(run,seq(),owner,{...args,recipient:'provider-three',reason:'transient'});
  const second=state.handoffHash;
  owner='provider-three';
  state=await runner.lease(run,seq(),owner,60000);
  state=await runner.receive(run,seq(),owner,second,()=>true);
  assert.equal(state.attempt,3);
  assert.equal(state.budget,0);
  state=await runner.handoff(run,seq(),owner,{...args,reason:'transient'});
  assert.equal(state.phase,'intervention');
  assert.equal((await pool.query('SELECT count(*)::int AS count FROM external_fixture')).rows[0].count,1);
  const denied=executionCheckpoints({...config,scope:{...scope,projectId:'other'}});
  await assert.rejects(denied.read(run),/Unknown execution/);
  const history=(await pool.query('SELECT snapshot FROM orbit_ucs.execution_checkpoint ORDER BY sequence')).rows.map(x=>x.snapshot);
  assert.ok(history.some(item=>item.handoff?.reason==='limit'));
  assert.ok(history.some(item=>item.handoff?.reason==='transient'));
  assert.deepEqual(history.map(item=>item.sequence),history.map((_,index)=>index+1));
  t.diagnostic(JSON.stringify({effects:1,phase:state.phase,attempt:state.attempt,budget:state.budget,
    reloaded:true,events:history.length}));
});

test('EBC refuses incomplete, stale, and unverified evidence before completion',{timeout:90000},async t=>{
  const {pool}=await install(t);
  await pool.query(executionCheckpointDDL);
  const observations=new Set();
  const runner=executionCheckpoints({pool,scope,authorize:()=>true,
    verifyEvidence:entry=>observations.has(digest(entry))});
  const run=identity.executionId;
  let state=await runner.register(identity);
  state=await runner.lease(run,state.sequence,'worker',60000);
  const advance=async(phase,extra={})=>{
    state=await runner.transition(run,state.sequence,'worker',phase,{receipt:marker,...extra});
  };
  for(const phase of ['preparing','context-resolved','routed','queued','running'])await advance(phase);
  const candidate={artifact:marker,composition:marker,code:identity.baseline,diff:marker};
  await advance('validating',{candidate});
  await assert.rejects(advance('reconciling',{entries:[]}),/Incomplete/);
  const entries=['implementation','functional','compatibility'].map(kind=>({kind,criterion:'T27',...candidate,contract:marker,
    evidence:marker,test:marker,result:'pass'}));
  await assert.rejects(advance('reconciling',{entries}),/Unverified/);
  for(const entry of entries)observations.add(digest(entry));
  await assert.rejects(advance('reconciling',{entries:entries.map(entry=>({...entry,artifact:digest('changed')}))}),/outdated/);
  await advance('reconciling',{entries});
  await assert.rejects(advance('completed'),/Effective state/);
  observations.add(digest({kind:'effective-state',receipt:marker,candidate}));
  await advance('completed');
  assert.equal(state.phase,'completed');
  assert.equal(state.acceptance.length,3);
});
