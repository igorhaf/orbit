export function reconciliationExecutionKey(reconciliationId:string|undefined,cardId:string):string {
  if(!reconciliationId)throw new Error('A reconciliação persistida não foi identificada; a execução não foi iniciada.');
  return `codex-console:${reconciliationId}:${cardId}`;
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
