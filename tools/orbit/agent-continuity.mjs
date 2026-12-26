import {readFileSync} from 'node:fs';
import {canonical,digest} from './ucs-contract.mjs';

export const agentContinuityDDL=readFileSync(new URL('./agent-continuity.sql',import.meta.url),'utf8');
const sha=/^[a-f0-9]{64}$/;
const id=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const modelId=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;
const authorizedValue=(value,pattern)=>typeof value==='string'&&pattern.test(value);

export function agentContinuity({pool,scope,namespace,enabled,authorize,selectPrincipal,readInstance,readMemory,readKnowledge,selectCollaborator}){
  if(enabled!==true||!authorizedValue(namespace,id)||!scope?.actorId||!scope?.projectId||!scope?.runtimeId||!scope?.workspaceId)
    throw new Error('Agent continuity requires an enabled scoped host');
  scope=JSON.parse(canonical(scope));
  const keyFor=executionId=>{
    if(!authorizedValue(executionId,id))throw new Error('Invalid execution ID');
    return digest({scope,executionId});
  };
  function allow(operation,input){
    if(authorize({operation,scope,...input})!==true)throw new Error('Agent continuity access denied');
  }
  async function read(executionId,attempt){
    if(!Number.isSafeInteger(attempt)||attempt<1)throw new Error('Invalid attempt');
    allow('read',{executionId,attempt});
    const {rows:[row]}=await pool.query('SELECT receipt,fingerprint FROM orbit_ucs.agent_attempt WHERE execution=$1 AND attempt=$2',
      [keyFor(executionId),attempt]);
    if(!row||digest(row.receipt)!==row.fingerprint)throw new Error('Attempt receipt unavailable or damaged');
    allow('read-attempt',{executionId,receipt:row.receipt});
    return row.receipt;
  }
  return {
    async capture({executionId,sequence,instanceKey,route,collaborator=null}){
      allow('capture',{executionId,sequence,instanceKey,route,collaborator});
      if(!authorizedValue(instanceKey,id)||!authorizedValue(route?.provider,id)||
        !authorizedValue(route.model,modelId)||!authorizedValue(route.effort,id))
        throw new Error('Invalid instance or route');
      const key=keyFor(executionId);
      const {rows:[row]}=await pool.query('SELECT snapshot FROM orbit_ucs.execution_checkpoint WHERE execution=$1 AND sequence=$2',
        [key,sequence]);
      const checkpoint=row?.snapshot;
      if(checkpoint?.phase!=='running'||canonical(checkpoint.scope)!==canonical(scope))
        throw new Error('Execution checkpoint unavailable');
      const {attempt,identity,acceptedHandoff}=checkpoint;
      const prior=attempt>1?await read(executionId,attempt-1):null;
      if(prior&&(prior.instance!==instanceKey||prior.namespace!==namespace))throw new Error('An attempt cannot replace the principal instance');
      if(prior&&!authorizedValue(acceptedHandoff,sha))throw new Error('Missing verified handoff');
      const principal=await selectPrincipal({identity,previous:prior?.principal??null});
      if(principal?.agentId!==identity.agent||!authorizedValue(principal.documentHash,sha)||
        principal.policyHash!==identity.policy||prior&&prior.definition!==principal.documentHash)
        throw new Error('Principal definition or policy changed');
      const instance=await readInstance({key:instanceKey,ownerId:scope.actorId,namespace});
      if(!instance?.enabled||instance.key!==instanceKey)throw new Error('Instance unavailable');
      const specialist=collaborator===null?null:await selectCollaborator?.({id:collaborator,identity,principal});
      if(collaborator!==null&&(!prior||collaborator===identity.agent||specialist?.id!==collaborator||
        !authorizedValue(specialist.hash,sha)))throw new Error('Collaborator unavailable or handoff missing');
      allow('invoke',{executionId,attempt,principal,instance,route,specialist});
      const receipt={format:1,executionId,attempt,scope,cardId:identity.cardId,cardRevision:identity.revision,
        principal:identity.agent,definition:principal.documentHash,policy:identity.policy,
        selection:{strategy:principal.strategy,attempts:principal.attempts.map(({strategy,outcome})=>({strategy,outcome}))},
        instance:instanceKey,namespace,configuration:digest(instance),
        route:{provider:route.provider,model:route.model,effort:route.effort},
        handoff:acceptedHandoff??null,collaborator:specialist?{id:specialist.id,definition:specialist.hash}:null};
      const fingerprint=digest(receipt);
      // The insert is conditional on the latest checkpoint. A retry reads the
      // immutable attempt and cannot change the route after the first capture.
      const db=await pool.connect();
      let confirmed;
      try{
        await db.query('BEGIN');
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key]);
        const {rows:[saved]}=await db.query(`
          INSERT INTO orbit_ucs.agent_attempt(execution,attempt,checkpoint,fingerprint,receipt)
          SELECT $1,$2,$3,$4,$5 WHERE $3=(SELECT max(sequence) FROM orbit_ucs.execution_checkpoint WHERE execution=$1)
          ON CONFLICT DO NOTHING RETURNING fingerprint
        `,[key,attempt,sequence,fingerprint,canonical(receipt)]);
        confirmed=saved?.fingerprint;
        await db.query('COMMIT');
      }catch(error){
        await db.query('ROLLBACK');
        throw error;
      }finally{db.release();}
      confirmed??=digest(await read(executionId,attempt));
      if(confirmed!==fingerprint)throw new Error('Attempt already captured with different configuration');
      return receipt;
    },
    read,
    async context({executionId,attempt,pins}){
      const receipt=await read(executionId,attempt);
      allow('context',{executionId,receipt,pins});
      if(receipt.namespace!==namespace)throw new Error('Attempt namespace unavailable');
      const instance=await readInstance({key:receipt.instance,ownerId:scope.actorId,namespace});
      if(!instance?.enabled||instance.key!==receipt.instance)throw new Error('Instance unavailable');
      const inputs={scope,receipt};
      // The host binds its existing memory reader and capability-aware UCS reader.
      const memory=await readMemory(inputs);
      const knowledge=await readKnowledge({...inputs,pins});
      allow('deliver',{executionId,receipt,pins});
      return {receipt,memory,knowledge};
    }
  };
}
