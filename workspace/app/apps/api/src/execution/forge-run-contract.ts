import {createHash} from 'node:crypto';
import {isRemoteReadPath,remoteLocalToolPermissions} from './local-tool-contract';
import type {Integration} from './types';
import {validateWriteScope} from '../domain/write-scope';

export type ForgeRunDispatch={
  sourceRuntime:'prod';sourceRunId:string;sourceCardId:string;sourceProjectId:string;actorId:string;
  cardRevision:number;developmentFacetRevision:number;developmentFacetHash:string;contextManifestId:string;contextManifestHash:string;promptHash:string;dispatchDigest:string;
  title:string;prompt:string;workingDirectory:string;action:'analyze'|'implement-feature'|'review-code'|'execute';
  executor?:'codex'|'plugin';integrations?:Integration[];
  permissions:string[];writeScope?:string[];model?:string;agent?:string;contextDeliveryHash?:string;projectChecksHash?:string;recoveryEnabled?:true;
  repositoryTarget?:{componentId:string;projectEnvironmentId:string;checkoutPath:string;stage:'dev';branch:string};
};

/** The remote host only accepts plugin actions with a verified read-only implementation. */
export function assertForgeExecutor(config:{executor?:string|null;action?:string|null;integrations?:Integration[];permissions:string[];model?:string|null}){
  if(config.executor===undefined||config.executor==='codex'){
    if(!['analyze','implement-feature','review-code'].includes(String(config.action))||config.integrations?.length)throw new Error('Contrato de execução Codex inválido no Forge.');
    return;
  }
  if(config.executor!=='plugin'||config.action!=='execute'||config.model||!Array.isArray(config.integrations)||!config.integrations.length||config.integrations.length>10)throw new Error('Contrato de execução de plugin inválido no Forge.');
  const required=new Set<string>();
  for(const integration of config.integrations){
    if(!integration||Object.keys(integration).some(key=>!['plugin','action','config'].includes(key)))throw new Error('Action sem autorização remota de leitura do Forge.');
    if(integration.plugin==='filesystem'&&integration.action==='read'&&integration.config&&Object.keys(integration.config).length===1&&isRemoteReadPath(integration.config.path))required.add('filesystem.read');
    else{
      const permissions=remoteLocalToolPermissions(integration);
      if(!permissions)throw new Error('Action sem autorização remota de leitura do Forge.');
      for(const permission of permissions)required.add(permission);
    }
  }
  if(config.permissions.length!==required.size||!config.permissions.every(permission=>required.has(permission))||new Set(config.permissions).size!==required.size)throw new Error('Contrato de permissões de plugin inválido no Forge.');
}

function canonical(value:unknown):string{
  if(Array.isArray(value))return `[${value.map(canonical).join(',')}]`;
  if(value&&typeof value==='object')return `{${Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>`${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  return JSON.stringify(value);
}
export function forgeRunDispatchDigest(value:ForgeRunDispatch){
  const body:Partial<ForgeRunDispatch>={...value};
  delete body.dispatchDigest;
  return createHash('sha256').update(canonical(body)).digest('hex');
}

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sha256=/^[0-9a-f]{64}$/;
export function isDevRepositoryTarget(value:unknown):value is NonNullable<ForgeRunDispatch['repositoryTarget']>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='branch,checkoutPath,componentId,projectEnvironmentId,stage')return false;
  const {componentId,projectEnvironmentId,stage,checkoutPath,branch}=value as Record<string,unknown>;
  return typeof componentId==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(componentId)&&
    typeof projectEnvironmentId==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(projectEnvironmentId)&&
    stage==='dev'&&checkoutPath===`products/dev/${componentId}`&&
    typeof branch==='string'&&/^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/.test(branch)&&
    !['main','HEAD',componentId,componentId+'-hom'].includes(branch)&&!branch.includes('..')&&!branch.endsWith('.')&&
    branch.split('/').every(part=>part&&!part.startsWith('.')&&!part.toLowerCase().endsWith('.lock'));
}
const permissions=new Set(['ai.read','ai.write','filesystem.read','filesystem.write','process.execute']);
export function validateWorkspaceRunInput(value:unknown):ForgeRunDispatch{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Snapshot de execução inválido.');
  const input=value as Record<string,unknown>;
  const keys=['sourceRuntime','sourceRunId','sourceCardId','sourceProjectId','actorId','cardRevision','developmentFacetRevision','developmentFacetHash','contextManifestId','contextManifestHash','promptHash','dispatchDigest','title','prompt','workingDirectory','action','permissions','writeScope','model','agent','executor','integrations','contextDeliveryHash','projectChecksHash','recoveryEnabled','repositoryTarget'];
  const targetValid=input.repositoryTarget===undefined||isDevRepositoryTarget(input.repositoryTarget);
  if(Object.keys(input).some(key=>!keys.includes(key))||input.sourceRuntime!=='prod'||
    ![input.sourceRunId,input.sourceCardId,input.sourceProjectId,input.actorId,input.contextManifestId].every(item=>typeof item==='string'&&uuid.test(item))||
    !Number.isSafeInteger(input.cardRevision)||Number(input.cardRevision)<1||
    !Number.isSafeInteger(input.developmentFacetRevision)||Number(input.developmentFacetRevision)<1||
    ![input.developmentFacetHash,input.contextManifestHash,input.promptHash,input.dispatchDigest].every(item=>typeof item==='string'&&sha256.test(item))||
    typeof input.title!=='string'||!input.title.trim()||input.title.length>500||typeof input.prompt!=='string'||!input.prompt.trim()||Buffer.byteLength(input.prompt,'utf8')>750_000||
    typeof input.workingDirectory!=='string'||input.workingDirectory.length>1000||input.workingDirectory.includes('\0')||input.workingDirectory.includes('\\')||input.workingDirectory.startsWith('/')||
    (input.model!==undefined&&(typeof input.model!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(input.model)))||
    (input.agent!==undefined&&(typeof input.agent!=='string'||!/^[a-z][a-z0-9_-]{0,79}$/.test(input.agent)))||
    [input.contextDeliveryHash,input.projectChecksHash].some(hash=>hash!==undefined&&(typeof hash!=='string'||!sha256.test(hash)))||
    (input.recoveryEnabled!==undefined&&(input.recoveryEnabled!==true||input.executor==='plugin'))||!targetValid||
    (input.executor==='plugin'&&input.contextDeliveryHash!==undefined)||
    (input.executor!==undefined&&input.executor!=='codex'&&input.executor!=='plugin')||
    (input.integrations!==undefined&&!Array.isArray(input.integrations))||!Array.isArray(input.permissions)||input.permissions.length>10||input.permissions.some(permission=>typeof permission!=='string'||!permissions.has(permission))||
    (!Array.isArray(input.writeScope)||!input.writeScope.length||input.writeScope.length>100||input.writeScope.some(path=>typeof path!=='string'||!path||path.length>1000))){
    throw new Error('Snapshot de execução fora do contrato.');
  }
  const parsed=input as unknown as ForgeRunDispatch;
  assertForgeExecutor(parsed);
  if(parsed.writeScope!==undefined)parsed.writeScope=validateWriteScope(parsed.writeScope);
  if(forgeRunDispatchDigest(parsed)!==parsed.dispatchDigest || createHash('sha256').update(parsed.prompt).digest('hex')!==parsed.promptHash)throw new Error('Fingerprint da execução inválido.');
  return parsed;
}
