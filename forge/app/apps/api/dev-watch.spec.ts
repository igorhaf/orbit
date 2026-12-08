import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {CodexIdeService} from './src/plugins/codex-ide/codex-ide.controller';

test('gateway aceita cursor decimal apenas em run_read e o encaminha',async()=>{
  const actorId=randomUUID(),projectId=randomUUID(),sourceRunId=randomUUID(),target='mapped-project';
  const calls:unknown[][]=[];
  const service=Object.assign(Object.create(CodexIdeService.prototype) as object,{
    plugins:{isEnabled:()=>true},access:{account:async()=>undefined,require:async()=>undefined},
    mappedProject:async()=>target,
    executions:{workspaceRunDetail:async(...args:unknown[])=>{calls.push(args);return {ok:true}}},
  }) as unknown as CodexIdeService;
  const payload={actorId,projectId,sourceRunId,operation:'run_read',afterLogId:'12345678901234567890'};
  assert.deepEqual(await service.gateway(payload),{ok:true});
  assert.deepEqual(calls,[[actorId,sourceRunId,target,payload.afterLogId]]);
  for(const afterLogId of ['', '1'.repeat(21), '-1', '1.2', 1]){
    await assert.rejects(service.gateway({...payload,afterLogId}),/Cursor de eventos inválido/);
  }
  await assert.rejects(service.gateway({...payload,operation:'run_cancel'}),/Operação inválida/);
  assert.equal(calls.length,1);
});

test('watcher protege fila remota e heartbeat recente nas duas verificações',async()=>{
  const source=await readFile(resolve(__dirname,'dev-watch.mjs'),'utf8');
  assert.match(source,/FROM workspace_codex_runs\s+WHERE status = 'queued' OR \(status = 'running' AND heartbeat_at >= now\(\) - interval '2 minutes'\)/);
  assert.equal((source.match(/await hasActiveCardWork\(\)/g)||[]).length,2);
});
