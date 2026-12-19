import {access,mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseProcessResources,type ProcessResourceReceipt} from './process-resource-contract';
import {StringDecoder} from 'node:string_decoder';
import {spawnWorkspaceProcess} from './workspace-process';
import {currentWorkspaceWriteLease,assertWorkspaceWriteCoverage} from './workspace-coordinator';

export type ManagedProcessResult={code:number|null;signal:NodeJS.Signals|null;stdout:string;stderr:string;resources?:ProcessResourceReceipt};
export type ManagedProcessOptions={cwd:string;timeoutMs:number;killGraceMs?:number;maxOutputBytes?:number;signal?:AbortSignal;env?:NodeJS.ProcessEnv;measureResources?:boolean};

/** Runs one argv command with a hard deadline and cleans up its entire process group. */
export async function runManagedProcess(file:string,args:string[],options:ManagedProcessOptions):Promise<ManagedProcessResult>{
  if(options.measureResources&&process.platform==='linux'){
    let directory:string|undefined;
    try{
      await access('/usr/bin/time',constants.X_OK);
      directory=await mkdtemp(join(tmpdir(),'orbit-command-rusage-'));
    }catch{/* The operation can proceed without optional resource evidence. */}
    if(directory){
      const receiptFile=join(directory,'resources');
      try{
        const result=await runManagedProcess('/usr/bin/time',['--quiet','--format=%U %S %M %I %O',`--output=${receiptFile}`,'--',file,...args],{...options,measureResources:false});
        try{
          if((await stat(receiptFile)).size<=128){
            const resources=parseProcessResources(await readFile(receiptFile,'utf8'));
            if(resources&&result.code!==null)result.resources=resources;
          }
        }catch{/* Incomplete measurements remain unavailable. */}
        return result;
      }finally{await rm(directory,{recursive:true,force:true}).catch(()=>undefined);}
    }
  }
  const lease=currentWorkspaceWriteLease();if(lease)await assertWorkspaceWriteCoverage(options.cwd);
  const signalInput=lease?AbortSignal.any([lease.signal,...(options.signal?[options.signal]:[])]):options.signal;
  return new Promise((resolve,reject)=>{
    if(signalInput?.aborted){reject(new Error('O comando foi cancelado antes de iniciar.'));return}
    const child=spawnWorkspaceProcess(file,args,{cwd:options.cwd,env:options.env,stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32',shell:false});
    const outputLimit=options.maxOutputBytes??256*1024;
    const stdoutDecoder=new StringDecoder('utf8');
    const stderrDecoder=new StringDecoder('utf8');
    let stdout='';let stderr='';let settled=false;let stopReason:string|null=null;let killTimer:ReturnType<typeof setTimeout>|undefined;
    const append=(current:string,text:string)=>(current+text).slice(-outputLimit);
    const clear=()=>{clearTimeout(timeoutTimer);signalInput?.removeEventListener('abort',abort);if(killTimer&&!stopReason)clearTimeout(killTimer)};
    const signal=(value:NodeJS.Signals)=>{try{if(process.platform!=='win32'&&child.pid)process.kill(-child.pid,value);else child.kill(value)}catch{/* Process already exited. */}};
    const finish=(error?:Error,result?:ManagedProcessResult)=>{if(settled)return;settled=true;clear();if(error)reject(error);else resolve(result!)};
    const stop=(reason:string)=>{
      if(settled||stopReason)return;
      stopReason=reason;signal('SIGTERM');
      killTimer=setTimeout(()=>{signal('SIGKILL');killTimer=undefined;},options.killGraceMs??1000);
      killTimer.unref();
    };
    const abort=()=>stop('O comando foi cancelado porque a execução deixou de estar ativa.');
    const timeoutTimer=setTimeout(()=>stop(`O comando ${file} excedeu o prazo de ${options.timeoutMs} ms.`),options.timeoutMs);
    timeoutTimer.unref();
    signalInput?.addEventListener('abort',abort,{once:true});
    child.stdout?.on('data',(chunk:Buffer)=>{stdout=append(stdout,stdoutDecoder.write(chunk))});
    child.stderr?.on('data',(chunk:Buffer)=>{stderr=append(stderr,stderrDecoder.write(chunk))});
    child.once('error',(error)=>finish(error));
    child.once('close',(code,terminationSignal)=>{
      stdout=append(stdout,stdoutDecoder.end());
      stderr=append(stderr,stderrDecoder.end());
      if(stopReason)finish(new Error(stopReason));
      else finish(undefined,{code,signal:terminationSignal,stdout,stderr});
    });
  });
}
