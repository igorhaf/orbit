import assert from 'node:assert/strict';
import test from 'node:test';
import type {Db} from '../db';
import {WorkspaceRunRepository,validateWorkspaceRunInput,workspaceRunDigest,type WorkspaceRunInput} from './workspace-run-repository';

const base:Omit<WorkspaceRunInput,'dispatchDigest'>={
  sourceRuntime:'prod',sourceRunId:'10000000-0000-4000-8000-000000000001',sourceCardId:'10000000-0000-4000-8000-000000000002',
  sourceProjectId:'10000000-0000-4000-8000-000000000003',actorId:'10000000-0000-4000-8000-000000000004',cardRevision:7,
  contextManifestId:'10000000-0000-4000-8000-000000000005',contextManifestHash:'a'.repeat(64),promptHash:'b'.repeat(64),
  title:'Atualizar o cartão',prompt:'Implemente a demanda com o contexto validado.',workingDirectory:'apps/api',action:'implement-feature',
  permissions:['filesystem.read','filesystem.write','process.execute'],writeScope:['apps/api/src/example.ts'],
};
function snapshot(overrides:Partial<WorkspaceRunInput>={}):WorkspaceRunInput{
  const value={...base,...overrides,dispatchDigest:''} as WorkspaceRunInput;
  value.dispatchDigest=workspaceRunDigest(value);return value;
}

test('aceita somente snapshot com fingerprint íntegro',()=>{
  const input=snapshot();assert.equal(validateWorkspaceRunInput(input).dispatchDigest,input.dispatchDigest);
  assert.throws(()=>validateWorkspaceRunInput({...input,prompt:'prompt alterado'}),/Fingerprint/);
});

test('rejeita diretório absoluto e escopo de escrita reservado',()=>{
  assert.throws(()=>validateWorkspaceRunInput(snapshot({workingDirectory:'/tmp/workspace'})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({writeScope:['.env']})),/Escopo de escrita inválido/);
});

test('rejeita permissões não declaradas pelo contrato do executor',()=>{
  assert.throws(()=>validateWorkspaceRunInput(snapshot({permissions:['filesystem.read','process.execute','mail.send']})),/contrato/);
});

test('claim recupera interrompidos atomicamente e mantém elegibilidade da fila',async()=>{
  const queries:string[]=[];
  const client={query:async(sql:string)=>{queries.push(sql);return {rows:sql.includes("SET status='running'")?[{source_run_id:'queued'}]:[]}},release:()=>{}};
  const repository=new WorkspaceRunRepository({pool:{connect:async()=>client}} as unknown as Db);
  assert.equal((await repository.claim())?.source_run_id,'queued');
  await repository.claim();
  const recovery=queries.filter(sql=>sql.includes('WITH interrupted AS'));
  assert.equal(recovery.length,2);
  for(const sql of recovery){
    assert.match(sql,/status='running' AND \(heartbeat_at IS NULL OR heartbeat_at < now\(\)-interval '2 minutes'\)/);
    assert.match(sql,/SET status='failed',stage='failed'/);
    assert.match(sql,/INSERT INTO workspace_codex_run_logs/);
    assert.doesNotMatch(sql,/\b(?:output|input|context_manifest_id|worker_id)\s*=/);
    assert.doesNotMatch(sql,/DELETE|ownership.*(?:DELETE|UPDATE)/i);
  }
  assert.match(queries.find(sql=>sql.includes("SET status='running'"))!,/WHERE status='queued'/);
  assert.equal(queries.filter(sql=>sql==='COMMIT').length,2);
});


test('detail pagina eventos por cursor e preserva autorização',async()=>{
  const calls:unknown[][]=[];
  let logs=Array.from({length:500},(_,i)=>({id:String(i+11),stage:'running',message:'ok',created_at:''}));
  let authorized=true;
  const db={one:async(_sql:string,params:unknown[])=>{calls.push(params);return authorized?{source_run_id:'run',status:'running'}:null},query:async(_sql:string,params:unknown[])=>{calls.push(params);return logs}};
  const repository=new WorkspaceRunRepository(db as unknown as Db);
  const page=await repository.detail('actor','run','project','10');
  assert.equal(page?.logsCursor,'510');assert.equal(page?.logsHasMore,true);
  assert.deepEqual(calls, [['run','actor','project'],['run','10']]);
  logs=[];assert.equal((await repository.detail('actor','run','project','510'))?.logsCursor,'510');
  await assert.rejects(repository.detail('actor','run','project','-1'),/Cursor de eventos inválido/);
  authorized=false;assert.equal(await repository.detail('other','run','project','0'),null);
});
