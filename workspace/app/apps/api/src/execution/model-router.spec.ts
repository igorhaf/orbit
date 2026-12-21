import assert from 'node:assert/strict';
import {test} from 'node:test';
import {modelRoutingPolicy,resolveExecutionModel,priorModelCapacityEvidence,type ModelCapacityAttempt} from './model-router';
import type {CodexModelOption} from '../plugins/ai/codex-provider';

const option=(id:string,isDefault=false):CodexModelOption=>({id,name:id,version:'test',reasoningEfforts:['medium'],defaultReasoningEffort:'medium',isDefault});
const catalog=[option('small'),option('large',true),option('available-only')];
const policy=modelRoutingPolicy({profiles:[{id:'small',tier:1,context_window:2000,input_cost_per_million:1,output_cost_per_million:2},{id:'large',tier:2,context_window:6000,input_cost_per_million:5,output_cost_per_million:10},{id:'absent',tier:3,context_window:10000,input_cost_per_million:0,output_cost_per_million:0}]},'analyze');
const base={requested:null,policy,catalog,estimatedInput:1000,estimatedOutput:500};
test('Model Router chooses the cheapest eligible available profile and respects explicit requests',()=>{
  assert.equal(resolveExecutionModel(base).selected,'small');
  assert.equal(resolveExecutionModel({...base,requested:'large'}).strategy,'manual');
  assert.throws(()=>resolveExecutionModel({...base,requested:'absent'}),/Nenhum modelo/);
  assert.throws(()=>resolveExecutionModel({...base,requested:'available-only'}),/Nenhum modelo/);
});
test('Model Router enforces capacity, window and known cost ceilings',()=>{
  assert.equal(resolveExecutionModel({...base,estimatedInput:2000}).selected,'large');
  assert.equal(resolveExecutionModel({...base,policy:{...policy,minimumTier:2}}).selected,'large');
  assert.throws(()=>resolveExecutionModel({...base,policy:{...policy,maxEstimatedCost:0}}),/Nenhum modelo/);
  assert.throws(()=>resolveExecutionModel({...base,catalog:null}),/Catálogo/);
});
test('Without verified profiles use the live provider default and retain unknown evidence',()=>{
  const noProfiles=modelRoutingPolicy(undefined,'implement-feature');
  const receipt=resolveExecutionModel({...base,policy:noProfiles});
  assert.equal(receipt.selected,'large');assert.equal(receipt.estimatedCost,null);assert.equal(receipt.contextWindow,null);
  assert.equal(resolveExecutionModel({...base,policy:noProfiles,catalog:[]}).strategy,'catalog_unavailable');
  assert.equal(resolveExecutionModel({...base,policy:noProfiles,catalog:[option('available-only')]}).selected,null);
  assert.throws(()=>resolveExecutionModel({...base,policy:noProfiles,requested:'absent'}),/Nenhum modelo/);
});


test('Escalation requires a persisted capacity failure for the same material and config',()=>{
  const first=resolveExecutionModel(base);
  const attempt:ModelCapacityAttempt={id:'7b727d7b-b1f0-4d14-9d34-ad117cce0123',status:'failed',model:'small',route:first,plan:null,usage:{schemaVersion:1,capacityFailure:{kind:'context_window_exceeded',source:'codex_error_event',evidence:'provider_code'}},decisionHash:'a'.repeat(64),promptHash:'prompt',requestedConfigHash:'config'};
  assert.equal(priorModelCapacityEvidence([attempt],'different','config',policy),undefined);
  assert.equal(priorModelCapacityEvidence([{...attempt,status:'success'}],'prompt','config',policy),undefined);
  assert.equal(priorModelCapacityEvidence([{...attempt,usage:null}],'prompt','config',policy),undefined);
  assert.equal(priorModelCapacityEvidence([attempt],'prompt','config',{...policy,minimumTier:2}),undefined);
  assert.equal(priorModelCapacityEvidence([{...attempt,route:{...first,policyHash:'a'.repeat(64)}}],'prompt','config',policy),undefined);
  const evidence=priorModelCapacityEvidence([attempt],'prompt','config',policy);assert.ok(evidence);
  const next=resolveExecutionModel({...base,capacityEvidence:evidence});assert.equal(next.selected,'large');assert.equal(next.strategy,'capacity_escalation');assert.equal(next.escalation?.runId,attempt.id);
  assert.equal(resolveExecutionModel({...base,requested:'small',capacityEvidence:evidence}).strategy,'manual');
  assert.throws(()=>resolveExecutionModel({...base,catalog:[option('small')],capacityEvidence:evidence}),/maior janela/);
  assert.throws(()=>resolveExecutionModel({...base,policy:{...policy,maxEstimatedCost:.002},capacityEvidence:evidence}),/orçamento/);
});
