import assert from 'node:assert/strict';
import test from 'node:test';
import {createContextManifest,hashContextValue} from './context-manifest';
import {assertExecutionDecision,executionDecision,revalidateExecutionConfiguration} from './execution-decision';
import {emptyConfig} from './types';

const runId='run-1';
const manifest=createContextManifest({
  identity:{queue:'card_runs',runId,cardId:'card-1',cardRevision:3,runtimeId:'dev',projectId:'project-1',workspaceId:'workspace-1',actorId:'user-1',executor:'codex',executionType:'card_execution'},
  sources:[{schemaVersion:1,id:'rule-1',type:'rule',origin:'host_observation',resourceId:'rule-1',ownerId:'user-1',scope:{runtimeId:'dev',projectId:'project-1',workspaceId:'workspace-1',actorId:'user-1'},version:'2',contentHash:'a'.repeat(64),availability:'available',required:true,selectionReason:'selected',dependencies:[],trust:'observation'}],
  configuration:{},git:null,checkout:null,assemblyPolicy:'test',material:{contextHash:'b'.repeat(64),promptHash:'c'.repeat(64)},capturedAt:'2026-12-17T00:00:00.000Z',
});
const facet={revision:2,content_hash:'d'.repeat(64),content:{demand:'Segredo da demanda'},origin:'manual',provenance:{}};
const config={...emptyConfig(),project_id:'project-1',enabled:true,agent:'agent-1',executor:'codex',action:'implement-feature',context:{rules:['rule-1']}};

test('captura decisões e hashes sem copiar conteúdo da demanda ou regra',()=>{
  const receipt=executionDecision({runId,cardRevision:3,facet,config,manifestId:'manifest-1',manifest});
  assert.equal(receipt.cardRevision,3);
  assert.equal(receipt.developmentFacet.contentHash,facet.content_hash);
  assert.equal(receipt.context.manifestId,'manifest-1');
  assert.equal(receipt.sources[0]?.version,'2');
  assert.equal(receipt.model.status,'unverified_by_codex_adapter');
  assert.equal(receipt.model.id,null);
  assert.equal(receipt.integrityHash,hashContextValue(Object.fromEntries(Object.entries(receipt).filter(([key])=>key!=='integrityHash'))));
  assert.doesNotMatch(JSON.stringify(receipt),/Segredo da demanda/);
});

test('recusa associar manifesto de outra execução ou revisão',()=>{
  assert.throws(()=>executionDecision({runId:'other',cardRevision:3,facet,config,manifestId:'manifest-1',manifest}),/não correspondem/);
  assert.throws(()=>executionDecision({runId,cardRevision:4,facet,config,manifestId:'manifest-1',manifest}),/não correspondem/);
});

test('recusa configuração alterada após a captura e identifica histórico legado',()=>{
  const input={runId,cardRevision:3,facet,config,manifestId:'manifest-1',manifest};
  const receipt=executionDecision(input);
  assert.equal(assertExecutionDecision(receipt,input),'captured');
  assert.equal(assertExecutionDecision(undefined,input),'legacy');
  assert.throws(()=>assertExecutionDecision(receipt,{...input,config:{...config,agent:'other'}}),/diverge/);
  assert.throws(()=>assertExecutionDecision({...receipt,model:{id:'inventado',status:'observed'}},input),/diverge/);
});

test('vincula modelo selecionado ao recibo sem afirmar consumo pelo provedor',()=>{
  const input={runId,cardRevision:3,facet,config,manifestId:'manifest-1',manifest,selectedModel:'gpt-6.2-codex'};
  const receipt=executionDecision(input);
  assert.deepEqual(receipt.model,{id:'gpt-6.2-codex',status:'selected_for_codex_cli'});
  assert.equal(assertExecutionDecision(receipt,input),'captured');
  assert.throws(()=>assertExecutionDecision(receipt,{...input,selectedModel:'gpt-6.1-codex'}),/diverge/);
});

