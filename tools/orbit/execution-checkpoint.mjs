import {readFileSync} from 'node:fs';
import {canonical,digest} from './ucs-contract.mjs';

export const executionCheckpointDDL=readFileSync(new URL('./execution-checkpoint.sql',import.meta.url),'utf8');
const sha=/^[a-f0-9]{64}$/;
const commit=/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const id=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const adapterId=value=>id.test(value??'')&&!['__proto__','constructor','prototype'].includes(value);
const phases={registered:['preparing'],preparing:['context-resolved'],'context-resolved':['routed'],
  routed:['queued'],queued:['running'],running:['waiting','validating'],waiting:['routed','running'],
  validating:['reconciling'],reconciling:['completed']};
const terminal=new Set(['completed','failed','canceled','intervention']);
const kinds=['implementation','functional','compatibility'];

function pin(value){
  if(!sha.test(value??''))throw new Error('Invalid evidence fingerprint');
  return value;
}

function evidenceGate(state,entries,verify){
  if(!Array.isArray(entries)||entries.length!==state.identity.criteria.length*kinds.length)
    throw new Error('Incomplete acceptance evidence');
  const missing=new Set(state.identity.criteria.flatMap(rule=>kinds.map(kind=>rule+'/'+kind)));
  return entries.map(entry=>{
    const {criterion,kind,artifact,composition,evidence,contract,diff,code,test,result}=entry;
    if(!missing.delete(criterion+'/'+kind)||result!=='pass'||
      artifact!==state.candidate.artifact||composition!==state.candidate.composition||
      state.identity.contract!==contract||state.candidate.diff!==diff||state.candidate.code!==code||
      ![test,evidence].every(value=>sha.test(value??''))||verify(entry,state.identity)!==true)
      throw new Error('Unverified or outdated acceptance evidence');
    return {criterion,kind,artifact,composition,evidence,contract,diff,code,test,result};
  });
}

