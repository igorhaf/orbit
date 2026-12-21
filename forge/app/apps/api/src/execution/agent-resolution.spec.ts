import assert from 'node:assert/strict';
import {test} from 'node:test';
import {agentResolutionPolicy} from './agent-resolution-policy';
import {resolveExecutionAgent,type AgentHistory,type AgentSemanticSuggester} from './agent-resolution';
import {emptyConfig,type DocumentResource} from './types';
import type {Project} from './project-registry';
import {redactContext} from './security';

const board='00000000-0000-4000-8000-000000000001';
const projectId='00000000-0000-4000-8000-000000000002';
const prior:AgentHistory={runId:'00000000-0000-4000-8000-000000000003',projectId,agent:'reviewer',cardRevision:2};
const documents:DocumentResource[]=[
  {id:'developer',name:'Developer',kind:'agents',body:'Implementation',metadata:{executor:'codex',action:'implement-feature',permissions:['filesystem.read','filesystem.write']},hash:'a'.repeat(64)},
  {id:'reviewer',name:'Reviewer',kind:'agents',body:'Review',metadata:{executor:'codex',permissions:['filesystem.read','filesystem.write']},hash:'b'.repeat(64)},
  {id:'restricted',name:'Restricted',kind:'agents',body:'Restricted',metadata:{permissions:['filesystem.read']},hash:'c'.repeat(64)},
];
function fixture(policy:Record<string,unknown>={},configOverrides={},history:AgentHistory|null=null,pinned:AgentHistory|null=null,semantic?:AgentSemanticSuggester){
  let previousCalls=0,semanticCalls=0;const loaded:string[]=[];
  const project:Project={id:projectId,name:'Example',root:'/tmp/example',resourcesRoot:'/tmp/example',warnings:[],config:{default_executor:'codex',agents:documents.map(item=>item.id),agent_resolution:policy},resources:documents.map(({id,name,kind})=>({id,name,kind}))};
  const config={...emptyConfig(),enabled:true,project_id:projectId,executor:'codex',action:'implement-feature',permissions:['filesystem.write'],...configOverrides};
  const input={project,config,boardId:board,title:'Implementar API',description:'Revisar acesso',cardRevision:3,pinned,redactText:redactContext,previous:async()=>{previousCalls++;return history},document:async(id:string)=>{loaded.push(id);const document=documents.find(candidate=>candidate.id===id);if(!document)throw new Error('missing');return document;},semantic:semantic?{suggest:async(...args:Parameters<AgentSemanticSuggester['suggest']>)=>{semanticCalls++;return semantic.suggest(...args)}}:undefined};
  return {input,calls:()=>({previousCalls,semanticCalls,loaded})};
}

test('manual selection is validated and short circuits all later strategies',async()=>{
  const f=fixture({semantic:true},{agent:'developer'},prior,null,{suggest:async()=>{throw new Error('unexpected')}});
  const result=await resolveExecutionAgent(f.input);
  assert.equal(result.strategy,'manual');assert.equal(result.agentId,'developer');assert.equal(result.documentHash,'a'.repeat(64));
  assert.deepEqual(f.calls(),{previousCalls:0,semanticCalls:0,loaded:['developer']});
  await assert.rejects(()=>resolveExecutionAgent(fixture({},{agent:'restricted'}).input),/não está registrado ou autorizado/);
});

test('configured deterministic rules and board order override are checked before expensive calls',async()=>{
  const rule={agent:'developer',action:'implement-feature',keywords:['api'],permissions:['filesystem.write']};
  const f=fixture({rules:[rule],boards:{[board]:{order:['previous','deterministic','fallback']}}},{},prior);
  assert.equal((await resolveExecutionAgent(f.input)).agentId,'reviewer');
  const other=fixture({rules:[rule],semantic:true},{},prior,null,{suggest:async()=>null});
  assert.equal((await resolveExecutionAgent(other.input)).strategy,'deterministic');assert.equal(other.calls().previousCalls,0);assert.equal(other.calls().semanticCalls,0);
  assert.deepEqual(agentResolutionPolicy(f.input.project.config,board).order,['manual','previous','deterministic','fallback']);
  assert.throws(()=>agentResolutionPolicy({agent_resolution:{order:['semantic','manual']}}),/escolha manual/);
});

