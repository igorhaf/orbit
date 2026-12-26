import {ensure,count} from './mpr-policy.mjs';
import {digest} from './ucs-contract.mjs';

const total=(values,key)=>values.reduce((result,row)=>result+key(row),0);
const ratio=(n,d)=>d?n/d:null;
const mean=values=>ratio(total(values,n=>n),values.length);
const numeric=value=>Number.isFinite(value)&&value>=0;
const truth=value=>value===true;
const known=value=>typeof value==='boolean';

// Only disjoint measurements are added. Summaries always carry coverage so
// partial totals cannot accidentally appear as complete observations.
export function measure(values){
  const measured=values.filter(numeric);
  const sum=total(measured,n=>n);
  ensure(Number.isFinite(sum),'invalid-total');
  return {measured:measured.length,missing:values.length-measured.length,
    subtotal:measured.length?sum:null,total:measured.length===values.length&&values.length?sum:null,mean:mean(measured)};
}
function splitUnits(rows,field,measureField){
  const groups=new Map();
  for(const row of rows){
    if(!row)continue;
    const key=row[field];
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row[measureField]);
  }
  const known=total([...groups.values()],values=>values.length);
  return {missing:rows.length-known,groups:[...groups].sort(([a],[b])=>a.localeCompare(b,'en'))
    .map(([unit,values])=>({[field]:unit,...measure(values)}))};
}

function wilson(positive,n){
  if(!n)return null;
  const z=1.95996398454,k=z*z/n,p=positive/n;
  const center=(p+k/2)/(1+k);
  const half=z*Math.sqrt(p*(1-p)/n+k/(4*n))/(1+k);
  return [Math.max(0,center-half),Math.min(1,center+half)];
}
function rate(flags){
  const cases=flags.filter(known);
  const success=cases.filter(truth).length;
  return {samples:cases.length,missing:flags.length-cases.length,successes:success,
    fraction:ratio(success,cases.length),interval95:wilson(success,cases.length),
    smoothed:cases.length?(success+1)/(cases.length+2):null};
}

export function assess(run,review){
  const last=run.attempts.at(-1);
  const tests=review?.tests?.value??null;
  const engineering=review?.engineering?.value??null;
  const approval=review?.independent?.value??null;
  const business=review?.business?.value??null;
  const regression=review?.regression?.value??null;
  const accepted=review?.acceptance?.value??null;
  const satisfaction=review?.satisfaction?.value??null;
  const intervened=review?.intervention?.value??null;
  const rework=review?.rework?.value??null;
  const completed=run.status==='validated';
  const outcome=last?.outcome;
  const failed=outcome?.verified&&outcome.accepted===false;
  const technical=[engineering,tests,approval];
  const comparable=technical.every(known)&&known(regression);
  const verified=comparable?completed&&technical.every(truth)&&!regression:
    failed||technical.includes(false)||regression===true?false:null;
  const quality=comparable&&outcome?.verified&&technical.every(truth)&&!regression?'independent':
    comparable?'reviewed':outcome?.verified?'automatic':'partial';
  return {completed,engineering,tests,approval,business,regression,rework,intervened,accepted,satisfaction,verified,quality,
    verifiedRecovery:run.attempts.length>1?completed&&last.outcome.accepted:null};
}