// Host supplies verified references and authorization for each operation. The
// database only persists receipts and serializes changes within one execution.
export function executionCheckpoints({pool,scope,authorize,verifyEvidence}){
  const scoped=JSON.parse(canonical(scope));
  const allowed=(operation,context)=>{
    if(authorize({operation,scope:scoped,context})!==true)throw new Error('Execution access denied');
  };
  const keyFor=executionId=>{
    if(!id.test(executionId??''))throw new Error('Invalid execution ID');
    return digest({scope:scoped,executionId});
  };
  const select='SELECT snapshot FROM orbit_ucs.execution_checkpoint WHERE execution=$1 ORDER BY sequence DESC LIMIT 1';
  async function update(executionId,expected,operation,apply,request={}){
    const key=keyFor(executionId);
    const db=await pool.connect();
    try{
      await db.query('BEGIN');
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key]);
      const {rows:[row]}=await db.query(select,[key]);
      const state=row?.snapshot??null;
      allowed(operation,{executionId,state,request});
      if((state?.sequence??0)!==expected)throw new Error('Stale checkpoint sequence');
      const now=Number((await db.query('SELECT EXTRACT(epoch FROM clock_timestamp())*1000 AS now')).rows[0].now);
      const value=apply(state,now);
      if(value===state){await db.query('COMMIT');return state;}
      const snapshot={...value,sequence:expected+1,operation,observedAt:new Date(now).toISOString()};
      await db.query('INSERT INTO orbit_ucs.execution_checkpoint(execution,sequence,snapshot) VALUES($1,$2,$3)',
        [key,snapshot.sequence,canonical(snapshot)]);
      await db.query('COMMIT');
      return snapshot;
    }catch(error){
      await db.query('ROLLBACK');
      throw error;
    }finally{db.release();}
  }
  function owned(state,owner,now){
    if(!state||terminal.has(state.phase)||state.lease?.owner!==owner||state.lease.until<=now)
      throw new Error('Execution lease unavailable');
  }
  return {
    register({executionId,cardId,revision,baseline,worktree,contract,objective,criteria,policy,agent,budget}){
      if(!id.test(cardId??'')||!id.test(agent??'')||!commit.test(baseline??'')||
        !Number.isSafeInteger(revision)||revision<1||!Number.isInteger(budget)||budget<0||budget>12||
        !Array.isArray(criteria)||!criteria.length||criteria.length>32||
        criteria.some(value=>!id.test(value??''))||new Set(criteria).size!==criteria.length)
        throw new Error('Invalid execution identity or budget');
      const identity={executionId,cardId,revision,baseline,worktree:pin(worktree),contract:pin(contract),
        objective:pin(objective),criteria:[...criteria],policy:pin(policy),agent};
      return update(executionId,0,'register',()=>({identity,scope:scoped,phase:'registered',attempt:1,budget,
        lease:null,receipts:{},effects:{},circuits:{},candidate:null}),identity);
    },
    async read(executionId){
      const {rows:[row]}=await pool.query(select,[keyFor(executionId)]);
      if(!row)throw new Error('Unknown execution');
      allowed('read',{executionId,state:row.snapshot});
      return row.snapshot;
    },
    lease(executionId,sequence,owner,ttlMs){
      if(!adapterId(owner)||!Number.isInteger(ttlMs)||ttlMs<1||ttlMs>600000)
        throw new Error('Invalid lease');
      return update(executionId,sequence,'lease',(state,now)=>{
        if(state.circuits[owner]>now)throw new Error('Execution circuit open');
        if(terminal.has(state.phase)||state.lease&&state.lease.until>now&&state.lease.owner!==owner)
          throw new Error('Execution already leased or terminal');
        return {...state,lease:{owner,until:Math.ceil(now+ttlMs)}};
      },{owner,ttlMs});
    },
    transition(executionId,sequence,owner,phase,{receipt,candidate,entries}={}){
      return update(executionId,sequence,'transition',(state,now)=>{
        owned(state,owner,now);
        if(!phases[state.phase]?.includes(phase)&&!['failed','canceled','intervention'].includes(phase))
          throw new Error('Invalid execution transition');
        if(state.handoff&&!terminal.has(phase))throw new Error('Handoff must be verified by the receiver');
        if(Object.values(state.effects).some(effect=>effect.status==='reserved')&&phase!=='intervention')
          throw new Error('External effect needs confirmation');
        let next={...state,phase,receipts:{...state.receipts,[phase]:pin(receipt)}};
        if(phase==='validating'){
          if(!commit.test(candidate?.code??''))throw new Error('Invalid candidate commit');
          next.candidate={artifact:pin(candidate.artifact),composition:pin(candidate.composition),code:candidate.code,diff:pin(candidate.diff)};
        }
        if(phase==='reconciling')next.acceptance=evidenceGate(state,entries,verifyEvidence);
        if(phase==='completed'&&verifyEvidence({kind:'effective-state',receipt,candidate:state.candidate},state.identity)!==true)
          throw new Error('Effective state unverified');
        if(terminal.has(phase))next={...next,lease:null};
        return next;
      },{owner,phase,receipt,candidate});
    },
    reserveEffect(executionId,sequence,owner,effectId,input){
      if(!adapterId(effectId))throw new Error('Invalid effect ID');
      return update(executionId,sequence,'reserve-effect',(state,now)=>{
        owned(state,owner,now);
        if(state.phase!=='running')throw new Error('Execution is not running');
        const previous=state.effects[effectId];
        if(previous){
          if(previous.input!==pin(input)||previous.status==='reserved')throw new Error('External effect needs confirmation');
          return state;
        }
        return {...state,effects:{...state.effects,[effectId]:{input:pin(input),status:'reserved'}}};
      },{owner,effectId,input});
    },
    confirmEffect(executionId,sequence,owner,effectId,receipt){
      return update(executionId,sequence,'confirm-effect',(state,now)=>{
        owned(state,owner,now);
        const effect=Object.hasOwn(state.effects,effectId)?state.effects[effectId]:null;
        if(effect?.status!=='reserved'||verifyEvidence({kind:'effect',effectId,input:effect.input,receipt:pin(receipt)},state.identity)!==true)
          throw new Error('External effect unverified');
        return {...state,effects:{...state.effects,[effectId]:{...effect,status:'confirmed',receipt}}};
      },{owner,effectId,receipt});
    },
    handoff(executionId,sequence,owner,{reason,recipient,context,next,checkpoint,code}){
      if(!['limit','transient','interrupted','operator'].includes(reason)||!adapterId(recipient)||!commit.test(code??''))
        throw new Error('Invalid handoff');
      return update(executionId,sequence,'handoff',(state,now)=>{
        owned(state,owner,now);
        if(state.phase!=='running')throw new Error('Execution is not running');
        const packet={format:1,reason,recipient,context:pin(context),next:pin(next),checkpoint:pin(checkpoint),code,
          identity:state.identity,attempt:state.attempt,remaining:Math.max(0,state.budget-1),
          effects:Object.entries(state.effects).map(([id,effect])=>({id,...effect})),receipts:state.receipts};
        allowed('transfer',{executionId,packet});
        const circuits={...state.circuits};
        if(reason==='limit'||reason==='transient'){
          if(state.budget&&(recipient===owner||circuits[recipient]>now))throw new Error('Handoff recipient circuit open');
          circuits[owner]=Math.ceil(now+(reason==='limit'?60000:10000));
        }
        return {...state,circuits,phase:state.budget?'waiting':'intervention',lease:null,
          handoff:packet,handoffHash:digest(packet),budget:packet.remaining};
      },{owner,recipient,reason});
    },
    receive(executionId,sequence,owner,handoffHash,verify){
      return update(executionId,sequence,'receive',(state,now)=>{
        owned(state,owner,now);
        if(state.phase!=='waiting'||state.handoffHash!==pin(handoffHash)||state.handoff.recipient!==owner||
          digest(state.handoff)!==handoffHash||verify(state.handoff)!==true)
          throw new Error('Unverified handoff');
        const {handoff,handoffHash:accepted,...next}=state;
        return {...next,phase:'running',attempt:state.attempt+1,acceptedHandoff:accepted};
      },{owner,handoffHash});
    },
  };
}