test('reviewed knowledge can authorize a configured deterministic agent rule without semantic inference',async()=>{
  const selector={reference:'shared/governance',terms:['autorização']};
  const evidence={reference:selector.reference,revision:2,digest:'a'.repeat(64),recordHash:'b'.repeat(64),catalogPolicyHash:'c'.repeat(64)};
  const policy={rules:[{agent:'reviewer',keywords:['api'],knowledge:selector}],order:['deterministic','semantic','fallback'],fallback_agent:'developer',semantic:true};
  const f=fixture(policy,{},prior,null,{suggest:async()=>{throw new Error('unexpected semantic inference')}});
  let reads=0;
  const knowledge=async(request:typeof selector)=>{reads++;assert.deepEqual(request,selector);return evidence;};
  const result=await resolveExecutionAgent({...f.input,knowledge});
  assert.equal(result.reason,'reviewed_knowledge_rule');assert.equal(result.agentId,'reviewer');assert.deepEqual(result.knowledge,evidence);
  assert.equal(reads,1);assert.equal(f.calls().semanticCalls,0);
  const manual=fixture(policy,{agent:'developer'});
  assert.equal((await resolveExecutionAgent({...manual.input,knowledge})).strategy,'manual');assert.equal(reads,1);
  const unavailable=fixture({...policy,rules:[...policy.rules,{agent:'developer',keywords:['api'],knowledge:selector}]});
  const fallback=await resolveExecutionAgent({...unavailable.input,knowledge:async()=>{reads++;return null;}});
  assert.equal(fallback.strategy,'fallback');assert.equal(fallback.knowledge,undefined);assert.equal(reads,2);
  assert.throws(()=>agentResolutionPolicy({agent_resolution:{rules:[{agent:'reviewer',keywords:['api'],knowledge:{reference:'../bad',terms:['x']}}]}}),/Conhecimento da regra inválido/);
});

test('previous version preserves valid provenance and invalid candidate falls through to defaults',async()=>{
  const f=fixture({default_agent:'developer'},{},prior);
  const result=await resolveExecutionAgent(f.input);assert.equal(result.strategy,'previous');assert.equal(result.sourceRunId,prior.runId);assert.equal(result.sourceCardRevision,2);assert.equal(result.agentId,'reviewer');
  const bad=fixture({default_agent:'developer'},{},{...prior,agent:'restricted'});
  const recovered=await resolveExecutionAgent(bad.input);assert.equal(recovered.strategy,'default');assert.equal(recovered.agentId,'developer');assert.equal(recovered.attempts.find(item=>item.strategy==='previous')?.outcome,'rejected');
});

test('semantic suggestions are optional, limited to authorized candidates, and cannot invent an agent',async()=>{
  const f=fixture({order:['semantic','fallback'],semantic:true,fallback_agent:'developer'},{},null,null,{suggest:async(_demand,candidates)=>{
    assert.deepEqual(candidates.map(item=>item.id),['developer','reviewer']);return {id:'reviewer',score:0.7,margin:0.1};
  }});
  const selected=await resolveExecutionAgent(f.input);assert.equal(selected.strategy,'semantic');assert.equal(selected.agentId,'reviewer');assert.equal(selected.semanticScore,0.7);assert.equal(f.calls().semanticCalls,1);
  const invalid=fixture({order:['semantic','fallback'],semantic:true,fallback_agent:'developer'},{},null,null,{suggest:async()=>({id:'invented',score:1,margin:1})});
  assert.equal((await resolveExecutionAgent(invalid.input)).strategy,'fallback');
  const disabled=fixture({semantic:false},{},null,null,{suggest:async()=>{throw new Error('unexpected')}});
  assert.equal((await resolveExecutionAgent(disabled.input)).strategy,'fallback');assert.equal(disabled.calls().semanticCalls,0);
});

test('current version remains pinned and deterministic operations require no automatic agent',async()=>{
  const fixed={...prior,cardRevision:3};
  const f=fixture({default_agent:'developer'},{},null,fixed);const result=await resolveExecutionAgent(f.input);
  assert.equal(result.strategy,'pinned');assert.equal(result.agentId,'reviewer');assert.equal(f.calls().previousCalls,0);
  await assert.rejects(()=>resolveExecutionAgent(fixture({},{agent:'developer'},null,fixed).input),/já possui um agente principal/);
  const operation=fixture({semantic:true},{executor:'plugin',agent:null},prior,fixed,{suggest:async()=>{throw new Error('unexpected')}});
  assert.equal((await resolveExecutionAgent(operation.input)).reason,'deterministic_executor');assert.deepEqual(operation.calls(),{previousCalls:0,semanticCalls:0,loaded:[]});
});
