import {readFileSync,statSync} from 'node:fs';
import {parse} from 'dotenv';
import {HttpException} from '@nestjs/common';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const key='ORBIT_FORGE_CODEX_PROJECT_MAP';
const cache=new Map<string,{identity:string;map:Record<string,string>}>();

function parseMap(raw:string|undefined):Record<string,string>{
  if(!raw)throw new HttpException('Mapeamento indisponível.',503);
  try{
    const value:unknown=JSON.parse(raw);
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.entries(value).some(([source,target])=>!uuid.test(source)||typeof target!=='string'||!uuid.test(target)))throw new Error('invalid map');
    return value as Record<string,string>;
  }catch{throw new HttpException('Mapeamento inválido.',503)}
}

/** The native development configuration is authoritative when explicitly
 * supplied by the host. Reconciliation publishes that file atomically, so a
 * new mapping can be used without interrupting active conversations. */
function configuredMap(env:NodeJS.ProcessEnv):Record<string,string>{
  const file=env.ORBIT_ENV==='development'?env.ORBIT_API_ENV_FILE:undefined;
  if(!file)return parseMap(env[key]);
  try{
    const identity=()=>{
      const info=statSync(file,{bigint:true});
      if(!info.isFile()||info.size>1_000_000n)throw new Error('invalid configuration file');
      return `${info.dev}:${info.ino}:${info.mtimeNs}:${info.size}`;
    };
    const before=identity(),previous=cache.get(file);
    if(previous?.identity===before)return previous.map;
    const map=parseMap(parse(readFileSync(file,'utf8'))[key]);
    if(identity()!==before)throw new Error('configuration changed while reading');
    cache.set(file,{identity:before,map});return map;
  }catch(error){if(error instanceof HttpException)throw error;throw new HttpException('Mapeamento indisponível.',503)}
}

export function mapForgePlanningProject(projectId:string,env:NodeJS.ProcessEnv=process.env):string{
  const map=configuredMap(env),target=Object.hasOwn(map,projectId)?map[projectId]:undefined;
  if(!target)throw new HttpException('Projeto sem mapeamento.',403);
  return target;
}
