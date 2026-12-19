import assert from 'node:assert/strict';
import {test} from 'node:test';
import {admitCardPrompt,cardPromptRequestKey,replayCardPrompt} from './card-prompt-store';
import type {DatabasePort} from '../../database-port';
const reject=(message:string,status=400):never=>{throw Object.assign(new Error(message),{status});};
const run={id:'run',project_id:'project',model:'model',effort:'high',status:'queued',multiple_agents:false,user_id:'actor'};

test('comment requests use reserved keys and manual requests cannot claim them',()=>{
  assert.equal(cardPromptRequestKey('client-key','comment',reject),'orbit-comment:comment');
  assert.equal(cardPromptRequestKey('ordinary',undefined,reject),'ordinary');
  assert.throws(()=>cardPromptRequestKey('orbit-comment:comment',undefined,reject),/reservada/);
  assert.throws(()=>cardPromptRequestKey(7,undefined,reject),/inválida/);
});

test('fast admission skips reads for new keys omitted and continuation, and returns only the author run',async()=>{
  let reads=0;
  const db={one:async()=>{reads++;return run;}} as unknown as Pick<DatabasePort,'one'>;
  assert.equal(await replayCardPrompt(db,'card','actor',undefined,false,reject),null);
  assert.equal(await replayCardPrompt(db,'card','actor','key',true,reject),null);
  assert.equal(reads,0);
  const previous=await replayCardPrompt(db,'card','actor','key',false,reject);
  assert.equal(previous?.id,'run');
  assert.equal(Object.hasOwn(previous!,'user_id'),false);
  await assert.rejects(()=>replayCardPrompt(db,'card','other','key',false,reject),/outro autor/);
});

test('transactional replay also checks the author before committing a duplicate admission',async()=>{
  const commands:string[]=[];
  const db={pool:{connect:async()=>({query:async(sql:string)=>{
    commands.push(sql);
    return {rows:sql.startsWith('SELECT id,project_id')?[run]:[]};
  },release:()=>{}})}} as unknown as Pick<DatabasePort,'pool'>;
  const input={cardId:'card',cardRevision:1,projectId:'project',userId:'actor',workerId:'worker',model:'model',effort:'high',prompt:'fixture',source:'description' as const,multipleAgents:false,requestKey:'key',reject};
  const result=await admitCardPrompt(db,input);
  assert.equal(result.kind,'replayed');
  assert.equal(commands.at(-1),'COMMIT');
  await assert.rejects(()=>admitCardPrompt(db,{...input,userId:'other'}),/outro autor/);
  assert.equal(commands.at(-1),'ROLLBACK');
  assert.ok(!commands.some(sql=>sql.startsWith('INSERT')));
});
