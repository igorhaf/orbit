import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CardPromptQueue,commentPromptRequestKey} from './card-prompt-queue';

function fixture(options:{locked?:boolean;active?:boolean;job?:boolean;execute?:()=>Promise<void>;unlockFails?:boolean}={}){
  const statements:string[]=[];
  const released:unknown[]=[];
  const submitted:Array<{key:string;instruction:string;label:string}>=[];
  const job={comment_id:'comment-1',card_id:'card-1',user_id:'user-1',project_id:'project-1',model:'gpt-6.1-luna',effort:'high'};
  const db={
    pool:{options:{max:9},connect:async()=>({
      query:async(sql:string)=>{
        statements.push(sql);
        if(options.unlockFails&&sql.includes('pg_advisory_unlock'))throw new Error('unlock failed');
        return {rows:[{locked:options.locked!==false}]};
      },release:(destroy?:boolean)=>released.push(destroy),
    })},
    query:async(sql:string)=>{statements.push(sql);return [];},
    one:async(sql:string)=>{
      statements.push(sql);
      if(sql.includes('AS active'))return {active:options.active??false};
      if(sql.includes('WITH next_job'))return options.job?job:null;
      if(sql.includes('SELECT body FROM comments'))return {body:'Executar demanda'};
      return null;
    },
  };
  const queue=new CardPromptQueue(db as unknown as ConstructorParameters<typeof CardPromptQueue>[0],{
    available:()=>true,providerAvailable:()=>true,quota:async()=>undefined,recoverStaleRuns:async()=>undefined,
    execute:async(reply,instruction)=>{
      submitted.push({key:commentPromptRequestKey(reply.comment_id),instruction,label:reply.authorLabel});
      await options.execute?.();
    },commentChanged:async()=>undefined,errorMessage:error=>String(error),reportError:error=>{throw error;},
  });
  return {queue,statements,released,submitted};
}

test('100 concurrent triggers share one dispatch and release the lock after submitting the durable run',async()=>{
  let unblock!:()=>void;
  const blocked=new Promise<void>(resolve=>{unblock=resolve;});
  const f=fixture({job:true,execute:()=>blocked});
  const initial=f.queue.drain('card-1');
  for(let i=0;i<100;i++)assert.equal(f.queue.drain('card-1'),initial);
  unblock();await initial;
  assert.deepEqual(f.submitted,[{key:'orbit-comment:comment-1',instruction:'Executar demanda',label:'[GPT] [Luna] [v6.1] [Alto]'}]);
  assert.equal(f.statements.filter(sql=>sql.includes('WITH next_job')).length,1);
  assert.deepEqual(f.released,[undefined]);
  assert.equal(f.statements.some(sql=>sql.includes('SELECT status FROM card_ai_comment_jobs')),false);
  await f.queue.stop();
});

test('busy cards and contended advisory locks yield immediately',async()=>{
  for(const options of [{active:true},{locked:false}]){
    const f=fixture(options);
    await f.queue.drain('card-1');
    assert.equal(f.statements.some(sql=>sql.includes('WITH next_job')),false);
    assert.deepEqual(f.released,[undefined]);
    await f.queue.stop();
  }
});

test('idle or paused queues release connections and recovery selects the durable request key',async()=>{
  const f=fixture();await f.queue.drain('card-1');
  assert.equal(f.statements.filter(sql=>sql.includes('WITH next_job')).length,1);
  assert.equal(f.statements.some(sql=>sql.includes('r.request_key=$2||j.comment_id::text')&&sql.includes("'waiting_answer','cancelled','error'")),true);
  assert.equal(f.submitted.length,0);
  assert.deepEqual(f.released,[undefined]);
  await f.queue.stop();
  await f.queue.drain('card-1');
  assert.deepEqual(f.released,[undefined]);
});

test('failed lock release discards the connection',async()=>{
  const f=fixture({unlockFails:true});
  await assert.rejects(f.queue.drain('card-1'),/unlock failed/);
  assert.deepEqual(f.released,[true]);
  await f.queue.stop();
});
