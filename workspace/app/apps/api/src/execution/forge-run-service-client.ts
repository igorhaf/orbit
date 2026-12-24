import {createHash,createHmac,randomUUID} from 'node:crypto';
import {HttpException} from '@nestjs/common';
import type {Db} from '../db';
import {observedJsonRequest,type IntegrationObserver} from '../plugins/integration-observation';
import {isId} from './security';
import {validateContextDeliveryDescriptor,type ContextDeliveryDescriptor} from './context-delivery';
import {validateProjectChecks} from './project-checks';

const forgePath='/internal/workspace/codex';
const workspacePath='/internal/forge/workspace-run';
function serviceRequest(origin:string,path:string,audience:string,secret:string,payload:Record<string,unknown>,allowLoopback:boolean,timeoutMs:number){
  const url=new URL(origin),loopback=/^http:\/\/(?:127\.0\.0\.1|\[::1\])(?::[0-9]+)?\/?$/.test(origin);
  if(url.username||url.password||url.pathname!=='/'||url.search||url.hash||(url.protocol!=='https:'&&!(allowLoopback&&loopback)))throw new Error('Origem de serviço inválida.');
  if(secret.length<32)throw new Error('Chave do gateway indisponível.');
  const target=new URL(path,url),method='POST',body=JSON.stringify(payload);
  const bodyBytes=Buffer.byteLength(body,'utf8');
  if(bodyBytes>1024*1024)throw new Error('Solicitação excede o limite do gateway.');
  const expires=String(Date.now()+30_000),nonce=randomUUID(),requestId=randomUUID(),digest=createHash('sha256').update(body).digest('hex');
  const signature=createHmac('sha256',secret).update(['orbit-service-v1',method,target.pathname,audience,expires,nonce,requestId,digest].join('\n')).digest('hex');
  const request=new Request(target,{method,body,redirect:'error',signal:AbortSignal.timeout(timeoutMs),headers:{
    'content-type':'application/json','x-orbit-audience':audience,'x-orbit-expires':expires,
    'x-orbit-nonce':nonce,'x-orbit-request-id':requestId,'x-orbit-signature':signature,
  }});
  return {request,bodyBytes};
}
// Bind one signed HTTP operation to the host's execution before awaiting I/O.
// The request UUID is also the receipt key. Retransmitting a receipt is idempotent.
function gatewayObserver(observer:IntegrationObserver|undefined,request:Request,runId?:string):IntegrationObserver|undefined{
  const id=request.headers.get('x-orbit-request-id');
  if(!observer||!isId(id)||!isId(runId))return observer;
  return event=>observer({...event,id,runId});
}
async function send(origin:string,path:string,audience:string,payload:Record<string,unknown>,timeoutMs:number,observer?:IntegrationObserver,runId?:string){
  const secret=process.env.ORBIT_FORGE_CODEX_SECRET||'';
  const allowLoopback=process.env.ORBIT_ENV==='development'&&process.env.ORBIT_WORKSPACE_CODEX_LOOPBACK_HTTP==='1';
  try{
    const {request,bodyBytes}=serviceRequest(origin,path,audience,secret,payload,allowLoopback,timeoutMs);
    return await observedJsonRequest(gatewayObserver(observer,request,runId),'workspace_gateway',request,{},async(response,json)=>{
      if(!response.ok){await response.body?.cancel().catch(()=>undefined);if([400,401,403,404,409,429].includes(response.status))throw new HttpException('O serviço remoto recusou a operação.',response.status);throw new HttpException('Gateway privado entre Workspace e Forge indisponível.',503)}
      try{return await json() as Record<string,unknown>}catch{throw new HttpException('Resposta inválida do gateway privado.',503)}
    },{requestBodyBytes:bodyBytes});
  }catch(error){if(error instanceof HttpException)throw error;throw new HttpException('Gateway privado entre Workspace e Forge indisponível.',503)}
}

