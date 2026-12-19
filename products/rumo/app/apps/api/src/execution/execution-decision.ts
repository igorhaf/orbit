import {hashContextValue, type ContextManifest} from './context-manifest';
import type {DevelopmentFacetSnapshot} from '../plugins/card-facet-store';
import type {ExecutionConfig} from './types';
import {agentResolutionStrategies} from './agent-resolution-policy';
import {identifier,isId} from '../domain/identifiers';
import type {AgentResolutionReceipt} from './agent-resolution-policy';
import {capturedModelRouting} from './model-router';
import {applyRecoveryGuidance,capturedRecoveryAttempt} from './execution-recovery';

function capturedAgentResolution(manifest:ContextManifest,agent:string|null):AgentResolutionReceipt|null{
  const raw=manifest.configuration.agentResolution;
  if(raw===undefined)return null;
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Recibo de resolução de agente inválido.');
  const resolution=raw as unknown as AgentResolutionReceipt;
  const strategies=[...agentResolutionStrategies,'pinned','unassigned','recovery_specialist'];
  const outcomes=['selected','no_match','unavailable','rejected','not_applicable'];
  const sha=/^[a-f0-9]{64}$/;
  if(resolution.schemaVersion!==1||resolution.agentId!==agent||!strategies.includes(resolution.strategy)||typeof resolution.reason!=='string'||!resolution.reason||resolution.reason.length>80||typeof resolution.policyHash!=='string'||!sha.test(resolution.policyHash)||!Array.isArray(resolution.attempts)||resolution.attempts.length>7||resolution.attempts.some(attempt=>!attempt||!strategies.includes(attempt.strategy)||!outcomes.includes(attempt.outcome)))throw new Error('Recibo de resolução de agente diverge da configuração.');
  if(agent){
    const source=manifest.sources.find(item=>item.id===`document:agents/${agent}`);
    if(!identifier(agent)||resolution.strategy==='unassigned'||typeof resolution.documentHash!=='string'||!sha.test(resolution.documentHash)||source?.provenance?.rawHash!==resolution.documentHash)throw new Error('Documento do agente diverge da escolha capturada.');
  }else if(resolution.strategy!=='unassigned'||resolution.documentHash!==null)throw new Error('Recibo de resolução sem agente inválido.');
  const history=resolution.strategy==='pinned'||resolution.strategy==='previous'||resolution.strategy==='recovery_specialist';
  if(history?(!isId(resolution.sourceRunId)||!Number.isSafeInteger(resolution.sourceCardRevision)||Number(resolution.sourceCardRevision)<1):resolution.sourceRunId!==null||resolution.sourceCardRevision!==null)throw new Error('Origem histórica do agente inválida.');
  if((resolution.strategy==='pinned'||resolution.strategy==='recovery_specialist')&&resolution.sourceCardRevision!==manifest.identity.cardRevision||resolution.strategy==='previous'&&Number(resolution.sourceCardRevision)>=Number(manifest.identity.cardRevision))throw new Error('A versão de origem do agente diverge da demanda.');
  if(resolution.strategy==='semantic'?(!Number.isFinite(resolution.semanticScore)||!Number.isFinite(resolution.semanticMargin)||Number(resolution.semanticScore)<-1||Number(resolution.semanticScore)>1||Number(resolution.semanticMargin)<0||Number(resolution.semanticMargin)>2):resolution.semanticScore!==null||resolution.semanticMargin!==null)throw new Error('Evidência semântica inválida.');
  if(resolution.knowledge!==undefined||resolution.reason==='reviewed_knowledge_rule'){
    const proof=resolution.knowledge;
    const source=manifest.sources.find(item=>item.type==='knowledge_record'&&item.provenance?.knowledgeRecordReference===proof?.reference&&item.provenance?.knowledgeRecordDigest===proof?.digest);
    if(resolution.strategy!=='deterministic'||resolution.reason!=='reviewed_knowledge_rule'||!proof||!Number.isSafeInteger(proof.revision)||proof.revision<1||!sha.test(proof.digest)||!sha.test(proof.recordHash)||!sha.test(proof.catalogPolicyHash)||!source?.required||source.provenance?.knowledgeRecordRevision!==proof.revision||source.provenance?.rawHash!==proof.recordHash||source.version!=='sha256:'+proof.recordHash)throw new Error('Evidência de conhecimento da resolução de agente inválida.');
  }
  return resolution;
}

