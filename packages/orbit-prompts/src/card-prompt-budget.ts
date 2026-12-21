import {scopedPromptInstruction} from '../../execution/context-delivery';
import type {ContextCompilerPolicy} from '../../execution/context-compiler';
import {modelRoutingPolicy,resolveExecutionModel,type ModelRoutingReceipt} from '../../execution/model-router';
import {planTokenBudget,revisionBudgetHistory,type BudgetStage,type PriorBudgetAttempt} from '../../execution/token-budget';
import type {ModelCatalogOption} from '../ai-port';

export function validatePromptModelCatalog(model:string|null,effort:string|null,catalog:ModelCatalogOption[]){
  if(!catalog.some(option=>option.id===model&&option.reasoningEfforts.some(value=>value===effort)))throw new Error('O modelo e o esforço configurados não estão disponíveis no catálogo atual.');
}

/** Estimate the exact controlled envelope and the captured context reservations. */
export function planCardPrompt(input:{config:Record<string,unknown>;action:string;stage?:BudgetStage;model:string|null;catalog:ModelCatalogOption[];material:string;writeScope?:string[];compilerPolicy:ContextCompilerPolicy|null;previousRouting?:ModelRoutingReceipt;previousAttempts:PriorBudgetAttempt[];budgetEnabled:boolean}){
  const {compilerPolicy,material,writeScope}=input;
  if(input.budgetEnabled&&input.config.token_budget!==undefined&&!compilerPolicy)throw new Error('O orçamento de IA exige o compilador de contexto habilitado.');
  const estimatedInput=Buffer.byteLength(scopedPromptInstruction(material,writeScope),'utf8')+(compilerPolicy?.budget.reservedExternalTokens??0)+(compilerPolicy?.budget.reservedOperationTokens??0);
  const estimatedOutput=compilerPolicy?.budget.reservedResponseTokens??0;
  const modelRouting=resolveExecutionModel({requested:input.model,policy:modelRoutingPolicy(input.config.model_routing,input.action),catalog:input.catalog,estimatedInput,estimatedOutput});
  if(input.previousRouting&&(modelRouting.selected!==input.previousRouting.selected||modelRouting.policyHash!==input.previousRouting.policyHash))throw new Error('O modelo ou a política de roteamento da pergunta mudou.');
  const tokenBudget=input.budgetEnabled?planTokenBudget(input.config.token_budget,estimatedInput,estimatedOutput,revisionBudgetHistory(input.previousAttempts),input.stage??'prompt'):undefined;
  return {modelRouting,tokenBudget};
}