export function callForgeRunGateway(payload:Record<string,unknown>,observer?:IntegrationObserver,runId?:string){
  const allowLoopback=process.env.ORBIT_ENV==='development'&&process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP==='1';
  const secret=process.env.ORBIT_FORGE_CODEX_SECRET||'';
  let signed:ReturnType<typeof serviceRequest>;try{signed=serviceRequest(process.env.ORBIT_FORGE_CODEX_ORIGIN||'',forgePath,'orbit-forge-codex',secret,payload,allowLoopback,35_000)}catch{throw new HttpException('Gateway Codex do Forge indisponível.',503)}
  return observedJsonRequest(gatewayObserver(observer,signed.request,runId),'forge_gateway',signed.request,{},async(response,json)=>{
    if(!response.ok){await response.body?.cancel().catch(()=>undefined);if([400,403,404,409,429].includes(response.status))throw new HttpException('O Forge recusou a operação solicitada.',response.status);throw new HttpException('O gateway Codex do Forge está indisponível.',503)}
    try{return await json() as Record<string,unknown>}catch{throw new HttpException('Resposta inválida do gateway Codex do Forge.',503)}
  },{requestBodyBytes:signed.bodyBytes}).catch(error=>{if(error instanceof HttpException)throw error;throw new HttpException('O gateway Codex do Forge está indisponível.',503)});
}

export async function authorizeWorkspaceRun(payload:Record<string,unknown>,observer?:IntegrationObserver,runId?:string):Promise<{authorized:boolean;dispatchDigest:string;actorEmail?:string;contextDelivery?:ContextDeliveryDescriptor;projectChecks?:string[][]}>{
  const result=await send(process.env.ORBIT_WORKSPACE_CODEX_ORIGIN||'',workspacePath,'orbit-workspace-forge-run',payload,8_000,observer,runId);
  if(result.authorized!==true||result.dispatchDigest!==payload.dispatchDigest)throw new Error('A autorização remota não corresponde à execução.');
  if(result.actorEmail!==undefined&&(typeof result.actorEmail!=='string'||!validActorEmail(result.actorEmail)))throw new Error('Identidade verificada inválida.');
  const contextDelivery=validateContextDeliveryDescriptor(result.contextDelivery);
  const projectChecks=result.projectChecks===undefined?undefined:validateProjectChecks(result.projectChecks);
  return {authorized:true,dispatchDigest:String(result.dispatchDigest),...(typeof result.actorEmail==='string'?{actorEmail:result.actorEmail}:{}),...(contextDelivery?{contextDelivery}:{}),...(projectChecks?{projectChecks}:{})};
}


function validActorEmail(email:string){return email.length<=254&&/^\S+@\S+\.\S+$/.test(email)}

/** Only the signed service may carry a verified address between isolated account stores. */
export async function verifiedRunActorEmail(db:Db,actorId:string):Promise<string|undefined>{
  const account=await db.one<{email:string}>('SELECT email FROM users WHERE id=$1 AND disabled=false AND email_verified=true',[actorId]);
  return account&&validActorEmail(account.email)?account.email:undefined;
}

export async function resolveForgeRunActor(db:Db,sourceActorId:unknown,email:unknown):Promise<string>{
  if(!isId(sourceActorId))throw new HttpException('Identidade de execução inválida.',403);
  if(email===undefined)return sourceActorId;
  if(typeof email!=='string'||!validActorEmail(email))throw new HttpException('Identidade verificada inválida.',403);
  const target=await db.one<{id:string}>('SELECT id FROM users WHERE lower(email)=lower($1) AND disabled=false AND email_verified=true',[email]);
  if(!target||!isId(target.id))throw new HttpException('Conta verificada do Forge indisponível.',403);
  return target.id;
}

/** Generic signed read/write request to the Workspace-side Forge gateway. */
export function callWorkspaceGateway(payload:Record<string,unknown>,timeoutMs=8_000,observer?:IntegrationObserver,runId?:string):Promise<Record<string,unknown>>{
  return send(process.env.ORBIT_WORKSPACE_CODEX_ORIGIN||'',workspacePath,'orbit-workspace-forge-run',payload,timeoutMs,observer,runId);
}

/** Signed transport for optional product gateways; the caller owns the operation and permissions. */
export async function callSignedService(origin:string,path:string,audience:string,secret:string,payload:Record<string,unknown>,timeoutMs=8_000):Promise<Record<string,unknown>>{
  const allowLoopback=process.env.ORBIT_ENV==='development'&&process.env.ORBIT_OBSERVABILITY_LOOPBACK_HTTP==='1';
  let response:Response;try{response=await fetch(serviceRequest(origin,path,audience,secret,payload,allowLoopback,timeoutMs).request)}catch{throw new HttpException('Serviço privado indisponível.',503)}
  if(!response.ok){await response.body?.cancel().catch(()=>undefined);if([400,401,403,404,409,429].includes(response.status))throw new HttpException('O serviço privado recusou a operação.',response.status);throw new HttpException('Serviço privado indisponível.',503)}
  try{return await response.json() as Record<string,unknown>}catch{throw new HttpException('Resposta inválida do serviço privado.',503)}
}
