/** Decisions over explicit snapshots and a supplied clock, shared by login and request limiters. */
const WINDOW_MS=15*60*1000;
const BLOCK_MS=15*60*1000;

export type RequestRateScope={kind:'identity'|'origin';value:string;limit:number};
export type RequestRateDecision={allowed:boolean;retryAfterSeconds:number};
export type RequestRateState={request_count:number;window_started_at:Date|string};

export type LoginBucketState={failure_count:number;window_started_at:Date|string;blocked_until:Date|string|null};

export function requestRateDecision(states:Array<{state:RequestRateState|null;limit:number}>,now:number,windowMs:number):RequestRateDecision{
  const denied=states.filter(({state,limit})=>state&&now-new Date(state.window_started_at).getTime()<windowMs&&state.request_count>=limit);
  if(!denied.length)return {allowed:true,retryAfterSeconds:0};
  const resetAt=Math.max(...denied.map(({state})=>new Date(state!.window_started_at).getTime()+windowMs));
  return {allowed:false,retryAfterSeconds:Math.max(1,Math.ceil((resetAt-now)/1000))};
}

export function nextLoginBucketState(current:LoginBucketState|null,now:number,limit:number){
  const started=current?new Date(current.window_started_at).getTime():NaN;
  const blocked=current?.blocked_until?new Date(current.blocked_until).getTime():NaN;
  const reset=!current||now-started>=WINDOW_MS||(Number.isFinite(blocked)&&blocked<=now);
  const failure_count=reset?1:current.failure_count+1;
  return {
    failure_count,
    window_started_at:new Date(reset?now:started),
    blocked_until:failure_count>=limit?new Date(now+BLOCK_MS):null,
  };
}

export function assertRequestRatePolicy(operation:string,scopes:RequestRateScope[],windowMs:number){
  if(!/^[a-z][a-z0-9_.-]{1,79}$/.test(operation)||!scopes.length||!Number.isSafeInteger(windowMs)||windowMs<1000||windowMs>86_400_000||scopes.some(scope=>!scope.value.trim()||!Number.isSafeInteger(scope.limit)||scope.limit<1||scope.limit>100_000))throw new Error('Política de limite de requisições inválida.');
}
