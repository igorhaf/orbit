import assert from 'node:assert/strict';
import test from 'node:test';
import {applyRecoveryGuidance,diagnoseRecoveryFailure,planExecutionRecovery,projectRecoveryPolicy,recoveryAttempt,type RecoveryAttempt,type RecoveryDiagnostic} from './execution-recovery';
import {ProjectCheckFailure} from './project-checks';
import {emptyConfig} from './types';
const ids=Array.from({length:4},(_,i)=>`10000000-0000-4000-8000-00000000000${i+1}`);
const policy=projectRecoveryPolicy({execution_recovery:{max_attempts:4,specialists:{'review-code':['qa']}}})!;
const verification:RecoveryDiagnostic={schemaVersion:1,kind:'verification_failed',workspaceState:'unchanged',checkIndex:0};
const capacity:RecoveryDiagnostic={schemaVersion:1,kind:'model_capacity',workspaceState:'unchanged',checkIndex:null};
const input={policy,parentRunId:ids[0],decisionHash:'a'.repeat(64),agent:'reviewer',action:'review-code',executor:'codex',integrations:[],diagnostic:verification,prior:null as RecoveryAttempt|null,capacityVerified:false,specialist:'qa'};
function attempt(value:ReturnType<typeof planExecutionRecovery>){if(value.status!=='retry')assert.fail(value.reason);return value.attempt;}
test('recovery advances through bounded same principal, evidenced escalation, specialist and intervention',()=>{
  const first=attempt(planExecutionRecovery(input));assert.equal(first.strategy,'same_agent_retry');assert.equal(first.agent,'reviewer');assert.equal(first.attempt,2);
  const second=attempt(planExecutionRecovery({...input,parentRunId:ids[1],prior:first,diagnostic:capacity,capacityVerified:true}));assert.equal(second.strategy,'model_escalation');assert.equal(second.guidanceCheckIndex,first.guidanceCheckIndex);assert.equal(second.rootRunId,ids[0]);
  const third=attempt(planExecutionRecovery({...input,parentRunId:ids[2],prior:second}));assert.equal(third.strategy,'specialist_recovery');assert.equal(third.agent,'qa');assert.equal(third.principalAgent,'reviewer');assert.equal(third.attempt,4);
  assert.deepEqual(planExecutionRecovery({...input,parentRunId:ids[3],prior:third,agent:'qa'}),{status:'intervention',reason:'attempt_limit'});
  assert.deepEqual(recoveryAttempt(third),third);
  const config={...emptyConfig(),context:{instructions:'Instrução original'}};
  assert.equal(config.context.instructions,'Instrução original');assert.match(applyRecoveryGuidance(config,first).context.instructions!,/verificação obrigatória 1/);assert.deepEqual(applyRecoveryGuidance(config,first),applyRecoveryGuidance(config,second));
});
test('recovery never retries changed or unverified workspaces, unsafe integrations, or unknown failures',()=>{
  assert.equal(planExecutionRecovery({...input,diagnostic:{...verification,workspaceState:'changed'}}).status,'intervention');
  assert.equal(planExecutionRecovery({...input,diagnostic:{...verification,workspaceState:'unverified'}}).status,'intervention');
  assert.equal(planExecutionRecovery({...input,integrations:[{plugin:'mail',action:'send'}]}).status,'intervention');
  assert.equal(planExecutionRecovery({...input,diagnostic:null}).status,'intervention');
  assert.equal(planExecutionRecovery({...input,diagnostic:capacity,capacityVerified:false,specialist:null}).status,'intervention');
  assert.equal(projectRecoveryPolicy({}),null);assert.throws(()=>projectRecoveryPolicy({execution_recovery:{max_attempts:20}}),/Limite/);
  assert.throws(()=>recoveryAttempt({...attempt(planExecutionRecovery(input)),agent:'other'}),/Recibo/);
});
test('host diagnosis distinguishes typed verification failures from arbitrary matching strings',()=>{
  assert.deepEqual(diagnoseRecoveryFailure(new ProjectCheckFailure(0,'private command output'),undefined,'unchanged'),verification);
  assert.equal(diagnoseRecoveryFailure(new Error('Verificação obrigatória falhou'),undefined,'unchanged').kind,'unclassified');
});