test('principal agent strategy is sealed against its registered document and manifest',()=>{
  const documentHash='e'.repeat(64);
  const agentSource={...manifest.sources[0]!,id:'document:agents/agent-1',type:'agents',resourceId:'agents/agent-1',provenance:{rawHash:documentHash}};
  const resolution={schemaVersion:1,agentId:'agent-1',strategy:'manual',reason:'explicit_card_configuration',policyHash:'f'.repeat(64),documentHash,sourceRunId:null,sourceCardRevision:null,semanticScore:null,semanticMargin:null,attempts:[{strategy:'manual',outcome:'selected'}]};
  const captured=createContextManifest({...manifest,sources:[...manifest.sources,agentSource],configuration:{...manifest.configuration,agentResolution:resolution}});
  const input={runId,cardRevision:3,facet,config,manifestId:'manifest-1',manifest:captured};
  const decision=executionDecision(input);
  assert.equal(decision.principalAgent.strategy,'manual');assert.equal(decision.principalAgent.status,'selected');
  assert.equal(assertExecutionDecision(decision,input),'captured');
  const changed=createContextManifest({...captured,configuration:{...captured.configuration,agentResolution:{...resolution,documentHash:'0'.repeat(64)}}});
  assert.throws(()=>executionDecision({...input,manifest:changed}),/Documento do agente/);
});

test('a reviewed agent rule must seal the exact current record as a required manifest source',()=>{
  const documentHash='e'.repeat(64);
  const agentSource={...manifest.sources[0]!,id:'document:agents/agent-1',type:'agents',resourceId:'agents/agent-1',provenance:{rawHash:documentHash}};
  const knowledge={reference:'shared/context',revision:1,digest:'a'.repeat(64),recordHash:'b'.repeat(64),catalogPolicyHash:'c'.repeat(64)};
  const proofSource={...manifest.sources[0]!,id:'file:knowledge.json',type:'knowledge_record',origin:'project_file',resourceId:'knowledge.json',logicalPath:'knowledge.json',version:'sha256:'+knowledge.recordHash,provenance:{knowledgeRecordReference:knowledge.reference,knowledgeRecordRevision:knowledge.revision,knowledgeRecordDigest:knowledge.digest,rawHash:knowledge.recordHash}};
  const resolution={schemaVersion:1,agentId:'agent-1',strategy:'deterministic',reason:'reviewed_knowledge_rule',policyHash:'f'.repeat(64),documentHash,sourceRunId:null,sourceCardRevision:null,semanticScore:null,semanticMargin:null,knowledge,attempts:[{strategy:'deterministic',outcome:'selected'}]};
  const captured=createContextManifest({...manifest,sources:[...manifest.sources,agentSource,proofSource],configuration:{...manifest.configuration,agentResolution:resolution}});
  const input={runId,cardRevision:3,facet,config,manifestId:'manifest-1',manifest:captured};
  assert.equal(assertExecutionDecision(executionDecision(input),input),'captured');
  const missing=createContextManifest({...captured,sources:captured.sources.filter(source=>source.id!==proofSource.id)});
  assert.throws(()=>executionDecision({...input,manifest:missing}),/Evidência de conhecimento/);
  const tampered=createContextManifest({...captured,sources:captured.sources.map(source=>source.id===proofSource.id?{...source,provenance:{...source.provenance,knowledgeRecordDigest:'0'.repeat(64)}}:source)});
  assert.throws(()=>executionDecision({...input,manifest:tampered}),/Evidência de conhecimento/);
});


test('preserves automatically selected agent while revalidating the original config',()=>{
  const requested={...config,agent:null};
  const captured=createContextManifest({...manifest,configuration:{requestedConfigHash:hashContextValue(requested)}});
  assert.deepEqual(revalidateExecutionConfiguration(requested,config,captured),config);
  assert.throws(()=>revalidateExecutionConfiguration({...requested,agent:'different'},config,captured),/mudou/);
  assert.throws(()=>revalidateExecutionConfiguration(requested,{...config,permissions:['filesystem.write']},captured),/mudou/);
});
