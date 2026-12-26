import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {digest} from './ucs-contract.mjs';
import {modelId,ProviderFault} from './acm-adapters.mjs';
import {priceUsage} from './dmr-economics.mjs';

// Same canonical source loader as the UCS host. The legacy router retains its
// manual/tier/window constraints, APE compares the surviving full bindings.
const host=createRequire(new URL('../../forge/app/package.json',import.meta.url));
const {require:load}=host('tsx/cjs/api');
const core=file=>load(fileURLToPath(new URL('../../packages/orbit-core/src/execution/'+file,import.meta.url)),import.meta.url);
const {resolveExecutionModel,modelRoutingPolicy}=core('model-router.ts');
const {planTokenBudget}=core('token-budget.ts');

export const version='mpr-ape-tbm/1';
export const validId=value=>typeof value==='string'&&/^[A-Za-z0-9][a-zA-Z0-9_.:-]{0,95}$/.test(value);
export const count=value=>Number.isSafeInteger(value)&&value>=0;
export function ensure(condition,code='invalid-policy'){if(!condition)throw Error(code);}
const unit=value=>Number.isFinite(value)&&value>=0&&value<=1;
const list=value=>Array.isArray(value)&&value.length<=100&&value.every(validId);
const modes=['auto','codex','claude','preferred','manual','off'];
const grouping=['global','project','board','task'];
const moneyScale=1_000_000;
const preferenceKeys=['selector','mode','preferred','manual','fallback'];
const caps=['input','output','tokens','money','attempts','retries','elapsedMs','context','retryTokens','validationMs','validationTokens'];
const restrict=['allow','transfer','paid','allowNative','minimumTier','minimumQuality','currency','minimumValidation'];
// Only signed/authorized host settings reach this function. More specific
// settings may change preference, never widen an ancestor's authority.
export function effectivePolicy(scope,job,layers){
  const keys={global:'global',project:scope.projectId,board:job.boardId,task:job.taskId};
  const sources={},policy={},locks=[];
  ensure(Array.isArray(layers)&&layers[0]?.level==='global'&&layers.length<=4);
  let previous=-1;
  for(const row of layers){
    const order=grouping.indexOf(row.level);
    ensure(order>previous&&validId(row.id)&&row.id===keys[row.level]&&validId(row.version)&&
      Object.keys(row).every(k=>['level','id','version',...preferenceKeys,...caps,...restrict].includes(k)));
    previous=order;
    if(['off','manual','codex','claude'].includes(row.mode)){
      if(row.mode==='manual')ensure(validId(row.manual));
      locks.push({level:row.level,mode:row.mode,manual:row.manual??null});
    }
    for(const key of preferenceKeys)if(row[key]!==undefined){
      if(key==='selector')ensure(count(row[key])&&row[key]>=1&&row[key]<=100);
      if(key==='mode')ensure(modes.includes(row[key]));
      if(key==='fallback')ensure(typeof row[key]==='boolean');
      if(['preferred','manual'].includes(key))ensure(validId(row[key]));
      sources[key]=row.level;
      policy[key]=key==='fallback'?(policy[key]??true)&&row[key]:row[key];
    }
    for(const key of caps)if(row[key]!==undefined){
      ensure(count(row[key]));
      policy[key]=key.startsWith('validation')?Math.max(policy[key]??0,row[key]):Math.min(policy[key]??Infinity,row[key]);
    }
    for(const key of ['minimumTier','minimumQuality','minimumValidation'])if(row[key]!==undefined){
      ensure(count(row[key]));
      policy[key]=Math.max(policy[key]??0,row[key]);
    }
    for(const key of ['allow','transfer','paid','allowNative'])if(row[key]!==undefined){
      ensure(list(row[key]));
      policy[key]=policy[key]?.filter(id=>row[key].includes(id))??[...row[key]];
    }
    if(row.currency!==undefined){
      ensure(/^[A-Z]{3}$/.test(row.currency)&&(!policy.currency||policy.currency===row.currency));
      policy.currency=row.currency;
    }
  }
  ensure(caps.every(key=>count(policy[key]))&&policy.currency&&policy.attempts<=13&&policy.retries<=12&&
    policy.elapsedMs<=600000&&policy.validationTokens<=policy.tokens&&policy.validationMs<=policy.elapsedMs&&
    policy.minimumQuality<=100&&policy.minimumTier>=1&&policy.minimumTier<=10&&[1,2,3].includes(policy.minimumValidation)&&
    ['allow','transfer','paid','allowNative'].every(key=>list(policy[key]))&&
    modes.includes(policy.mode)&&count(policy.selector)&&policy.selector>=1&&policy.selector<=100&&
    typeof policy.fallback==='boolean'&&(policy.mode!=='manual'||validId(policy.manual))&&
    (policy.mode!=='preferred'||validId(policy.preferred)));
  return {...policy,sources,locks,version,hash:digest({layers,scope,version})};
}

