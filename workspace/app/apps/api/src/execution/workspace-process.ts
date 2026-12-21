import {spawn,ChildProcess,SpawnOptions,StdioOptions} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {currentWorkspaceWriteLease} from './workspace-coordinator';
import {parseProcessResources,type ProcessResourceReceipt} from './process-resource-contract';
import type {Readable} from 'node:stream';

/** The caller must await lease.assertActive() immediately before spawning. */
export function spawnWorkspaceProcess(file:string,args:readonly string[],options:SpawnOptions={}):ChildProcess {
  return spawnGuarded(file,args,options,false).child;
}

export function spawnMeasuredWorkspaceProcess(file:string,args:readonly string[],options:SpawnOptions={}){
  return spawnGuarded(file,args,options,process.platform==='linux');
}

function spawnGuarded(file:string,args:readonly string[],options:SpawnOptions,measure:boolean):{child:ChildProcess;resources:Promise<ProcessResourceReceipt|undefined>}{
  const lease=currentWorkspaceWriteLease();
  if(!lease&&!measure)return {child:spawn(file,[...args],options),resources:Promise.resolve(undefined)};
  if(lease?.signal.aborted)throw new Error('Workspace write lease is no longer active.');
  const descriptors=lease?.descriptors()??[];
  if(lease&&!descriptors.length)throw new Error('Workspace write lease has no process guards.');
  if(options.shell)throw new Error('Workspace processes require an argv command without shell.');
  const configured=options.stdio??'pipe';
  if(Array.isArray(configured)&&configured.length>3)throw new Error('Workspace process descriptors above stderr are reserved for write guards.');
  const streams=Array.isArray(configured)?[configured[0]??'pipe',configured[1]??'pipe',configured[2]??'pipe']:[configured,configured,configured];
  const script=[resolve(__dirname,'workspace-supervisor.py'),resolve(__dirname,'../../src/execution/workspace-supervisor.py')].find(existsSync);
  if(!script){
    if(lease)throw new Error('Workspace process supervisor is unavailable.');
    return {child:spawn(file,[...args],options),resources:Promise.resolve(undefined)};
  }
  const measurementFd=3+descriptors.length;
  const child=spawn('python3',['-I','-B',script,'--fd-count',String(descriptors.length),'--parent',String(process.pid),...(measure?['--measurement-fd',String(measurementFd)]:[]),'--',file,...args],{
    ...options,shell:false,env:{...(options.env??process.env),ORBIT_WORKSPACE_SUPERVISOR_PARENT_PID:String(process.pid)},
    stdio:[...streams,...descriptors,...(measure?['pipe']:[])] as StdioOptions,
  });
  lease?.trackProcess(child);
  if(!measure)return {child,resources:Promise.resolve(undefined)};
  const stream=child.stdio[measurementFd] as Readable;
  const resources=new Promise<ProcessResourceReceipt|undefined>(resolve=>{
    let text='',invalid=false;
    stream.on('data',(chunk:Buffer)=>{if(text.length+chunk.length>128)invalid=true;else text+=chunk.toString('ascii')});
    stream.on('error',()=>{invalid=true});
    child.once('error',()=>resolve(undefined));
    child.once('close',(code,signal)=>resolve(!invalid&&code!==null&&signal===null?parseProcessResources(text):undefined));
  });
  return {child,resources};
}
