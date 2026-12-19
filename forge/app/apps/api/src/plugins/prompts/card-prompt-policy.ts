import type {DatabasePort} from '../../database-port';
import {scopedPromptInstruction} from '../../execution/context-delivery';
import type {ContextCompilerPolicy} from '../../execution/context-compiler';
import {modelRoutingPolicy,resolveExecutionModel,type ModelRoutingReceipt} from '../../execution/model-router';
import {capturedTokenBudget,planTokenBudget,recordedPromptBudgetHistorySql,revisionBudgetHistory,type BudgetStage,type ExecutionUsage,type PriorBudgetAttempt} from '../../execution/token-budget';
import type {StoredContextManifest} from '../../execution/context-manifest';
import type {CodexModelOption,PromptUsageTracking} from '../ai/codex-provider';

/** A resumed prompt is another immutable turn of the same request. */
export const promptBudgetHistorySql=`WITH prompts AS (${recordedPromptBudgetHistorySql}),technical AS (
  SELECT r.id,r.status,m.manifest #> '{configuration,tokenBudget}' AS plan,r.output->'aiUsage' AS usage
  FROM card_runs r LEFT JOIN context_run_manifests m ON m.queue='card_runs' AND m.run_id=r.id AND m.turn=0 AND m.id::text=r.input->>'context_manifest_id'
  WHERE r.card_id=$1 AND r.card_revision=$2 AND r.project_id=$3 AND r.executor='codex'
  ORDER BY r.created_at,r.id
) SELECT id,status,plan,usage FROM (SELECT id,status,plan,usage FROM technical UNION ALL SELECT id,status,plan,usage FROM prompts) history ORDER BY id`;

export function validatePromptModelCatalog(model:string|null,effort:string|null,catalog:CodexModelOption[]){
  if(!catalog.some(option=>option.id===model&&option.reasoningEfforts.some(value=>value===effort)))throw new Error('O modelo e o esforço configurados não estão disponíveis no catálogo atual.');
}

/** Estimate the exact controlled envelope and the captured context reservations. */
export function planCardPrompt(input:{config:Record<string,unknown>;action:string;stage?:BudgetStage;model:string|null;catalog:CodexModelOption[];material:string;writeScope?:string[];compilerPolicy:ContextCompilerPolicy|null;previousRouting?:ModelRoutingReceipt;previousAttempts:PriorBudgetAttempt[];budgetEnabled:boolean}){
  const {compilerPolicy,material,writeScope}=input;
  if(input.budgetEnabled&&input.config.token_budget!==undefined&&!compilerPolicy)throw new Error('O orçamento de IA exige o compilador de contexto habilitado.');
  const estimatedInput=Buffer.byteLength(scopedPromptInstruction(material,writeScope),'utf8')+(compilerPolicy?.budget.reservedExternalTokens??0)+(compilerPolicy?.budget.reservedOperationTokens??0);
  const estimatedOutput=compilerPolicy?.budget.reservedResponseTokens??0;
  const modelRouting=resolveExecutionModel({requested:input.model,policy:modelRoutingPolicy(input.config.model_routing,input.action),catalog:input.catalog,estimatedInput,estimatedOutput});
  if(input.previousRouting&&(modelRouting.selected!==input.previousRouting.selected||modelRouting.policyHash!==input.previousRouting.policyHash))throw new Error('O modelo ou a política de roteamento da pergunta mudou.');
  const tokenBudget=input.budgetEnabled?planTokenBudget(input.config.token_budget,estimatedInput,estimatedOutput,revisionBudgetHistory(input.previousAttempts),input.stage??'prompt'):undefined;
  return {modelRouting,tokenBudget};
}

/** Prevent repeated writes or a receipt carrying another turn's plan. */
export async function recordCardPromptUsage(db:DatabasePort,manifestId:string,receipt:ExecutionUsage){
  const serialized=JSON.stringify(receipt);
  const written=await db.query(`INSERT INTO prompt_turn_usage(manifest_id,receipt)
    SELECT id,$2::jsonb FROM context_run_manifests WHERE id=$1 AND queue='card_ai_runs'
      AND manifest #> '{configuration,tokenBudget}'=$2::jsonb->'plan'
    ON CONFLICT(manifest_id) DO NOTHING RETURNING manifest_id`,[manifestId,serialized]);
  if(written.length)return;
  if(!await db.one('SELECT manifest_id FROM prompt_turn_usage WHERE manifest_id=$1 AND receipt=$2::jsonb',[manifestId,serialized]))throw new Error('O recibo de consumo diverge do plano registrado para o turno.');
}

export function cardPromptUsageTracking(db:DatabasePort,record:StoredContextManifest|null):PromptUsageTracking|undefined{
  if(!record)return undefined;
  const plan=capturedTokenBudget(record.manifest);
  return plan?{plan,onReceipt:receipt=>recordCardPromptUsage(db,record.id,receipt)}:undefined;
}
