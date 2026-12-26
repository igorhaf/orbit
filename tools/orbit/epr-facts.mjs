import {digest} from './ucs-contract.mjs';
import {validId,count,ensure} from './mpr-policy.mjs';
import {modelId} from './acm-adapters.mjs';

export const pinned=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);
const amounts=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
const oneOf=(list,key)=>{ensure(list.includes(key),'invalid-classification');return key;};
const code=value=>{ensure(validId(value),'invalid-label');return value;};
const pin=value=>{ensure(pinned(value),'invalid-origin');return value;};

const validCount=value=>{ensure(count(value),'invalid-count');return value;};
const numberOrNull=value=>value==null?null:validCount(value);
const providerKinds=['openai','anthropic','codex','claude'];

const nonNegative=(a,b)=>a==null||b==null||b<a?null:b-a;

// No free text, attachments or nested host data are copied into the registry.
// The references identify immutable host evidence whose ACL remains authoritative.
export function workProfile(job,meta){
  const size=meta.workingSet==null?null:validCount(meta.workingSet);
  const band=size==null?'unknown':Math.ceil(Math.log2(Math.max(1,size)));
  ensure(['taskId','executionId','kind','purpose','instanceKey','dataClass','boardId'].every(field=>validId(job[field]))&&
    count(job.revision)&&job.revision>0&&count(job.tier)&&job.tier>0&&job.tier<=10&&
    [1,2,3].includes(job.validation)&&Array.isArray(job.requires)&&job.requires.every(validId),'invalid-run');
  const tags=meta.technology;
  ensure(Array.isArray(tags)&&tags.length>0&&tags.length<=20&&tags.every(validId)&&new Set(tags).size===tags.length,'invalid-stack');
  return {execution:job.executionId,card:job.taskId,board:job.boardId,revision:job.revision,
    agent:code(meta.agent),agentDefinition:pin(meta.definition),agentInstance:job.instanceKey,
    instanceVersion:pin(meta.instanceVersion),layer:code(meta.layer),task:job.kind,role:code(meta.role),
    purpose:job.purpose,dataClass:job.dataClass,complexity:job.tier,risk:oneOf(['low','medium','high','critical'],meta.risk),
    technology:[...tags].sort(),profile:code(meta.profile),workingSet:size,workBand:band,
    contextVersion:pin(meta.contextVersion),context:pin(job.contextHash),acl:pin(job.acl),
    toolsVersion:pin(meta.toolsVersion),validationVersion:pin(meta.validationVersion),
    validation:job.validation,requires:[...job.requires].sort(),criteria:pin(job.criteriaHash),
    scopeVersion:pin(meta.scopeVersion),policy:pin(meta.policy),origin:pin(meta.origin),
    source:oneOf(['laboratory','operational'],meta.source)};
}

export function candidateProfile(work,row){
  const material={source:work.source,board:work.board,scopeVersion:work.scopeVersion,layer:work.layer,
    task:work.task,purpose:work.purpose,dataClass:work.dataClass,complexity:work.complexity,
    role:work.role,risk:work.risk,technology:work.technology,profile:work.profile,requires:work.requires,
    workBand:work.workBand,validation:Math.max(work.validation,row.validation),policy:work.policy,
    agent:work.agent,agentDefinition:work.agentDefinition,instanceVersion:work.instanceVersion,
    contextVersion:work.contextVersion,toolsVersion:work.toolsVersion,validationVersion:work.validationVersion};
  const model={connection:code(row.connection),connectionVersion:validCount(row.connectionVersion),provider:oneOf(providerKinds,row.provider),
    transport:code(row.transport),billing:oneOf(['usage','subscription'],row.billing),model:row.model,
    tariff:row.rates??null,adapter:row.adapter??null,validation:row.validation,
    version:row.reviewedSnapshot??null,requestedEffort:code(row.effort),review:row.review??null,binding:pin(row.cohort)};
  ensure(modelId(model.model)&&(model.version==null||modelId(model.version))&&
    (model.review===null||count(model.review)),'invalid-candidate');
  return {material,model,family:digest(material),cohort:digest([material,model])};
}

