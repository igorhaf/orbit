import {randomUUID} from 'node:crypto';
import type {SpawnOptions} from 'node:child_process';
import {spawnMeasuredWorkspaceProcess,spawnWorkspaceProcess} from './workspace-process';
import type {ProviderProcessContext,ProviderProcessObserver} from '../ports/provider-process-observation';

/** A single receipt per actual CLI process, including a resumed-session retry. */
export function spawnProviderProcess(file:string,args:readonly string[],options:SpawnOptions,context:ProviderProcessContext,observer?:ProviderProcessObserver){
  if(!observer)return {child:spawnWorkspaceProcess(file,args,options),completion:Promise.resolve()};
  const id=randomUUID(),start=performance.now();
  const {child,resources}=spawnMeasuredWorkspaceProcess(file,args,options);
  const completion=new Promise<void>(resolve=>{
    let observed=false;
    const finish=async(status:'completed'|'failed'|'interrupted')=>{
      if(observed)return;
      observed=true;
      const durationMs=Math.min(1_000_000_000,Math.round(performance.now()-start));
      try{await observer({...context,id,status,durationMs,resources:await resources??null})}
      catch{console.warn('Provider process observation unavailable.');}
      finally{resolve()}
    };
    child.once('error',()=>void finish('failed'));
    child.once('close',(code,signal)=>void finish(signal||code===125?'interrupted':code===0?'completed':'failed'));
  });
  return {child,completion};
}
