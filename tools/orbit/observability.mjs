import {createHash,createHmac,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const path='/internal/workspace/codex';
const audience='orbit-forge-codex';
const products=['forge','workspaceNative','rumoNative','gastroNative'];
const hoursAllowed=new Set([1,24,168,720]);

function parse(args){
  if(args[0]!=='verify')throw new Error('Uso: observability verify --actor-email <email>|--actor-bootstrap [--hours 1|24|168|720]');
  const options={hours:24,actorEmail:null,actorBootstrap:false};
  for(let i=1;i<args.length;i++){
    const value=args[i];
    if(value==='--actor-email'&&args[i+1])options.actorEmail=args[++i];
    else if(value==='--actor-bootstrap')options.actorBootstrap=true;
    else if(value==='--hours'&&args[i+1])options.hours=Number(args[++i]);
    else throw new Error(`Opção inválida: ${value}`);
  }
  if(!hoursAllowed.has(options.hours)||Boolean(options.actorEmail)===options.actorBootstrap)throw new Error('Informe um único ator e uma janela válida.');
  return options;
}

function gatewayOrigin(raw,allowLoopback){
  const origin=new URL(raw);
  const local=origin.protocol==='http:'&&['127.0.0.1','[::1]'].includes(origin.hostname);
  if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash||
    (origin.protocol!=='https:'&&!(allowLoopback&&local)))throw new Error('Origem privada do Forge inválida.');
  return origin;
}

export function signedRequest(origin,secret,payload,allowLoopback){
  if(typeof secret!=='string'||secret.length<32)throw new Error('Chave de serviço indisponível.');
  const url=new URL(path,gatewayOrigin(origin,allowLoopback));
  const body=JSON.stringify(payload),expires=String(Date.now()+20_000),nonce=randomUUID(),requestId=randomUUID();
  const digest=createHash('sha256').update(body).digest('hex');
  const signature=createHmac('sha256',secret).update(['orbit-service-v1','POST',path,audience,expires,nonce,requestId,digest].join('\n')).digest('hex');
  return new Request(url,{method:'POST',body,redirect:'error',signal:AbortSignal.timeout(15_000),headers:{
    'content-type':'application/json','x-orbit-audience':audience,'x-orbit-expires':expires,
    'x-orbit-nonce':nonce,'x-orbit-request-id':requestId,'x-orbit-signature':signature,
  }});
}

export function summarize(value,hours){
  if(!value||typeof value!=='object'||value.schema!=='orbit-observability/1'||
    !['available','partial','unavailable'].includes(value.status)||!Array.isArray(value.events)||!Array.isArray(value.metrics)||
    !Number.isSafeInteger(value.sampleLimit)||value.sampleLimit<1||value.sampleLimit>100||value.events.length>value.sampleLimit||
    value.metrics.some(row=>!row||!Number.isSafeInteger(row.events)||row.events<0))throw new Error('Resposta OAM inválida.');
  const safeStatus=status=>['available','unavailable'].includes(status)?status:'missing';
  const sourceStatus=Object.fromEntries(products.map(product=>[product,safeStatus(value.sourceStatus?.[product])]));
  const metricSourceStatus=Object.fromEntries(products.map(product=>[product,safeStatus(value.metricSourceStatus?.[product])]));
  const metricEvents=value.metrics.reduce((total,row)=>total+(Number.isSafeInteger(row?.events)&&row.events>=0?row.events:0),0);
  const ok=value.status==='available'&&Object.values(sourceStatus).every(status=>status==='available')&&Object.values(metricSourceStatus).every(status=>status==='available');
  return {ok,operation:'observability-verify',verifiedAt:new Date().toISOString(),hours,status:value.status,
    sourceStatus,metricSourceStatus,sampleEvents:value.events.length,sampleLimit:value.sampleLimit,
    metricBuckets:value.metrics.length,metricEvents,countsAre:'events-in-window-not-unique-operations'};
}

export async function execute(_command,args,{root}){
  const options=parse(args);
  const workspaceApi=resolve(root,'workspace/app/apps/api');
  const require=createRequire(resolve(workspaceApi,'package.json'));
  const env=require('dotenv').parse(readFileSync(resolve(workspaceApi,'.env')));
  const actorEmail=options.actorBootstrap?env.ORBIT_BOOTSTRAP_ROOT_EMAIL:options.actorEmail;
  if(typeof actorEmail!=='string'||actorEmail.length>320||!/^\S+@\S+\.\S+$/.test(actorEmail))throw new Error('Ator inválido.');
  const origin=env.ORBIT_FORGE_CODEX_ORIGIN||process.env.ORBIT_FORGE_CODEX_ORIGIN||'';
  const secret=env.ORBIT_FORGE_CODEX_SECRET||process.env.ORBIT_FORGE_CODEX_SECRET||'';
  const allowLoopback=env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP==='1';
  let response;
  try{response=await fetch(signedRequest(origin,secret,{operation:'observability_snapshot',actorEmail,hours:options.hours},allowLoopback));}
  catch{return {ok:false,operation:'observability-verify',hours:options.hours,error:'gateway-unreachable'}}
  if(!response.ok){await response.body?.cancel().catch(()=>{});return {ok:false,operation:'observability-verify',hours:options.hours,error:`gateway-http-${response.status}`}}
  let value;
  try{value=await response.json()}catch{return {ok:false,operation:'observability-verify',hours:options.hours,error:'invalid-json'}}
  return summarize(value,options.hours);
}
