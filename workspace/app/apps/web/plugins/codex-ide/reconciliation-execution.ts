export function reconciliationExecutionKey(reconciliationId:string|undefined,cardId:string):string {
  if(!reconciliationId)throw new Error('A reconciliação persistida não foi identificada; a execução não foi iniciada.');
  return `codex-console:${reconciliationId}:${cardId}`;
}

export type ReconciledCardRevision = {
  id:string; title:string;
  version?:{from:number|null;to:number|null};
  facetVersion?:{facet:string;from:number|null;to:number|null};
};
export type ReconciliationExecutionTarget = {id:string;title:string;cardRevision:number;developmentFacetRevision:number};

export function reconciliationExecutionTarget(card:ReconciledCardRevision,development:{revision:number;empty?:boolean;legacy_pending?:boolean},enabled:boolean):ReconciliationExecutionTarget {
  const cardRevision=card.version?.to;
  const facetRevision=card.facetVersion?.facet==='development'?card.facetVersion.to:undefined;
  if(typeof cardRevision!=='number'||!Number.isSafeInteger(cardRevision)||cardRevision<1||typeof facetRevision!=='number'||!Number.isSafeInteger(facetRevision)||facetRevision<1)
    throw new Error('Reconcilie novamente para registrar as revisões do cartão e da faceta Desenvolvimento.');
  if(development.revision!==facetRevision)throw new Error('A faceta Desenvolvimento mudou após a reconciliação. Reconcilie novamente.');
  if(development.empty||development.legacy_pending)throw new Error('Preencha a aba Desenvolvimento antes de executar.');
  if(!enabled)throw new Error('Execução não habilitada no cartão.');
  return {id:card.id,title:card.title,cardRevision,developmentFacetRevision:facetRevision};
}

export function reconciliationRunRequest(reconciliationId:string|undefined,target:ReconciliationExecutionTarget){
  return {request_key:reconciliationExecutionKey(reconciliationId,target.id),expected_card_revision:target.cardRevision,expected_development_facet_revision:target.developmentFacetRevision};
}

export type PostRunResult={state?:'pending'|'blocked'|'complete';impact?:string;reason?:string;summary?:string;reconciliationStatus?:string;cards?:Array<{id:string;title:string;state:'changed'|'created'|'reconciled'|'archived'|'kept'|'failed';reason:string;href:string;version?:{from:number|null;to:number|null};excerpt?:{before:string|null;after:string|null}}>};

// Keep a start attempt per run for the lifetime of the console, including failures.
export function createPostRunReconciler(get:(runId:string)=>Promise<PostRunResult>,start:(runId:string)=>Promise<PostRunResult>){
  const starts=new Map<string,Promise<PostRunResult>>();
  return async (runId:string,active:()=>boolean=()=>true):Promise<PostRunResult|undefined>=>{
    let result:PostRunResult;
    try{result=await get(runId);}
    catch(error){
      if((error as {status?:number}).status!==404)throw error;
      if(!active())return;
      let request=starts.get(runId);
      if(!request){request=start(runId);starts.set(runId,request);}
      try{result=await request;}
      catch(failure){if((failure as {status?:number}).status!==409)throw failure;result=await get(runId);}
    }
    return result;
  };
}
