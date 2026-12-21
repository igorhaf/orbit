import {browserResourceLimit,type BrowserResourceObservation} from './domain/browser-resource-observation';

type RequestSizes={requestBodySize:number;responseBodySize:number};
export type BrowserProcessSample={id:number;cpuMicros:number;rssKiB:number|null};
const valid=(value:number)=>Number.isSafeInteger(value)&&value>=0&&value<=browserResourceLimit;

/** One dedicated browser's lower-bound resource observations. The bounded size
 * reads and sampler are optional; timing and outcomes never wait for them. */
export class BrowserResourceMeter {
  private stopped=false;
  private started=0;
  private finished=0;
  private failed=0;
  private sized=0;
  private pending=0;
  private sizeReads=0;
  private requestBytes=0;
  private responseBytes=0;
  private cpuSamples=0;
  private rssSamples=0;
  private peakRss=0;
  private processes=new Map<number,number>();

  requestStarted(){if(!this.stopped)this.started++;}
  requestFailed(){if(!this.stopped&&this.finished+this.failed<this.started)this.failed++;}
  requestFinished(readSizes?:()=>Promise<RequestSizes>){
    if(this.stopped||this.finished+this.failed>=this.started)return;
    this.finished++;
    if(!readSizes||this.pending>=16||this.sizeReads>=1024)return;
    this.pending++;this.sizeReads++;
    void Promise.resolve().then(readSizes).then(sizes=>{
      if(this.stopped||!valid(sizes.requestBodySize)||!valid(sizes.responseBodySize))return;
      const sent=this.requestBytes+sizes.requestBodySize,received=this.responseBytes+sizes.responseBodySize;
      if(!valid(sent)||!valid(received))return;
      this.requestBytes=sent;this.responseBytes=received;this.sized++;
    }).catch(()=>undefined).finally(()=>{this.pending--;});
  }

  observeProcesses(sample:readonly BrowserProcessSample[]){
    if(this.stopped||!sample.length||sample.length>64||sample.some(p=>!Number.isSafeInteger(p.id)||p.id<=0||!valid(p.cpuMicros)))return;
    if(new Set(sample.map(p=>p.id)).size!==sample.length)return;
    this.cpuSamples++;
    for(const p of sample){
      if(!this.processes.has(p.id)&&this.processes.size>=512)continue;
      this.processes.set(p.id,Math.max(this.processes.get(p.id)??0,p.cpuMicros));
    }
    if(sample.every(p=>p.rssKiB!==null&&valid(p.rssKiB))){
      const rss=sample.reduce((sum,p)=>sum+p.rssKiB!,0);
      if(valid(rss)){this.rssSamples++;this.peakRss=Math.max(this.peakRss,rss);}
    }
  }

  finish():BrowserResourceObservation{
    this.stopped=true;
    const cpu=[...this.processes.values()].reduce((sum,value)=>sum+value,0);
    const cpuKnown=this.cpuSamples>0&&valid(cpu);
    return {
      browserRequestsStarted:this.started,browserRequestsFinished:this.finished,browserRequestsFailed:this.failed,browserRequestsSized:this.sized,
      browserRequestBodyBytes:this.sized?this.requestBytes:null,browserResponseBodyBytes:this.sized?this.responseBytes:null,
      browserCpuSamples:cpuKnown?this.cpuSamples:0,browserObservedCpuMicros:cpuKnown?cpu:null,
      browserRssSamples:cpuKnown?this.rssSamples:0,browserSampledPeakRssKiB:cpuKnown&&this.rssSamples?this.peakRss:null,
    };
  }
}
