import { HttpException } from '@nestjs/common';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractPromptQuestion, questionGuidance } from './prompt-question';
import { PromptSessionsService, promptRunMultipleAgents } from './prompt-sessions';
import { orbitContextRuntime } from './orbit-architecture';

const runId='11111111-1111-4111-8111-111111111111';
const question='[[ORBIT_QUESTION]]\nPosso seguir com a implementação?\n[[/ORBIT_QUESTION]]';
const statusIs=(status:number)=>(error:unknown)=>(error as {getStatus():number}).getStatus()===status;

test('disabled AI startup keeps pending work intact and stops without database writes',async()=>{
  const queries:string[]=[];
  const service=new PromptSessionsService({query:async(sql:string)=>{queries.push(sql);return []}} as never,{} as never,{isAvailable:()=>false} as never,{} as never);
  await service.onModuleInit();
  await service.onModuleDestroy();
  assert.deepEqual(queries,[]);
});

test('question protocol rejects incomplete, empty and non-final blocks',()=>{
  assert.equal(extractPromptQuestion(question),'Posso seguir com a implementação?');
  for(const output of ['texto normal','[[ORBIT_QUESTION]]pergunta','[[ORBIT_QUESTION]] [[/ORBIT_QUESTION]]',question+'\ncontinuação'])assert.equal(extractPromptQuestion(output),null);
  assert.match(questionGuidance(false),/Não edite arquivos/);
  assert.match(questionGuidance(true),/permite continuar/);
});

test('prompt-run registered collaboration is opt-in, preserves the captured choice and remains off for comments and legacy resumes',()=>{
  assert.equal(promptRunMultipleAgents({}),false);
  assert.equal(promptRunMultipleAgents({multiple_agents:true}),true);
  assert.equal(promptRunMultipleAgents({multiple_agents:false}),false);
  assert.equal(promptRunMultipleAgents({multiple_agents:true}, {comment_id:'comment'} as never),false);
  assert.equal(promptRunMultipleAgents({multiple_agents:false}, undefined, {multiple_agents:true}),true);
  assert.equal(promptRunMultipleAgents({}, undefined, {multiple_agents:false}),false);
  assert.equal(promptRunMultipleAgents({}, undefined, {}),false);
});

const unavailable = {
  code: 'forge_card_ai_dispatch_unavailable',
  message: 'A execução de IA de cartões e comentários ainda está indisponível no Workspace.',
};

function assertUnavailable(error: unknown) {
  assert.ok(error instanceof HttpException);
  assert.equal(error.getStatus(), 503);
  assert.deepEqual(error.getResponse(), unavailable);
  return true;
}

function localExecutionFixture() {
  const calls: string[] = [];
  const blocked = (operation: string) => () => {
    calls.push(operation);
    throw new Error(`Unexpected local operation: ${operation}`);
  };
  const db = {
    query: blocked('db.query'),
    one: blocked('db.one') as (sql: string) => Promise<unknown>,
    pool: {connect: blocked('db.pool.connect')},
  };
  const provider = {
    isAvailable: blocked('provider.isAvailable'),
    execute: blocked('provider.execute'),
  };
  const events = {
    promptProgress: blocked('events.promptProgress'),
    commentChanged: blocked('events.commentChanged'),
  };
  const service = new PromptSessionsService(db as never, {
    cardBoard: blocked('features.cardBoard'),
  } as never, provider as never, events as never);
  return {service, calls, db, blocked};
}

test('Workspace rejects local execution and answers before touching the database or provider', async () => {
  assert.equal(orbitContextRuntime, 'prod');
  const {service, calls} = localExecutionFixture();
  await assert.rejects(() => service.execute('card', 'user'), assertUnavailable);
  await assert.rejects(() => service.answerRun('card', runId, 'user', {answer: 'Sim'}), assertUnavailable);
  assert.deepEqual(calls, []);
});

test('Workspace rejects local comment dispatch without enqueueing or starting a worker', async () => {
  const {service, calls, blocked} = localExecutionFixture();
  const settings = {projectId: 'project', model: 'model', effort: 'high'} as const;
  const client = {query: blocked('transaction.query')};
  await assert.rejects(() => service.commentSettings('card', 'user'), assertUnavailable);
  await assert.rejects(() => service.enqueueComment('comment', 'card', 'user', settings), assertUnavailable);
  await assert.rejects(() => service.enqueueComment('comment', 'card', 'user', settings, client as never), assertUnavailable);
  await assert.rejects(() => service.startCommentQueue('card', 'user'), assertUnavailable);
  assert.deepEqual(calls, []);
});

