import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync, lstatSync, realpathSync } from 'node:fs';
import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import type { Action } from './model';

type Host = {
  target: string;
  healthy: boolean;
  running: boolean | null;
  knownGood: { baseline: string };
  actions: Action[];
  processes: { unit?: string; pid: number; rss?: number; state: string }[];
};
type Snapshot = {
  schemaVersion: number;
  mode: string;
  operationalAuthority: boolean;
  environments: Host[];
  matrix: { repository: string; branch: string; stage: string; status: string; commit?: string }[];
  events: { target: string; action: string; type: string; id: string; at: string }[];
};
const serviceError = () => new ServiceUnavailableException('CONTROL indisponível. As operações de processo estão bloqueadas.');
const signature = (secret: string, parts: unknown[]) =>
  createHmac('sha256',secret).update(JSON.stringify(parts)).digest('hex');

// Authority selection is explicit, independent of reachability. A missing or
// rotated credential after handover leaves every mutation on the same route.
let transferred=false;
export function controlSelected() {
  transferred ||= process.env.ORBIT_CONTROL_MODE !== undefined || process.env.ORBIT_CONTROL_CONNECTION !== undefined;
  return transferred;
}

function connection() {
  const file=process.env.ORBIT_CONTROL_CONNECTION;
  const mode=process.env.ORBIT_CONTROL_MODE;
  if(!file || (mode!=='prod' && mode!=='laboratory') || realpathSync(file)!==file)throw serviceError();
  const info=lstatSync(file);
  if(!info.isFile() || info.size>1024 || info.uid!==process.getuid?.() || (info.mode&0o077))throw serviceError();
  const input=JSON.parse(readFileSync(file,'utf8'));
  if(Object.keys(input).sort().join(',')!=='endpoint,secret' || typeof input.secret!=='string' ||
    !/^[a-f0-9]{64}$/.test(input.secret) || typeof input.endpoint!=='string' ||
    !/^http:\/\/127\.0\.0\.1:[1-9][0-9]{3,4}$/.test(input.endpoint))throw serviceError();
  const port=Number(new URL(input.endpoint).port);
  if(port<1024 || (mode==='laboratory' && process.env.ORBIT_ENV!=='test'))throw serviceError();
  return {mode,endpoint:input.endpoint as string,secret:input.secret as string};
}

async function request(link:ReturnType<typeof connection>,actor:string,route:string,body?:object) {
  const nonce=Date.now().toString(16).padStart(12,'0')+randomBytes(26).toString('hex');
  const subject=createHash('sha256').update(actor).digest('hex');
  const method=body?'POST':'GET', payload=body?JSON.stringify(body):'';
  const response=await fetch(link.endpoint+route,{
    method,body:body?payload:undefined,redirect:'error',cache:'no-store',
    headers:{'Content-Type':'application/json','X-Orbit-Control':'1','X-Orbit-Request':nonce,'X-Orbit-Actor':subject,
      'X-Orbit-Proof':signature(link.secret,[method,route,nonce,subject,payload])},
    signal:AbortSignal.timeout(body?30000:5000)
  });
  if(!response.body)throw serviceError();
  const chunks:Uint8Array[]=[];
  let size=0;
  const reader=response.body.getReader();
  try{
    for(;;){
      const chunk=await reader.read();
      if(chunk.done)break;
      size+=chunk.value.byteLength;
      if(size>262144){await reader.cancel();throw serviceError();}
      chunks.push(chunk.value);
    }
  }finally{reader.releaseLock();}
  const raw=Buffer.concat(chunks).toString('utf8');
  const data=JSON.parse(raw);
  const expected=signature(link.secret,[response.status,nonce,data]);
  const proof=response.headers.get('x-orbit-receipt')||'';
  if(!/^[a-f0-9]{64}$/.test(proof) || !timingSafeEqual(Buffer.from(expected),Buffer.from(proof)))throw serviceError();
  if(!response.ok)throw new HttpException('CONTROL recusou a operação. Consulte o histórico do supervisor.',
    [403,404,409,412,423,428].includes(response.status)?response.status:503);
  return data;
}

async function observe(link:ReturnType<typeof connection>,actor:string):Promise<Snapshot>{
  const state=await request(link,actor,'/v1/status');
  if(state?.schemaVersion!==1 || state.mode!==link.mode || state.operationalAuthority!==(link.mode==='prod') ||
    !Array.isArray(state.environments) || !Array.isArray(state.events) || !Array.isArray(state.matrix))throw serviceError();
  if(link.mode==='prod' && (state.supervisor?.branch!=='control' ||
     !/^[a-f0-9]{64}$/.test(state.supervisor?.artifact)))throw serviceError();
  return state;
}
export async function controlStatus(){
  if(!controlSelected())return null;
  try{
    const link=connection();
    const status=await observe(link,'inventory');
    return {available:true as const,mode:link.mode,url:link.endpoint+'/',status};
  }catch{return {available:false as const};}
}
export async function controlAction(actor:string,id:string,action:Action){
  try{
    const link=connection();
    const status=await observe(link,actor);
    const host=status.environments.find(row=>row.target===id);
    if(!host?.actions.includes(action))throw new HttpException('Operação fora do escopo do CONTROL.',403);
    const input={id:randomUUID(),target:id,action,baseline:host.knownGood.baseline,dryRun:false,confirm:true};
    let result;
    try{result=await request(link,actor,'/v1/operations',input);}
    catch(error){
      if(error instanceof HttpException)throw error;
      // Lost acknowledgements are resolved through the existing receipt.
      result=await request(link,actor,'/v1/operations/'+input.id);
    }
    if(!result.ok || result.status!=='done' || result.id!==input.id || result.target!==id ||
      result.action!==action || result.generation!==input.baseline)throw serviceError();
    return {ok:true,operationId:input.id,authority:'control',status:result.status,
      message:'CONTROL confirmou a operação. Recibo '+input.id};
  }catch(error){
    if(error instanceof HttpException)throw error;
    throw serviceError();
  }
}

export function controlSummary(view:Awaited<ReturnType<typeof controlStatus>>){
  if(!view)return {state:'legacy',stages:['control-dev','control-homolog','control'],active:false};
  if(!view.available)return {state:'offline',stages:['control-dev','control-homolog','control'],active:false};
  const refs=view.status.matrix.filter(item=>item.repository==='orbit-control' &&
    ['control-dev','control-homolog','control'].includes(item.branch));
  return {state:view.mode,active:true,url:view.url,stages:refs.map(item=>item.branch),
    refs:refs.map(({branch,status,commit})=>({branch,status,commit})),
    recent:view.status.events.slice(0,6).map(({id,target,type,action,at})=>({id,target,type,action,at}))};
}
