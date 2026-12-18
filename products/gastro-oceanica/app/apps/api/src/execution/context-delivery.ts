import {hashContextText,type ContextObject,type ContextManifest} from './context-manifest';
import {contextCompilerMaterialBudget,type ContextCompilerPolicy} from './context-compiler';
import {capturedTokenBudget,validateTokenBudget,type TokenBudgetPlan} from './token-budget';

/** Internal host/adapter contract, never accepted from a card or document. */
export type ContextDeliveryContract = {
  compiledHash:string;policy:ContextCompilerPolicy;dynamicContextBudgetBytes?:number;usageBudget?:TokenBudgetPlan;
  onDelivery?:(receipt:ContextObject)=>Promise<void>|void;
};

export type ContextDeliveryDescriptor=Omit<ContextDeliveryContract,'onDelivery'>;

/** A delivery descriptor is derived from an immutable source manifest and host policy. */
export function contextDeliveryDescriptor(manifest:ContextManifest,policy:ContextCompilerPolicy|null,dynamicContextBudgetBytes=0):ContextDeliveryDescriptor|undefined{
  if(!policy||manifest.identity.executor!=='codex')return undefined;
  const compilation=manifest.configuration.contextCompilation;
  if(!compilation||typeof compilation!=='object'||Array.isArray(compilation)||compilation.status!=='ready'||compilation.compiledHash!==manifest.material.promptHash)throw new Error('Material compilado fora do manifesto autorizado.');
  const usageBudget=capturedTokenBudget(manifest);
  return {compiledHash:manifest.material.promptHash,policy,...(usageBudget?{usageBudget}:{}),...(dynamicContextBudgetBytes?{dynamicContextBudgetBytes}:{})};
}

/** Validate the signed service response before it reaches an executor. */
export function validateContextDeliveryDescriptor(value:unknown):ContextDeliveryDescriptor|undefined{
  if(value===undefined)return undefined;
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Contrato de entrega remoto inválido.');
  const descriptor=value as ContextDeliveryDescriptor;
  if(Object.keys(descriptor).some(key=>!['compiledHash','policy','dynamicContextBudgetBytes','usageBudget'].includes(key))||typeof descriptor.compiledHash!=='string'||!/^[a-f0-9]{64}$/.test(descriptor.compiledHash))throw new Error('Contrato de entrega remoto inválido.');
  contextCompilerMaterialBudget(descriptor.policy);
  if(descriptor.usageBudget!==undefined)validateTokenBudget(descriptor.usageBudget);
  const dynamic=descriptor.dynamicContextBudgetBytes??0;
  if(!Number.isSafeInteger(dynamic)||dynamic<0||dynamic>descriptor.policy.budget.reservedExternalTokens)throw new Error('Reserva remota de consultas inválida.');
  return descriptor;
}

/** Keep the direct prompt provider and its budget estimate on the same envelope. */
export function scopedPromptInstruction(instruction:string,writeScope?:string[]){
  return writeScope===undefined?instruction:`ESCRITA LIMITADA A ESTES ARQUIVOS (alterações fora desta lista interrompem a execução; restauração exige autoria comprovada):\n${writeScope.join('\n')}\n\n${instruction}`;
}

/** Describes the exact text envelope controlled by Orbit, not provider memory or image tokens. */
export function prepareContextDelivery(compiledText:string,envelope:string,contract:ContextDeliveryContract):ContextObject {
  if(hashContextText(compiledText)!==contract.compiledHash)throw new Error('O material entregue diverge da compilação autorizada.');
  const budget=contract.policy.budget;
  const available=contextCompilerMaterialBudget(contract.policy);
  const compiledBytes=Buffer.byteLength(compiledText,'utf8'),envelopeBytes=Buffer.byteLength(envelope,'utf8');
  if(!envelope.includes(compiledText)||envelopeBytes<compiledBytes)throw new Error('O adaptador substituiu o contexto compilado.');
  const dynamic=contract.dynamicContextBudgetBytes??0;
  if(!Number.isSafeInteger(dynamic)||dynamic<0||dynamic>budget.reservedExternalTokens)throw new Error('Reserva de consultas dinâmicas inválida.');
  if(compiledBytes>available||envelopeBytes-compiledBytes+dynamic>budget.reservedExternalTokens||envelopeBytes+dynamic>available+budget.reservedExternalTokens)throw new Error('O envelope do executor excede o orçamento de contexto autorizado.');
  return {schemaVersion:1,boundary:'codex_cli_stdin',compiledHash:contract.compiledHash,envelopeHash:hashContextText(envelope),policy:contract.policy.id,estimator:'utf8-bytes-upper-bound/1',compiledEstimatedTokens:compiledBytes,envelopeEstimatedTokens:envelopeBytes,externalEstimatedTokens:envelopeBytes-compiledBytes,billableTokensKnown:false,providerMemoryControlled:false,imageTokensKnown:false,dynamicContextBudgetBytes:dynamic};
}

export const codexExecutionEnvelope=(action:string,permissions:string[],prompt:string)=>`Action: ${action}\nConfigured action permissions: ${permissions.join(', ')}\nWork only inside the project root validated for this run while its Orbit Core write lease is active, and restrict changes to the authorized write scope. Never modify Git refs, the index, or worktree metadata. Never read credentials or contact external services.\n\n${prompt}`;