/** Decisions captured before enqueue commits. No prompt, source body or credential is copied. */
export function executionDecision(input:{runId:string;cardRevision:number;facet:DevelopmentFacetSnapshot;config:ExecutionConfig;manifestId:string;manifest:ContextManifest;selectedModel?:string|null}){
  const {runId,cardRevision,facet,config,manifestId,manifest,selectedModel}=input;
  if(manifest.identity.runId!==runId||manifest.identity.cardRevision!==cardRevision||manifest.identity.executor!==config.executor)throw new Error('Manifesto e execução não correspondem.');
  if(selectedModel&&config.executor!=='codex')throw new Error('Modelo selecionado para executor não Codex.');
  const resolution=capturedAgentResolution(manifest,config.agent);
  const modelRouting=capturedModelRouting(manifest,selectedModel??null);
  const recovery=capturedRecoveryAttempt(manifest);
  if(recovery&&(recovery.agent!==config.agent||recovery.policyHash!==hashContextValue(manifest.configuration.executionRecoveryPolicy)||((recovery.strategy==='specialist_recovery')!==(resolution?.strategy==='recovery_specialist'))||recovery.strategy==='model_escalation'&&modelRouting?.strategy!=='capacity_escalation'))throw new Error('Recibo de recuperação diverge da execução capturada.');
  if(!recovery&&resolution?.strategy==='recovery_specialist')throw new Error('Colaborador sem vínculo de recuperação.');
  const decision={
    schemaVersion:1 as const,
    cardRevision,
    developmentFacet:{revision:facet.revision,contentHash:facet.content_hash},
    principalAgent:recovery?.strategy==='specialist_recovery'?{id:recovery.principalAgent,status:'selected',strategy:'pinned',reason:'recovery_principal'}:resolution?{id:config.agent,status:config.agent?'selected':'unassigned',strategy:resolution.strategy,reason:resolution.reason,receipt:resolution}:{id:config.agent,status:config.agent?'configured':'unassigned'},
    ...(recovery?.strategy==='specialist_recovery'?{collaborator:{id:config.agent,status:'selected',receipt:resolution}}:{}),
    executor:config.executor,
    action:config.action,
    ...(recovery?{recovery}:{}),
    configurationHash:hashContextValue(config),
    context:{manifestId,manifestHash:manifest.integrityHash,contextHash:manifest.material.contextHash,promptHash:manifest.material.promptHash},
    sources:manifest.sources.map(source=>({id:source.id,type:source.type,version:source.version,contentHash:source.contentHash,availability:source.availability})),
    model:{id:selectedModel??null,status:selectedModel?'selected_for_codex_cli':config.executor==='codex'?'unverified_by_codex_adapter':'not_applicable',...(modelRouting?{receipt:modelRouting}:{})},
  };
  return {...decision,integrityHash:hashContextValue(decision)};
}

export function assertExecutionDecision(receipt:unknown,input:Parameters<typeof executionDecision>[0]){
  if(receipt===undefined)return 'legacy' as const;
  const expected=executionDecision(input);
  if(hashContextValue(receipt)!==hashContextValue(expected))throw new Error('A decisão capturada da execução diverge da configuração ou do manifesto.');
  return 'captured' as const;
}

/** Revalidate the original user configuration while preserving the resolved agent
 * and executor captured by the dispatcher. Legacy decisions retain exact checks. */
export function revalidateExecutionConfiguration(current:ExecutionConfig,captured:ExecutionConfig,manifest:ContextManifest|null):ExecutionConfig{
  const requestedHash=manifest?.configuration.requestedConfigHash;
  if(requestedHash===undefined){
    if(hashContextValue({...current,executor:current.executor||captured.executor})!==hashContextValue(captured))throw new Error('A configuração de execução mudou desde a captura.');
  }else if(requestedHash!==hashContextValue(current)||hashContextValue(applyRecoveryGuidance({...current,agent:captured.agent,executor:captured.executor},capturedRecoveryAttempt(manifest)))!==hashContextValue(captured))throw new Error('A configuração de execução mudou desde a captura.');
  return structuredClone(captured);
}
