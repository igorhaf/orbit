import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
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
  const wrapper=await readFile(resolve(__dirname,'dev-watch.mjs'),'utf8');
  assert.match(wrapper,/includeRemoteRuns:\s*true/);
  const source=await readFile(resolve(__dirname,'dev-watch-core.mjs'),'utf8');
  assert.match(source,/FROM workspace_codex_runs\s+WHERE status = 'queued' OR \(status = 'running' AND heartbeat_at >= now\(\) - interval '2 minutes'\)/);
  assert.equal((source.match(/await hasActiveCardWork\(\)/g)||[]).length,2);
});

test('watcher detects atomic replacement of the projection lock without scanning the source tree',async()=>{
  const directory=await mkdtemp(resolve(tmpdir(),'orbit-watch-lock-'));
  const path=resolve(directory,'orbit.shared-lock.json');
  const replacement=resolve(directory,'replacement.json');
  const {watchSharedProjectionLock}=await import('./dev-watch-core.mjs');
  await writeFile(path,'{"version":1}');
  let stop:()=>void=()=>{};
  let timeout:ReturnType<typeof setTimeout>|undefined;
  try{
    const changed=new Promise<void>((resolveChange,reject)=>{
      timeout=setTimeout(()=>reject(new Error('Projection replacement was not observed')),3000);
      stop=watchSharedProjectionLock(path,resolveChange,50);
    });
    await writeFile(replacement,'{"version":2}');
    await rename(replacement,path);
    await changed;
  }finally{clearTimeout(timeout);stop();await rm(directory,{recursive:true,force:true});}
});

test('shared build lock samples the newest revision only after acquiring the slot',{skip:process.platform!=='linux'},async()=>{
  const directory=await mkdtemp(resolve(tmpdir(),'orbit-build-slot-'));
  const path=resolve(directory,'build.lock');
  const {buildCurrentDevelopmentRevision}=await import('./dev-watch-core.mjs');
  const {execFile}=await import('node:child_process');
  const {promisify}=await import('node:util');
  let revision=1;
  let release!:()=>void;
  let acquired!:()=>void;
  const entered=new Promise<void>(done=>{acquired=done});
  const hold=new Promise<void>(done=>{release=done});
  const first=buildCurrentDevelopmentRevision(path,()=>revision,async()=>{acquired();await hold;return true});
  let second:ReturnType<typeof buildCurrentDevelopmentRevision>|undefined;
  try{
    await entered;
    await assert.rejects(promisify(execFile)('flock',['--nonblock',path,'true']),error=>Boolean(error&&typeof error==='object'&&'code' in error&&error.code===1));
    revision=2;
    second=buildCurrentDevelopmentRevision(path,()=>revision,async()=>true);
    revision=3;
    release();
    assert.deepEqual(await first,{revision:1,built:true});
    assert.deepEqual(await second,{revision:3,built:true});
    await promisify(execFile)('flock',['--nonblock',path,'true']);
  }finally{release();await first.catch(()=>undefined);await second?.catch(()=>undefined);await rm(directory,{recursive:true,force:true})}
});
