import type {SynchronousCpuMeter} from '../ports/synchronous-cpu-meter';

/** CPU consumed by the current thread during a synchronous section, in microseconds.
 * Unsupported runtimes and invalid measurements remain unknown. */
export const startThreadCpuMeter:SynchronousCpuMeter=()=>{
  if(typeof process.threadCpuUsage!=='function')return ()=>null;
  try{
    const start=process.threadCpuUsage();
    return ()=>{
      try{
        const usage=process.threadCpuUsage(start),total=usage.user+usage.system;
        return Number.isSafeInteger(total)&&total>=0&&total<=1_000_000_000?total:null;
      }catch{return null;}
    };
  }catch{return ()=>null;}
};
