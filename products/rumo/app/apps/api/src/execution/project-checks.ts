import {assertIsolatedChecks} from './isolated-execution-policy';
import {redact} from './security';
import {runManagedProcess} from './managed-process';

import {ProjectCheckFailure,validateProjectChecks} from '../domain/project-check-policy';
export {ProjectCheckFailure,validateProjectChecks} from '../domain/project-check-policy';

export async function runProjectChecks(root:string,checks:string[][],timeout=90000,signal?:AbortSignal){
  assertIsolatedChecks(checks);
  for(const [index,[executable,...args]] of validateProjectChecks(checks).entries()){
    try{
      const result=await runManagedProcess(executable,args,{cwd:root,timeoutMs:timeout,maxOutputBytes:256*1024,signal});
      if(result.code!==0)throw new Error(result.stderr||result.stdout||`terminou com código ${result.code}`);
    }catch(error){
      throw new ProjectCheckFailure(index,`Verificação obrigatória falhou: ${executable} ${args.join(' ')}. ${redact((error instanceof Error?error.message:String(error)).slice(-2000))}`);
    }
  }
}
