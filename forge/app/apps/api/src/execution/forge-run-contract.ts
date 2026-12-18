import {createHash} from 'node:crypto';
import {isRemoteReadPath,remoteLocalToolPermissions} from './local-tool-contract';
import type {Integration} from './types';

export type ForgeRunDispatch={
  sourceRuntime:'prod';sourceRunId:string;sourceCardId:string;sourceProjectId:string;actorId:string;
  cardRevision:number;developmentFacetRevision:number;developmentFacetHash:string;contextManifestId:string;contextManifestHash:string;promptHash:string;dispatchDigest:string;
  title:string;prompt:string;workingDirectory:string;action:'analyze'|'implement-feature'|'review-code'|'execute';
  executor?:'codex'|'plugin';integrations?:Integration[];
  permissions:string[];writeScope?:string[];model?:string;agent?:string;contextDeliveryHash?:string;projectChecksHash?:string;recoveryEnabled?:true;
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
