import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import type {InteractiveProcessResources} from '../execution/process-resource-contract';

export type ProcessSnapshot={identity:string;userCpuTicks:bigint;systemCpuTicks:bigint;rssKiB:number;readBytes:bigint|null;writeBytes:bigint|null};
export type InteractiveMeasurement={durationMs:number;resources:InteractiveProcessResources};
let clockTicks:number|undefined;
function ticksPerSecond(){
  if(clockTicks!==undefined)return clockTicks;
  try{const ticks=Number(execFileSync('getconf',['CLK_TCK'],{encoding:'utf8',timeout:2000}).trim());clockTicks=Number.isSafeInteger(ticks)&&ticks>0?ticks:0}catch{clockTicks=0}
  return clockTicks;
}

export function readProcessSnapshot(pid:number|undefined):ProcessSnapshot|null {
  if(process.platform!=='linux'||!pid||!Number.isSafeInteger(pid)||pid<=0)return null;
  try{
    const root=`/proc/${pid}`;
    const stat=()=>{const text=readFileSync(`${root}/stat`,'utf8');return text.slice(text.lastIndexOf(')')+2).trim().split(/\s+/)};
    const first=stat(),rss=Number(/^VmRSS:\s+(\d+)\s+kB$/m.exec(readFileSync(`${root}/status`,'utf8'))?.[1]);
    let io='';try{io=readFileSync(`${root}/io`,'utf8')}catch{/* I/O may be unavailable independently. */}
    const last=stat();if(first[19]!==last[19]||!/^\d+$/.test(last[19])||!Number.isSafeInteger(rss)||rss<=0)return null;
    const bytes=(key:string)=>{const value=new RegExp(`^${key}: (\\d+)$`,'m').exec(io)?.[1];return value===undefined?null:BigInt(value)};
    return {identity:last[19],userCpuTicks:BigInt(last[11]),systemCpuTicks:BigInt(last[12]),rssKiB:rss,readBytes:bytes('read_bytes'),writeBytes:bytes('write_bytes')};
  }catch{return null}
}

type ResourceWindow={started:number;baseline:ProcessSnapshot|null;overlap:boolean};
/** A process can host several concurrent turns. Never divide its counters between
 * them or attribute the same delta twice. Unrelated RPCs also invalidate a window. */
export class InteractiveProcessResourceTracker {
  private windows=new Map<string,ResourceWindow>();
  constructor(private readonly snapshot:()=>ProcessSnapshot|null,private readonly ticks= ticksPerSecond()){}
  begin(threadId:string,hasOtherRequests=false){
    const overlap=hasOtherRequests||this.windows.size>0;
    for(const window of this.windows.values())window.overlap=true;
    this.windows.set(threadId,{started:performance.now(),baseline:overlap?null:this.snapshot(),overlap});
  }
  request(method:string,threadId:unknown){
    for(const [id,window] of this.windows)if(threadId!==id||!['turn/start','turn/interrupt'].includes(method))window.overlap=true;
  }
  finish(threadId:string,confirmed:boolean):InteractiveMeasurement|undefined {
    const window=this.windows.get(threadId);if(!window)return undefined;this.windows.delete(threadId);
    const durationMs=Math.min(1_000_000_000,Math.round(performance.now()-window.started));
    const unknown=(measurementStatus:'overlap'|'unavailable'|'interrupted'):InteractiveMeasurement=>({durationMs,resources:{source:'linux-process-interval',measurementStatus}});
    if(window.overlap)return unknown('overlap');if(!confirmed)return unknown('interrupted');
    const start=window.baseline,end=this.snapshot();if(!start||!end||start.identity!==end.identity||!this.ticks||end.userCpuTicks<start.userCpuTicks||end.systemCpuTicks<start.systemCpuTicks)return unknown('unavailable');
    const bounded=(value:number)=>Number.isSafeInteger(value)&&value>=0&&value<=1_000_000_000?value:null;
    const user=bounded(Math.round(Number(end.userCpuTicks-start.userCpuTicks)*1000/this.ticks)),system=bounded(Math.round(Number(end.systemCpuTicks-start.systemCpuTicks)*1000/this.ticks)),rss=bounded(Math.max(start.rssKiB,end.rssKiB));
    if(user===null||system===null||rss===null)return unknown('unavailable');
    const kiB=(before:bigint|null,after:bigint|null)=>before===null||after===null||after<before?null:bounded(Number((after-before)/1024n));
    return {durationMs,resources:{source:'linux-process-interval',measurementStatus:'observed',userCpuMs:user,systemCpuMs:system,rssBoundaryMaxKiB:rss,readKiB:kiB(start.readBytes,end.readBytes),writeKiB:kiB(start.writeBytes,end.writeBytes)}};
  }
}
