import {randomUUID} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import type {DatabasePort} from '../database-port';

import type {ProjectContextObservationScope as ProjectScope,ContextResolutionObservationScope as ResolutionScope,ContextCatalogObservation as ContextCatalog,ContextOperationObserver} from '../ports/context-operation-observer';

type Observation={component:'pcr';scope:ProjectScope;catalog?:ContextCatalog}|{component:'ce';scope:ResolutionScope};

/** Measure the actual context operation, independently of immutable manifests.
 * The recorder accepts identities and counts only, including on error paths. */
async function record(db:Pick<DatabasePort,'query'>,observation:Observation,status:'recorded'|'failed',start:number){
  const duration=Math.round(performance.now()-start);
  const scope=observation.scope;
  const resolution=observation.component==='ce'?observation.scope:null;
  const catalog=observation.component==='pcr'?observation.catalog:undefined;
  try{
    await db.query(`INSERT INTO context_operation_observations(id,component,project_id,queue,card_id,run_id,card_revision,status,duration_ms,visible_sources,declared_references)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,[randomUUID(),observation.component,scope.projectId,resolution?.queue??null,resolution?.cardId??null,resolution?.runId==='pending'?null:resolution?.runId??null,resolution?.cardRevision??null,status,duration,catalog?.resources.length??null,catalog?(catalog.references?.length??0):null]);
  }catch{console.warn('Context operation observation unavailable.');}
}

export async function observeContextResolution<T>(db:Pick<DatabasePort,'query'>,scope:ResolutionScope,resolve:()=>Promise<T>):Promise<T>{
  const started=performance.now();
  let status:'recorded'|'failed'='failed';
  try{
    const result=await resolve();status='recorded';return result;
  }finally{await record(db,{component:'ce',scope},status,started);}
}

export async function observeContextCatalog<T extends ContextCatalog>(db:Pick<DatabasePort,'query'>,scope:ProjectScope,read:()=>T):Promise<T>{
  const started=performance.now();
  let catalog:T|undefined;
  try{catalog=read();return catalog;}
  finally{await record(db,{component:'pcr',scope,catalog},catalog?'recorded':'failed',started);}
}

export function createContextOperationObserver(db:Pick<DatabasePort,'query'>):ContextOperationObserver{
  return {resolution:(scope,resolve)=>observeContextResolution(db,scope,resolve),catalog:(scope,read)=>observeContextCatalog(db,scope,read)};
}
