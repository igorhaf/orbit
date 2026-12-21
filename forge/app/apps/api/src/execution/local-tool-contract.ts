import {isValidationSummary,type ValidationSummary} from '../domain/validation-summary';
import {isProcessResourceReceipt,type ProcessResourceReceipt} from './process-resource-contract';
import {isAbsolute} from 'node:path';
import type {Integration} from './types';
import type {PluginOutput} from '../plugins/contract';

export const responsibilityPreviewLayers=['presentation','api','application','domain','ports','adapters','infrastructure','declarations','engineering','test'] as const;
export function isResponsibilityPreviewLayer(value:unknown):value is typeof responsibilityPreviewLayers[number]{return responsibilityPreviewLayers.some(layer=>layer===value);}

const isolatedReadActions=new Set(['inspect-file','git-status','git-diff-summary']);
export function isIsolatedLocalTool(plugin:string,action:string){
  return plugin==='local-tools'&&isolatedReadActions.has(action);
}
const remoteActions=new Set([...isolatedReadActions,'dependency-inventory','coverage-plan','knowledge-review-plan','efficiency','validation-plan','template-plan']);
export function isRemoteLocalToolAction(action:string){return remoteActions.has(action);}
export function isRemoteReadPath(path:unknown):path is string{
  return typeof path==='string'&&!!path.trim()&&path.length<=1000&&!isAbsolute(path)&&!path.includes('\\')&&!path.includes('\0')&&!path.split('/').some(part=>part==='..'||part==='.');
}
export const validationPathLimit=8;
export function isValidationPathSelection(value:unknown):value is string|string[]{
  const paths=Array.isArray(value)?value:[value];
  return paths.length>0&&paths.length<=validationPathLimit&&paths.every(path=>isRemoteReadPath(path)&&!path.includes(','))&&Buffer.byteLength(JSON.stringify({path:value}))<=10000;
}
/** Remote tools accept only their fixed, read-only argument shapes. */
export function remoteLocalToolPermissions(integration:Integration):string[]|null{
  if(integration.plugin!=='local-tools'||!isRemoteLocalToolAction(integration.action))return null;
  const config=integration.config;
  if(!config||typeof config!=='object'||Array.isArray(config))return null;
  const keys=Object.keys(config);
  let valid=false;
  switch(integration.action){
    case 'dependency-inventory':valid=isRemoteReadPath(config.path)&&(keys.length===1||keys.length===2&&isResponsibilityPreviewLayer(config.proposedLayer));break;
    case 'git-status':valid=keys.length===0;break;
    case 'git-diff-summary':valid=keys.length===0||keys.length===1&&typeof config.staged==='boolean';break;
    case 'coverage-plan':valid=(keys.length===2&&config.scope===undefined||keys.length===3&&(config.scope==='main'||config.scope==='sub'))&&isRemoteReadPath(config.matrix)&&isRemoteReadPath(config.classification);break;
    case 'knowledge-review-plan':valid=(keys.length===1&&config.limit===undefined||keys.length===2&&Number.isSafeInteger(config.limit)&&Number(config.limit)>=1&&Number(config.limit)<=10)&&typeof config.runtime==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(config.runtime);break;
    case 'validation-plan':valid=keys.length===1&&isValidationPathSelection(config.path);break;
    case 'template-plan':valid=(keys.length===2&&config.model===undefined||keys.length===3&&config.kind==='plugin'&&isRemoteReadPath(config.model))&&(config.kind==='product'||config.kind==='plugin')&&typeof config.id==='string'&&config.id.length<=80&&/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(config.id);break;
    default:valid=keys.length===1&&isRemoteReadPath(config.path);
  }
  if(!valid)return null;
  return integration.action==='inspect-file'?['filesystem.read']:['filesystem.read','process.execute'];
}
export type LocalToolResult={schemaVersion:1;tool:string;status:'completed';durationMs:number;inputBytes:number;resultBytes:number;exitCode:number|null;resources?:ProcessResourceReceipt;validation?:ValidationSummary;data:unknown};

export type LocalToolFailureReceipt=Omit<LocalToolResult,'status'|'data'>&{status:'failed';data:null};
export class LocalToolExecutionError extends Error{
  constructor(message:string,readonly receipt:LocalToolFailureReceipt){super(message);this.name='LocalToolExecutionError';}
}
export function localToolFailureOutput(error:unknown){
  if(!(error instanceof LocalToolExecutionError))return undefined;
  return {summary:'Ferramenta local interrompida por falha.',outputs:[{type:'local-tool',label:error.receipt.tool,value:error.receipt}]};
}

export function verifyLocalToolReceipt(output:PluginOutput,action:string):LocalToolResult{
  const value=output?.value as LocalToolResult|undefined;
  if(output?.type!=='local-tool'||output.label!==action||!value||value.schemaVersion!==1||value.tool!==action||value.status!=='completed'||value.exitCode!==null&&(!Number.isSafeInteger(value.exitCode)||value.exitCode<0||value.exitCode>255)||![value.durationMs,value.inputBytes,value.resultBytes].every(n=>Number.isSafeInteger(n)&&n>=0)||value.inputBytes>10000||value.resultBytes>32000||value.resources!==undefined&&(!isProcessResourceReceipt(value.resources)||action==='inspect-file'||value.exitCode===null)||!value.data||typeof value.data!=='object'||Buffer.byteLength(JSON.stringify(value.data))!==value.resultBytes)throw new Error('Recibo da ferramenta local inválido.');
  if(value.validation!==undefined&&(action!=='validation-run'||!isValidationSummary(value.validation)))throw new Error('Resumo de validação inválido.');
  return value;
}