export function summarize(items){
  const attempts=items.flatMap(item=>item.run.attempts);
  const providers=attempts.map(item=>item.economic);
  const results=items.map(({run,reviews})=>assess(run,reviews));
  const rates=Object.fromEntries(['completed','engineering','tests','approval','business','regression','accepted',
    'intervened','verified','verifiedRecovery'].map(key=>[key,rate(results.map(row=>row[key]))]));
  const totals=Object.fromEntries(['input','output','cache','uncached','total'].map(key=>[key,measure(attempts.map(item=>item.usage[key]))]));
  const times=Object.fromEntries(['prepare','authorize','inference','validation','total'].map(key=>
    [key,measure(attempts.map(item=>item.timing[key]))]));
  const cents=Object.fromEntries(['actual','calculated','estimated','observedOrCalculated'].map(kind=>
    [kind,splitUnits(providers.map(row=>row[kind]),'currency','amount')]));
  const failures=new Map();
  for(const {outcome} of attempts)if(outcome.failure)failures.set(outcome.failure,(failures.get(outcome.failure)??0)+1);
  return {executions:items.length,attempts:attempts.length,aiRuns:items.filter(row=>row.run.ai).length,
    retries:attempts.filter(item=>item.retry).length,escalations:attempts.filter(item=>item.escalated).length,
    transfers:attempts.filter(item=>item.transferred).length,
    operatingTime:measure(items.map(item=>item.run.totalMs)),phaseMs:times,tokens:totals,
    money:cents,quota:splitUnits(providers.filter(item=>item.billing==='subscription').map(item=>item.quota),'unit','used'),
    failures:Object.fromEntries(failures),indicators:rates,rework:measure(results.map(result=>result.rework)),
    satisfaction:measure(results.map(result=>result.satisfaction))};
}

export function attribute(items,dimension){
  const fields={card:'card',agent:'agent',layer:'layer',project:'project',execution:'execution'};
  ensure(Object.hasOwn(fields,dimension),'invalid-dimension');
  const groups=new Map();
  for(const item of items){
    const key=item.run.work[fields[dimension]];
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
  }
  return [...groups].sort(([a],[b])=>a.localeCompare(b,'en')).map(([key,rows])=>({key,...summarize(rows)}));
}

// A trial is one distinct Card with a single binding. Retries within that
// binding are one observation. Mixed handoffs remain visible for attribution
// but cannot lend a verified success to an earlier, unsuccessful provider.
export function cohortReport(items,{population,asOf,minimum,windowMs,release=null}){
  const issues={};
  const miss=name=>{issues[name]=(issues[name]??0)+1;};
  const trials=new Map();
  for(const item of items){
    const {run,reviews}=item;
    const {attempts}=run;
    if(!attempts.length){miss('local');continue;}
    const first=attempts[0];
    if(release&&first.learningVersion!==release){miss("other-release");continue;}
    if(first.family!==population.family){miss('different-work');continue;}
    if(run.ended>asOf||run.ended<=asOf-windowMs){miss('outside-window');continue;}
    if(attempts.some(item=>item.cohort!==first.cohort)){miss('mixed-routes');continue;}
    if(first.cohort!==population.cohort){miss('different-binding');continue;}
    if(first.model.version==null||run.work.workingSet==null){miss('unresolved-version-or-size');continue;}
    const observed=reviews.configuration?.value;
    if(!observed||observed.effort!==first.model.requestedEffort||observed.version!==first.model.version){
      miss('unconfirmed-configuration');continue;
    }
    if(attempts.some(row=>!row.agentReceipt)){miss('no-agent-receipt');continue;}
    if(!attempts.at(-1).outcome.verified){miss('unverified-terminal');continue;}
    const quality=assess(run,reviews);
    const evidence=[reviews.engineering,reviews.tests,reviews.independent,reviews.regression];
    if(quality.verified==null||evidence.some(review=>!review)){miss('missing-proof');continue;}
    if(run.work.attribution?.uncertain){miss('ambiguous');continue;}
    const key=digest([run.work.board,run.work.card]);
    const previous=trials.get(key);
    if(previous)miss('repeated-card');
    if(!previous||run.ended>previous.run.ended||run.ended===previous.run.ended&&run.tail>previous.run.tail)
      trials.set(key,{...item,quality});
  }
  const eligible=[...trials.values()].sort((a,b)=>a.run.tail.localeCompare(b.run.tail,'en'));
  const facts=eligible.map(({quality})=>quality.verified);
  const quality=rate(facts);
  const sufficient=quality.samples>=minimum;
  const duration=eligible.map(({run})=>run.totalMs);
  const retries=eligible.filter(({run})=>run.attempts.length>1).length;
  const summary=summarize(eligible);
  return {family:population.family,cohort:population.cohort,minimum,quality,issues,sufficient,asOf,windowMs,
    retries,summary,duration:measure(duration),fingerprint:digest(eligible.map(({revision})=>revision)),
    reliability:sufficient?'sufficient-for-bounded-update':'insufficient-sample'};
}