export function authorizedSlot(policy,slot,previous){
  if(policy.locks.some(rule=>rule.mode==='off'))return 'no-ai';
  if(policy.locks.some(rule=>rule.mode==='manual'&&rule.manual!==slot.key))return 'manual-only';
  if(policy.locks.some(rule=>['codex','claude'].includes(rule.mode)&&rule.mode!==slot.provider))return 'provider-only';
  if(!policy.allow.includes(slot.key))return 'not-allowed';
  if(policy.mode==='preferred'&&slot.key!==policy.preferred&&!policy.fallback)return 'fallback-disabled';
  if(slot.billing==='usage'&&!policy.paid.includes(slot.key))return 'paid-denied';
  if(slot.billing==='subscription'&&!policy.allowNative.includes(slot.key))return 'native-limit-unconfirmed';
  if(previous){
    if(!policy.fallback&&slot.key!==previous.key)return 'fallback-disabled';
    if(slot.connection!==previous.connection&&!policy.transfer.includes(previous.connection+':'+slot.connection))
      return 'transfer-denied';
  }
  return null;
}

export function validateSlot(slot){
  ensure([slot.key,slot.connection,slot.provider,slot.transport,slot.effort,slot.quotaKey,slot.quotaVersion].every(validId)&&
    !slot.connection.includes(':')&&(slot.snapshot==null||modelId(slot.snapshot))&&
    count(slot.depth??0)&&(slot.depth??0)<=12&&slot.safetyTokens>=1&&modelId(slot.model)&&['usage','subscription'].includes(slot.billing)&&
    count(slot.connectionVersion)&&slot.connectionVersion>0&&count(slot.tier)&&slot.tier>=1&&slot.tier<=10&&
    count(slot.timeoutMs)&&slot.timeoutMs>=10&&slot.timeoutMs<=600000&&count(slot.quota)&&
    count(slot.expires)&&count(slot.safetyTokens)&&count(slot.validation)&&slot.validation>=1&&slot.validation<=3&&
    count(slot.maxOutputTokens)&&slot.maxOutputTokens>0&&slot.maxOutputTokens<=16384&&
    unit(slot.fit)&&unit(slot.economy)&&count(slot.risk)&&slot.risk<=100&&validId(slot.evidence)&&
    (slot.nativeCeiling==null||count(slot.nativeCeiling)&&slot.nativeCeiling>0));
}

export function requestFor(job,policy,slot,packet){
  const inputTokens=Buffer.byteLength(packet.text,'utf8')+slot.safetyTokens;
  const output=slot.billing==='subscription'?slot.nativeCeiling:job.output;
  return {purpose:job.purpose,dataClass:job.dataClass,model:slot.model,requires:job.requires,
    effort:slot.effort==='native'?null:slot.effort,inputTokens,maxOutputTokens:output,
    paid:policy.paid.includes(slot.key),allowNativeOutputLimit:policy.allowNative.includes(slot.key),
    requireWindow:true,requirePrice:slot.billing==='usage',
    usage:[{name:'input',unit:'token',quantity:inputTokens},{name:'output',unit:'token',quantity:output}]};
}

