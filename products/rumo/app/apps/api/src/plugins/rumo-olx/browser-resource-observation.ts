import {readFile} from 'node:fs/promises';
import type {Browser,BrowserContext,Request,CDPSession} from 'playwright';
import {BrowserResourceMeter} from '../../browser-resource-meter';

/** Chromium reports cumulative CPU for this dedicated browser. Linux RSS is a
 * sampled sum, including shared pages. Neither is remote OLX resource usage. */
async function residentKiB(pid:number):Promise<number|null>{
  try{
    const status=await readFile(`/proc/${pid}/status`,'utf8');
    const value=status.match(/^VmRSS:\s+(\d+)\s+kB$/m)?.[1];
    return value===undefined?null:Number(value);
  }catch{return null;}
}

export function observeOlxBrowser(browser:Browser,context:BrowserContext,options:{measureBodySizes?:boolean;sampleIntervalMs?:number}={}){
  const meter=new BrowserResourceMeter();
  const started=()=>meter.requestStarted();
  const failed=()=>meter.requestFailed();
  const finished=(request:Request)=>meter.requestFinished(options.measureBodySizes===false?undefined:()=>request.sizes());
  let session:CDPSession|undefined,sampling=false,stopped=false;
  const sample=async()=>{
    if(stopped||sampling)return;
    sampling=true;
    try{
      session??=await browser.newBrowserCDPSession();
      if(stopped)return;
      const {processInfo}=await session.send('SystemInfo.getProcessInfo');
      if(stopped||!processInfo.length||processInfo.length>64||processInfo.some(p=>!Number.isSafeInteger(p.id)||p.id<=0))return;
      const observed=await Promise.all(processInfo.map(async p=>({id:p.id,cpuMicros:Math.round(p.cpuTime*1_000_000),rssKiB:await residentKiB(p.id)})));
      meter.observeProcesses(observed);
    }catch{/* CDP or /proc may be unavailable. Leave measurements unknown. */}
    finally{sampling=false;}
  };
  context.on('request',started);
  context.on('requestfailed',failed);
  context.on('requestfinished',finished);
  const timer=setInterval(()=>void sample(),options.sampleIntervalMs??2000);timer.unref();
  void sample();
  return {stop:()=>{
    stopped=true;clearInterval(timer);
    context.off('request',started);context.off('requestfailed',failed);context.off('requestfinished',finished);
    // Browser shutdown releases the dedicated CDP session and pending reads.
    return meter.finish();
  }};
}
