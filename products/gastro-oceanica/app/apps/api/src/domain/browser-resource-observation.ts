/** Aggregate metadata from one isolated browser operation. No URLs, headers,
 * credentials, process identities, or bodies are part of the receipt. */
export const browserResourceCounterNames=[
  'browserRequestsStarted','browserRequestsFinished','browserRequestsFailed','browserRequestsSized',
  'browserRequestBodyBytes','browserResponseBodyBytes','browserCpuSamples','browserObservedCpuMicros',
  'browserRssSamples','browserSampledPeakRssKiB',
] as const;
export type BrowserResourceObservation={
  browserRequestsStarted:number;browserRequestsFinished:number;browserRequestsFailed:number;browserRequestsSized:number;
  browserRequestBodyBytes:number|null;browserResponseBodyBytes:number|null;
  browserCpuSamples:number;browserObservedCpuMicros:number|null;
  browserRssSamples:number;browserSampledPeakRssKiB:number|null;
};
export const browserResourceLimit=999_999_999_999;
const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=browserResourceLimit;

export function isBrowserResourceObservation(value:unknown):value is BrowserResourceObservation{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const r=value as BrowserResourceObservation;
  const keys=Object.keys(r);
  if(keys.length!==browserResourceCounterNames.length||browserResourceCounterNames.some(key=>!Object.hasOwn(r,key)))return false;
  const counts=[r.browserRequestsStarted,r.browserRequestsFinished,r.browserRequestsFailed,r.browserRequestsSized,r.browserCpuSamples,r.browserRssSamples];
  if(!counts.every(count)||r.browserRequestsFinished+r.browserRequestsFailed>r.browserRequestsStarted||r.browserRequestsSized>r.browserRequestsFinished||r.browserRssSamples>r.browserCpuSamples)return false;
  return (r.browserRequestsSized===0?r.browserRequestBodyBytes===null&&r.browserResponseBodyBytes===null:count(r.browserRequestBodyBytes)&&count(r.browserResponseBodyBytes))&&
    (r.browserCpuSamples===0?r.browserObservedCpuMicros===null:count(r.browserObservedCpuMicros))&&
    (r.browserRssSamples===0?r.browserSampledPeakRssKiB===null:count(r.browserSampledPeakRssKiB));
}
