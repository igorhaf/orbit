import {randomUUID} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {startThreadCpuMeter} from '../adapters/thread-cpu-meter';

export const INTEGRATION_OBSERVER=Symbol('ORBIT_INTEGRATION_OBSERVER');
export type IntegrationMethod='GET'|'POST'|'PUT'|'DELETE'|'PATCH'|'BROWSER';
export type BrowserOperationResult='published'|'intervention'|'failed'|'inconclusive';
export type IntegrationObservation={
  id:string; component:string; method:IntegrationMethod; attempt:number;
  observedAt:string; durationMs:number; statusCode:number|null;
  requestBytes:number|null; responseBytes:number|null; failed:boolean;
  operationResult?:BrowserOperationResult;
  responseDecodeCpuMicros?:number|null;
};
export type IntegrationObserver=(observation:IntegrationObservation)=>void;

/** Optional transport receipt. Sizes refer to application bodies, excluding headers
 * and query strings. Unknown or intentionally withheld measurements remain null. */
export function beginIntegrationObservation(
  observer:IntegrationObserver|undefined,component:string,method:IntegrationMethod,
  requestBytes:number|null,attempt=1,
): (statusCode:number|null,responseBytes:number|null,failed:boolean,operationResult?:BrowserOperationResult,responseDecodeCpuMicros?:number|null)=>void {
  if(!observer)return ()=>{};
  const id=randomUUID(),started=performance.now();
  let finished=false;
  return (statusCode,responseBytes,failed,operationResult,responseDecodeCpuMicros)=>{
    if(finished)return;
    finished=true;
    try{
      observer({id,component,method,attempt,observedAt:new Date().toISOString(),
        durationMs:Math.round(performance.now()-started),statusCode,requestBytes,responseBytes,failed,...(operationResult?{operationResult}:{}),...(responseDecodeCpuMicros!==undefined?{responseDecodeCpuMicros}:{})});
    }catch{/* Monitoring failure must not change the integration outcome. */}
  };
}

function applicationBodyBytes(body:RequestInit['body']):number|null{
  if(body===undefined||body===null)return 0;
  if(typeof body==='string')return Buffer.byteLength(body);
  if(body instanceof URLSearchParams)return Buffer.byteLength(body.toString());
  if(body instanceof ArrayBuffer||ArrayBuffer.isView(body))return body.byteLength;
  if(body instanceof Blob)return body.size;
  return null;
}

/** Observe the response actually consumed by the client. Error handling remains
 * with the caller, including provider-specific retry and authorization policies. */
export async function observedJsonRequest<T>(
  observer:IntegrationObserver|undefined,component:string,url:string,init:RequestInit,
  consume:(response:Response,json:()=>Promise<unknown>)=>Promise<T>,
  options:{attempt?:number;sensitive?:boolean;fetcher?:typeof fetch}={},
):Promise<T>{
  const method=(init.method||'GET').toUpperCase();
  const supported=['GET','POST','PUT','DELETE','PATCH'].includes(method);
  const finish=beginIntegrationObservation(supported?observer:undefined,component,method as IntegrationMethod,
    observer&&!options.sensitive?applicationBodyBytes(init.body):null,options.attempt);
  let status:number|null=null,responseBytes:number|null=null,responseDecodeCpuMicros:number|null=null,failed=true;
  try{
    const response=await (options.fetcher??fetch)(url,init);status=response.status||null;
    const read=async()=>{
      if(!observer||options.sensitive)return response.json() as Promise<unknown>;
      const raw=await response.arrayBuffer();responseBytes=raw.byteLength;
      const stopCpu=startThreadCpuMeter();
      try{return JSON.parse(new TextDecoder().decode(raw)) as unknown;}finally{responseDecodeCpuMicros=stopCpu();}
    };
    const result=await consume(response,read);failed=!response.ok;return result;
  }finally{finish(status,responseBytes,failed,undefined,responseDecodeCpuMicros);}
}