test('Workspace reads an owned saved comment but refuses local dispatch before any write', async t => {
  const {service, calls, db} = localExecutionFixture();
  const readComment = t.mock.method(db, 'one', async () => ({
    card_id: 'card', author_id: 'user', author_label: null, job_status: null,
  }));
  await assert.rejects(() => service.executeSavedComment('comment', 'user'), assertUnavailable);
  assert.equal(readComment.mock.callCount(), 1);
  assert.match(String(readComment.mock.calls[0].arguments[0]), /^SELECT[\s\S]*\bFROM comments\b/);
  assert.deepEqual(calls, []);
});

test('Workspace autorun queues eligible revisions once without local provider activity', async t => {
  const {service, calls, db} = localExecutionFixture();
  let eligible = false;
  let inserted = false;
  const query = t.mock.method(db, 'query', async (sql: string, args: unknown[]) => {
    assert.match(sql, /pref\.enabled/);
    assert.match(sql, /card_facets[\s\S]*facet='development'/);
    assert.match(sql, /c\.card_revision=\$3/);
    assert.match(sql, /c\.archived_at IS NULL/);
    assert.match(sql, /ON CONFLICT\(user_id,card_id,card_revision\) DO NOTHING/);
    assert.deepEqual(args, ['card', 'user', 2]);
    if (!eligible || inserted) return [];
    inserted = true;
    return [{id: 'entry'}];
  });
  assert.deepEqual(await service.autorunCardRevision('card', 'user', 0), {queued: false, reason: 'invalid_revision'});
  assert.deepEqual(await service.autorunCardRevision('card', 'user', 2), {queued: false, reason: 'ineligible_or_existing'});
  eligible = true;
  assert.deepEqual(await service.autorunCardRevision('card', 'user', 2), {queued: true, reason: 'queued'});
  assert.deepEqual(await service.autorunCardRevision('card', 'user', 2), {queued: false, reason: 'ineligible_or_existing'});
  assert.equal(query.mock.callCount(), 3);
  assert.deepEqual(calls, []);
});

test('Workspace startup does not install a local card AI maintenance worker', async t => {
  const {service, calls, blocked} = localExecutionFixture();
  const interval = t.mock.method(globalThis, 'setInterval', blocked('setInterval'));
  await service.onModuleInit();
  assert.equal(interval.mock.callCount(), 0);
  assert.deepEqual(calls, []);
});

test('cancelling a pending question releases it and emits cancellation',async()=>{
  let sql='';let event:unknown;
  const service=new PromptSessionsService({one:async(query:string)=>{sql=query;return query.includes('SELECT c.id')?{id:'card'}:{id:runId};}} as never,{cardBoard:async()=> 'board'} as never,{} as never,{promptProgress:(_board:string,_card:string,value:unknown)=>{event=value;}} as never);
  assert.equal((await service.cancelRun('card',runId,'user')).status,'cancelled');
  assert.match(sql,/status IN \('queued','waiting_answer'\)/);
  assert.deepEqual(event,{runId,status:'cancelled',message:'Execução cancelada.'});
});

test('card settings accept all execution modes and reject unknown values before mutation',async()=>{
  const saved:string[]=[];
  const card={id:'card',ai_execution_mode:'bypass',ai_project_id:null,ai_model:null,ai_effort:null,ai_default_project_id:null};
  const service=new PromptSessionsService({one:async()=>card,pool:{connect:async()=>({query:async(sql:string,args:unknown[]=[])=>{
    if(sql.includes('FROM boards WHERE id=$1 FOR UPDATE'))return {rows:[{ai_default_project_id:null,closed_at:null}]};
    if(sql.includes('FOR UPDATE OF c'))return {rows:[card]};
    if(sql.startsWith('UPDATE cards')){saved.push(String(args[4]));return {rows:[{ai_execution_mode:args[4]}]};}
    return {rows:[]};
  },release:()=>{}})}} as never,{cardBoard:async()=> 'board',record:async()=>{}} as never,{} as never,{} as never);
  for(const mode of ['bypass','planning','question'])assert.equal((await service.updateCard('card','user',{ai_execution_mode:mode})).ai_execution_mode,mode);
  await assert.rejects(()=>service.updateCard('card','user',{ai_execution_mode:'invalid'}),statusIs(400));
  assert.deepEqual(saved,['bypass','planning','question']);
});
