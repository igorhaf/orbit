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
