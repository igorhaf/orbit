import {HttpException} from '@nestjs/common';
import {callSignedService} from './execution/forge-run-service-client';
import {productObservabilityAudience,productObservabilityPath} from './product-observability-contract';

export type ObservableProduct='rumo'|'gastro-oceanica';

/** Product secrets and origins remain independent; no product database connection enters Forge. */
export function readProductObservability(product:ObservableProduct,payload:Record<string,unknown>){
  const prefix=product==='rumo'?'RUMO':'GASTRO';
  const origin=process.env[`ORBIT_${prefix}_OBSERVABILITY_ORIGIN`]||'';
  const secret=process.env[`ORBIT_${prefix}_OBSERVABILITY_SECRET`]||'';
  return callSignedService(origin,productObservabilityPath,productObservabilityAudience,secret,{...payload,operation:'observability_read'},5_000);
}

export type ObservabilitySourceRead={elapsedMs:number;status:'received'|'unavailable'|'refused';serviceStatus?:number};

/** Capture the actual signed-source round trip without retaining errors or payload data in telemetry. */
export async function observeProductSourceRead<T>(read:()=>Promise<T>):Promise<{response:T|null;observation:ObservabilitySourceRead}>{
  const started=performance.now();
  try{
    const response=await read();
    return {response,observation:{elapsedMs:Math.round(performance.now()-started),status:'received'}};
  }catch(error){
    const serviceStatus=error instanceof HttpException?error.getStatus():undefined;
    const refused=serviceStatus!==undefined&&[400,401,403,404,409,429].includes(serviceStatus);
    return {response:null,observation:{elapsedMs:Math.round(performance.now()-started),status:refused?'refused':'unavailable',...(refused?{serviceStatus}:{})}};
  }
}