export function admission({scope,slot,job,policy,entry,request,now}){
  if(entry.reason!=='eligible')return entry.reason;
  if(entry.lifecycle!=='listed')return 'deprecated';
  if(!entry.profile.expiresAt||Date.parse(entry.profile.expiresAt)<=now||
     !entry.review||!count(entry.validUntil)||entry.validUntil<=now||slot.expires<=now)return 'evidence-expired';
  if(entry.profile.dataPolicy?.includes(job.dataClass)!==true)return 'data-denied';
  if(entry.connectionVersion!==slot.connectionVersion||entry.provider!==slot.provider||
    entry.billing!==slot.billing||entry.transport!==slot.transport)return 'binding-changed';
  if(entry.window==null)return 'window-unknown';
  if(slot.tier<job.tier||slot.tier<policy.minimumTier)return 'below-tier';
  if(slot.validation<Math.max(job.validation,policy.minimumValidation))return 'validation-minimum';
  if(request.maxOutputTokens<job.output||request.maxOutputTokens>slot.maxOutputTokens)return 'output-limit';
  if(!count(request.inputTokens)||request.inputTokens>policy.context||
     request.inputTokens+request.maxOutputTokens>entry.window)return 'context-limit';
  try{
    planTokenBudget({max_input:policy.input,max_output:policy.output,max_total:policy.tokens},
      request.inputTokens,request.maxOutputTokens);
    const profile={id:slot.model,tier:slot.tier,context_window:entry.window};
    const route=resolveExecutionModel({requested:slot.model,policy:modelRoutingPolicy({profiles:[profile],
      minimum_tier:{'implement-feature':Math.max(job.tier,policy.minimumTier)}},'implement-feature'),
      catalog:[{id:slot.model,isDefault:false}],estimatedInput:request.inputTokens,estimatedOutput:request.maxOutputTokens});
    if(route.selected!==slot.model)return 'profile-denied';
  }catch{return 'token-limit';}
  return null;
}

// Quota and currency are never normalized against each other. Use worst-case
// usage prices for reservation, rather than discounting a speculative cache hit.
export function reserveFor(entry,request,policy){
  if(entry.billing==='subscription')return {micros:null,quota:1};
  const table=entry.table;
  if(!table||entry.estimate.amount===null)return {denied:'unknown-cost'};
  if(table.currency!==policy.currency)return {denied:'currency-mismatch'};
  if(!request.paid)return {denied:'paid-denied'};
  const rates=table.lines;
  if(rates.some(line=>!['input','output','cacheRead'].includes(line.type)||line.unit!=='token'||line.type!==line.name))
    return {denied:'unbounded-tariff'};
  const cache=rates.some(line=>line.name==='cacheRead')?priceUsage(table,[
    {name:'cacheRead',quantity:request.inputTokens,unit:'token'},request.usage[1]],'estimate').amount:null;
  const micros=Math.ceil(Math.max(entry.estimate.amount,cache??entry.estimate.amount)*moneyScale);
  return count(micros)?{micros,quota:1}:{denied:'invalid-price'};
}

function metrics(row,stats){
  const n=stats.attempts;
  const confidence=n/(n+8)*(stats.confidenceScale??1);
  const success=n?stats.successes/n:null;
  const quality=confidence*(success??0)+(1-confidence)*row.fit;
  const risk=row.risk/100;
  const latency=stats.elapsedMs!=null?Math.min(1,stats.elapsedMs/row.timeoutMs):1;
  const expectedRetries=n?stats.retries/n:null;
  return {quality,confidence,success,attempts:n,latency,risk,expectedRetries,
    averageMs:stats.elapsedMs,uncertain:n<8,prior:row.fit};
}

export function rank(routes,policy){
  const weight=(policy.selector-1)/99;
  const groups=new Map();
  for(const row of routes){
    if(row.reason)continue;
    const fact=metrics(row,row.stats);
    row.metrics=fact;
    if(fact.quality*100<policy.minimumQuality){row.reason='quality-floor';continue;}
    const key=row.micros===null?'quota':policy.currency;
    const amount=row.micros===null?row.quota/row.remainingQuota:row.micros;
    // Includes the cost of another attempt when a comparable outcome failed.
    const adjusted=amount*(1+(fact.expectedRetries??0)+(1-fact.quality));
    row.economicLoad=adjusted;
    const range=groups.get(key)??{low:adjusted,high:adjusted};
    range.low=Math.min(range.low,adjusted);
    range.high=Math.max(range.high,adjusted);
    groups.set(key,range);
  }
  for(const row of routes){
    if(row.reason)continue;
    const {low,high}=groups.get(row.micros===null?'quota':policy.currency);
    const relative=high===low?row.economy:1-(row.economicLoad-low)/(high-low);
    const economy=groups.size===1?relative:row.economy;
    const base=weight*row.metrics.quality+(1-weight)*economy;
    const penalty=.04*row.metrics.latency+.06*row.metrics.risk;
    row.score={economy,base,penalty,utility:base-penalty,comparable:groups.size===1,weight};
  }
  const eligible=routes.filter(row=>!row.reason).sort((a,b)=>
    Number(policy.mode==='preferred'&&b.key===policy.preferred)-Number(policy.mode==='preferred'&&a.key===policy.preferred)||
    b.score.utility-a.score.utility||a.inputTokens-b.inputTokens||a.tier-b.tier||a.key.localeCompare(b.key,'en'));
  return eligible[0]??null;
}