function moneyRecord(value,source){
  if(value?.amount==null)return null;
  ensure(amounts(value.amount)&&/^[A-Z]{3}$/.test(value.currency),'invalid-currency');
  return {source,amount:value.amount,currency:value.currency};
}
function quotaRecord(row){
  if(row==null)return null;
  ensure(['message','request','token','minute','credit','second','unit'].includes(row.unit),'invalid-quota');
  return {unit:row.unit,used:validCount(row.used),limit:numberOrNull(row.limit),receipt:digest(code(row.receipt))};
}
function metering(usage,provider,effort,receipt){
  const input=numberOrNull(usage?.inputTokens),output=numberOrNull(usage?.outputTokens);
  const cache=numberOrNull(usage?.cachedInputTokens);
  const inputIncludesCache=['openai','codex'].includes(provider);
  if(inputIncludesCache&&cache!==null&&input!==null)ensure(cache<=input,'impossible-cache');
  const uncached=inputIncludesCache?nonNegative(cache,input):input;
  const complete=input!=null&&output!=null&&cache!=null&&['openai','codex'].includes(provider);
  const total=complete?validCount(input+output):null;
  return {input,output,cache,uncached,inputIncludesCache,total,
    semantics:inputIncludesCache?'includes-read-cache':'separate-read-cache',
    source:usage&&[input,output,cache].some(n=>n!=null)?'acm-meter':'unknown',
    receipt:receipt??null,effort};
}
export function updatedCharges(attempt,decision,receipt){
  const billing=attempt.model.billing;
  const revised=economics({billing},decision,{calculated:attempt.economic.calculated},receipt);
  ensure(attempt.economic.tariffRef===revised.tariffRef,'price-history-changed');
  return revised;
}
function economics(row,decision,execution,receipt){
  const call=decision?.snapshot;
  const estimated=moneyRecord(call?.estimate??{currency:row.currency,amount:row.estimate},'estimated');
  const calculated=moneyRecord(receipt?.calculated?.amount!=null?receipt.calculated:execution?.calculated,'calculated');
  const actual=moneyRecord(receipt?.actual,'observed');
  if(actual)actual.reference=digest(code(receipt.actual.receipt));
  const quota=quotaRecord(receipt?.quota);
  ensure(!quota||row.billing==='subscription','quota-billing-mismatch');
  return {estimated,calculated,actual,quota,billing:row.billing,tariff:call?.table?.revision??row.rates??null,
    effective:call?.table?.effectiveAt??null,tariffRef:call?.table?digest(call.table):null,
    best:actual??calculated??estimated,observedOrCalculated:actual??calculated};
}

