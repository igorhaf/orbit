import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {install} from './ucs-fixture.mjs';
import {exampleMetadata} from './ucs-examples.mjs';
import {digest,envelope} from './ucs-contract.mjs';
import {recordChange,drainOne,deliverFromLedger} from './ucs-ledger.mjs';
import {executionCheckpoints,executionCheckpointDDL} from './execution-checkpoint.mjs';
import {agentContinuity,agentContinuityDDL} from './agent-continuity.mjs';

const require=createRequire(new URL('../../forge/app/package.json',import.meta.url));
const {require:loadTS}=require('tsx/cjs/api');
const load=path=>loadTS(fileURLToPath(new URL('../../packages/'+path,import.meta.url)),import.meta.url);
const {resolveExecutionAgent,authorizedRecoverySpecialist}=load('orbit-core/src/execution/agent-resolution.ts');
const {emptyConfig}=load('orbit-core/src/execution/types.ts');
const {PostgresAgentStore}=load('orbit-prompts/src/infrastructure/operational-agents.ts');

test('T20/T21 resume the same agent instance and pin ARP and collaborator decisions to the Card revision',{timeout:90000},async t=>{
  const {pool,projections}=await install(t);
  await pool.query(executionCheckpointDDL);
  await pool.query(agentContinuityDDL);
  await pool.query('CREATE TABLE users(id uuid PRIMARY KEY)');
  for(const file of ['320_operational_agents','322_operational_agent_domain_events'])
    await pool.query(readFileSync(new URL('../../packages/orbit-prompts/sql/migrations/'+file+'.sql',import.meta.url),'utf8'));
  const ownerId=randomUUID(),boardId=randomUUID(),projectId=randomUUID(),cardId=randomUUID();
  await pool.query('INSERT INTO users VALUES($1),($2)',[ownerId,randomUUID()]);
  const scope={runtimeId:'dev',projectId,workspaceId:randomUUID(),repositoryId:randomUUID(),environment:'dev',actorId:ownerId};
  const ucsScope=Object.fromEntries(Object.entries(scope).filter(([key])=>key!=='actorId'));
  const db={pool,query:async(...args)=>(await pool.query(...args)).rows,
    one:async(...args)=>(await pool.query(...args)).rows[0]??null};
  const store=new PostgresAgentStore(db);
  const namespace='engineering-fixture';
  const instance={key:'quality',kind:'engineering',enabled:true,triggers:['operation'],model:'fixture-one',effort:'medium'};
  // PostgreSQL's production port writes the sealed value. The fixture uses a
  // synthetic opaque envelope and never sends configuration to a provider.
  const configurations=new Map();
  async function configure(data){
    const seal=digest(data);
    configurations.set(seal,data);
    assert.equal(await store.save(ownerId,namespace,instance.key,data,seal),true);
  }
  await configure(instance);
  const documents=[
    {id:'builder',kind:'agents',name:'Builder',hash:digest('builder/v1'),metadata:{executor:'codex',action:'build',permissions:['filesystem.read']}},
    {id:'reviewer',kind:'agents',name:'Reviewer',hash:digest('reviewer/v1'),metadata:{executor:'codex',action:'build',permissions:['filesystem.read']}},
    {id:'restricted',kind:'agents',name:'Restricted',hash:digest('restricted/v1'),metadata:{executor:'codex',action:'build',permissions:[]}},
  ];
  const project={id:projectId,resources:documents,config:{default_executor:'codex',agents:documents.map(row=>row.id),
    agent_resolution:{rules:[{agent:'builder',action:'build',keywords:['validar']}],
      boards:{[boardId]:{order:['deterministic','previous','fallback']}}}}};
  const config={...emptyConfig(),executor:'codex',action:'build',permissions:['filesystem.read']};
  const document=async id=>documents.find(row=>row.id===id);
  const executionId=randomUUID();
  const arp=async previous=>resolveExecutionAgent({project,config,boardId,title:'Validar projeto',description:'',
    cardRevision:1,previous:async()=>null,pinned:previous?{runId:executionId,projectId,agent:previous,cardRevision:1}:null,
    document,redactText:text=>text,semantic:{suggest:async()=>assert.fail('deterministic selection must short-circuit')}});
  const principal=await arp(null);
  assert.equal(principal.agentId,'builder');
  const marker=digest('fixture');
  const identity={executionId,cardId,revision:1,baseline:'b'.repeat(40),worktree:marker,contract:marker,
    objective:marker,criteria:['T20','T21'],policy:principal.policyHash,agent:principal.agentId,budget:1};
  const stateStore=executionCheckpoints({pool,scope,authorize:()=>true,verifyEvidence:()=>false});
  let state=await stateStore.register(identity);
  state=await stateStore.lease(executionId,state.sequence,'first',60000);
  for(const phase of ['preparing','context-resolved','routed','queued','running'])
    state=await stateStore.transition(executionId,state.sequence,'first',phase,{receipt:marker});
  let granted=true;
  const authorization=({operation})=>granted||operation!=='deliver';
  const knowledgeItem=envelope(exampleMetadata({id:'g17-fixture-rule',scope:ucsScope}),'rule',
    {statement:'Fixture review rule',mandatory:true});
  await recordChange(pool,{eventId:'g17-fixture-rule',item:knowledgeItem,expectedVersion:0,authorize:()=>true});
  for(let index=0;index<3;index++)await drainOne(pool,projections,()=>true);
  const knowledgeHost={scope:ucsScope,consumer:'CC',actorId:'reviewer',product:'dev',aclVersion:'fixture-1',
    maxBytes:30000,authorize:body=>body.hash===knowledgeItem.hash};
  const bindings={pool,scope,namespace,enabled:true,authorize:authorization,selectPrincipal:({previous})=>arp(previous),
    readInstance:async({key,ownerId})=>configurations.get((await store.list(ownerId,namespace)).find(row=>row.agent_key===key)?.configuration),
    selectCollaborator:({id})=>authorizedRecoverySpecialist(project,config,id,document),
    readMemory:async({receipt})=>({cardId:receipt.cardId,priorAttempt:receipt.attempt-1}),
    readKnowledge:({pins})=>deliverFromLedger(pool,pins,knowledgeHost,projections)};
  const initial=agentContinuity(bindings);
  const first=await initial.capture({executionId,sequence:state.sequence,instanceKey:instance.key,
    route:{provider:'fixture',model:'fixture-one',effort:'medium'}});
  await configure({...instance,model:'fixture-two'});
  assert.equal((await store.list(ownerId,namespace)).length,1);
  assert.equal((await store.list(ownerId,'other-host')).length,0);
  state=await stateStore.handoff(executionId,state.sequence,'first',{recipient:'second',reason:'operator',
    context:marker,next:marker,checkpoint:marker,code:identity.baseline});
  state=await stateStore.lease(executionId,state.sequence,'second',60000);
  state=await stateStore.receive(executionId,state.sequence,'second',state.handoffHash,()=>true);
  const resumed=agentContinuity(bindings);
  const payload={executionId,sequence:state.sequence,instanceKey:instance.key,
    route:{provider:'fixture-other',model:'fixture-two',effort:'medium'}};
  await assert.rejects(resumed.capture({...payload,collaborator:'restricted'}),/Collaborator/);
  const second=await resumed.capture({...payload,collaborator:'reviewer'});
  assert.equal(second.principal,first.principal);
  assert.equal(second.definition,first.definition);
  assert.notEqual(second.configuration,first.configuration);
  assert.equal(second.selection.strategy,'pinned');
  assert.equal(second.collaborator.id,'reviewer');
  assert.notEqual(second.route.provider,first.route.provider);
  assert.deepEqual(await resumed.read(executionId,1),first);
  await assert.rejects(resumed.capture({...payload,collaborator:'reviewer',route:{...payload.route,model:'substitute'}}),/different configuration/);
  const pins=[{id:knowledgeItem.id,version:1,hash:knowledgeItem.hash}];
  const result=await resumed.context({executionId,attempt:2,pins});
  assert.equal(result.memory.priorAttempt,1);
  assert.equal(result.knowledge.projection.bodies.length,1);
  granted=false;
  await assert.rejects(resumed.context({executionId,attempt:2,pins}),/access denied/);
  await configure({...instance,model:'fixture-two',enabled:false});
  await assert.rejects(resumed.capture({...payload,collaborator:'reviewer'}),/Instance unavailable/);
  await assert.rejects(resumed.context({executionId,attempt:2,pins}),/Instance unavailable/);
  assert.deepEqual(await resumed.read(executionId,2),second);
  const foreign=agentContinuity({...bindings,scope:{...scope,actorId:randomUUID()}});
  await assert.rejects(foreign.read(executionId,2),/unavailable/);
  t.diagnostic(JSON.stringify({instances:1,attempts:2,principal:first.principal,collaborator:second.collaborator.id,
    initialStrategy:first.selection.strategy,recoveryStrategy:second.selection.strategy,
    modelChanged:true,priorConfigurationIntact:true,knowledgePins:1,foreignActorDenied:true}));
});
