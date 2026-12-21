import {realpath,stat,readFile} from 'node:fs/promises';
import {isAbsolute,relative,resolve,sep} from 'node:path';

import {isReservedExecutionPath} from '../domain/execution-resource-policy';

export async function safePath(root:string,path:string,kind:'file'|'directory'='file',maxFileBytes=64000){
  if(typeof path!=='string'||path.length>1000||path.includes('\0')||path.includes('\\'))throw new Error('Caminho inválido.');
  const base=await realpath(root),candidate=await realpath(isAbsolute(path)?path:resolve(base,path));
  const rel=relative(base,candidate);
  if(rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel)||isReservedExecutionPath(rel.replaceAll(sep,'/')))throw new Error('Caminho fora do projeto ou recurso reservado.');
  const info=await stat(candidate);
  if(kind==='directory'?!info.isDirectory():!info.isFile())throw new Error('Tipo de recurso inválido.');
  if(kind==='file'&&info.size>maxFileBytes)throw new Error(maxFileBytes===64000?'Recurso excede 64 KB.':'Recurso excede o limite de leitura autorizado.');
  return candidate;
}
export async function readResource(root:string,path:string){return readFile(await safePath(root,path),'utf8')}