export function observations(work,events,readDecision){
  ensure(events.length>0&&events.length<=512,'no-routing-history');
  const last=events.at(-1);
  ensure(last.kind==='complete'||last.kind==='pause','run-in-progress');
  const attempts=[];
  ensure(events[0].kind==='begin'&&events[0].data.policy===work.policy&&events[0].data.identity===work.origin,'mismatched-host');
  const ids=new Set();
  let active=null;
  for(const event of events){
    const {at,data}=event;
    if(event.kind==='dispatch'){
      ensure(!active&&data.selected&&data.identity===work.origin,'overlapping-dispatch');
      active={row:data.selected,start:at,stage:data.stage,dispatch:event.hash,
        policy:pin(data.policy.hash),lead:data.lead,bound:null,request:null,observed:null};
    }else if(event.kind==='bound'){
      ensure(active&&!active.bound&&active.dispatch===data.dispatch,'foreign-checkpoint');
      active.bound=event;
    }else if(event.kind==='request'){
      ensure(active?.bound&&!active.request&&data.binding===active.bound.hash,'foreign-request');
      active.request=event;
    }else if(event.kind==='observed'){
      ensure(active&&!active.observed&&pinned(data.receipt),'foreign-observation');
      active.observed=event;
    }else if(event.kind==='outcome'){
      ensure(active?.bound&&active.observed&&active.dispatch===data.dispatch&&
        active.policy===work.policy&&data.attempt===attempts.length+1&&data.pin===active.observed.data.receipt,'unbound-outcome');
      const {row,bound,request,observed}=active;
      const candidate=candidateProfile(work,row);
      const link=request?.data.decisionId??null;
      ensure(link===(data.decisionId??null),'decision-mismatch');
      const {decision,execution,receipt}=link?readDecision(row,link):{};
      if(link){
        ensure(!ids.has(link),'duplicate-meter');
        ids.add(link);
        ensure(decision?.id===link&&decision.selected===row.model&&decision.snapshot.connectionVersion===row.connectionVersion&&
          decision.snapshot.connection===row.connection&&decision.snapshot.transport===row.transport&&
          decision.snapshot.provider===row.provider&&decision.snapshot.billing===row.billing&&
          decision.snapshot.snapshot===row.reviewedSnapshot&&(decision.catalogRevision??row.catalog)===request.data.revision&&row.catalog===request.data.revision&&
          (decision.snapshot.table?.revision??null)===row.rates&&decision.snapshot.generation===row.generation&&
          decision.inputTokens===row.inputTokens&&decision.maxOutputTokens===row.maxOutputTokens&&
          decision.purpose===work.purpose&&decision.dataClass===work.dataClass,'unverified-dmr-binding');
        ensure(execution&&digest(data.usage)===digest(execution.usage??null)&&
          (data.calculated==null||digest(data.calculated)===digest(execution.calculated)),'metering-mismatch');
      }
      ensure(data.attempt===attempts.length+1&&pinned(bound.hash)&&code(data.code)&&
        (data.evidence==null||pinned(data.evidence)),'invalid-reviewed-fact');
      const usage=metering(data.usage,row.provider,row.effort,observed.hash);
      const economic=economics(row,decision,execution,receipt);
      const trigger=active.stage;
      const timing={prepare:nonNegative(active.start,bound.at),authorize:nonNegative(bound.at,request?.at),
        inference:nonNegative(request?.at,observed.at),validation:nonNegative(observed.at,at),
        total:nonNegative(active.start,at),clock:'mpr-host-ms'};
      ensure(timing.total!==null&&at>=observed.at&&observed.at>=bound.at&&bound.at>=active.start&&
        (!request||request.at>=bound.at&&observed.at>=request.at),'invalid-timeline');
      attempts.push({...candidate,learningVersion:row.stats?.release??null,attempt:data.attempt,stage:trigger,usage,economic,timing,
        requestedModel:row.model,actualEffort:null,adapter:decision?.snapshot.profile?.origin??null,
        decision:link,profile:pin(row.profileHash),agentReceipt:bound.data.proof.agent?pin(bound.data.proof.agent):null,
        context:pin(row.contextHash),rateDigest:decision?.snapshot.table?digest(decision.snapshot.table):null,
        retry:data.attempt>1,escalated:data.attempt>1&&row.tier>attempts.at(-1).tier,
        tier:row.tier,transferred:!!bound.data.proof.handoff,
        handoff:bound.data.proof.handoff?.hash??null,observed:observed.hash,origin:event.hash,
        reserved:{tokens:row.tokens,micros:row.micros,quota:row.quota},
        outcome:{completed:execution?.status==='completed',accepted:data.code==='accepted'&&!data.exceeded,
          verified:data.verified===true,evidence:data.evidence??null,failure:data.code==='accepted'?null:code(data.code),
          overrun:data.exceeded===true,source:data.verified?'validated':'transport'}});
      active=null;
    }
  }
  ensure(!active,'unresolved-dispatch');
  const first=events[0];
  ensure(last.at>=first.at,'invalid-run-clock');
  return {work,root:first.hash,tail:last.hash,started:first.at,ended:last.at,totalMs:last.at-first.at,
    status:last.kind==='complete'?'validated':'paused',stop:last.kind==='pause'?code(last.data.reason):null,
    origin:last.data.origin??null,attempts,ai:attempts.length>0,terminalEvidence:last.data.evidence??null};
}
