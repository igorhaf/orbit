import {randomUUID} from 'node:crypto';
import {performance} from 'node:perf_hooks';

export const INTEGRATION_OBSERVER=Symbol('ORBIT_INTEGRATION_OBSERVER');
export type IntegrationMethod='GET'|'POST'|'PUT'|'DELETE'|'PATCH';
export type IntegrationObservation={
  id:string; component:string; method:IntegrationMethod; attempt:number;
  observedAt:string; durationMs:number; statusCode:number|null;
  requestBytes:number|null; responseBytes:number|null; failed:boolean;
};
export type IntegrationObserver=(observation:IntegrationObservation)=>void;

/** Optional transport receipt. Sizes refer to application bodies, excluding headers
 * and query strings. Unknown or intentionally withheld measurements remain null. */
export function beginIntegrationObservation(
  observer:IntegrationObserver|undefined,component:string,method:IntegrationMethod,
  requestBytes:number|null,attempt=1,
): (statusCode:number|null,responseBytes:number|null,failed:boolean)=>void {
  if(!observer)return ()=>{};
  const id=randomUUID(),started=performance.now();
  let finished=false;
  return (statusCode,responseBytes,failed)=>{
    if(finished)return;
    finished=true;
    try{
      observer({id,component,method,attempt,observedAt:new Date().toISOString(),
        durationMs:Math.round(performance.now()-started),statusCode,requestBytes,responseBytes,failed});
    }catch{/* Monitoring failure must not change the integration outcome. */}
  };
}
