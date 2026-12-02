import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lstat, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Db } from './db';
import { enforceCodexQuota } from './codex-limits';
import { prepareOrbitCodexHome } from './codex-home';
import { orbitContextRuntime } from './orbit-architecture';

test('Codex service home is private and never links the global VS Code auth file',async()=>{
  const root=await mkdtemp(join(homedir(),'.orbit-codex-home-test-'));
  const previous={home:process.env.HOME,global:process.env.CODEX_HOME,orbit:process.env.ORBIT_CODEX_HOME,runtime:process.env.ORBIT_CONTEXT_RUNTIME,state:process.env.XDG_STATE_HOME};
  try{
    const global=join(root,'global-codex'),service=join(root,'service-codex');
    await mkdir(global,{recursive:true});
    await writeFile(join(global,'auth.json'),'not-a-real-token');
    process.env.HOME=root;process.env.CODEX_HOME=global;process.env.ORBIT_CODEX_HOME=service;process.env.ORBIT_CONTEXT_RUNTIME='dev';delete process.env.XDG_STATE_HOME;
    assert.equal(await prepareOrbitCodexHome(),service);
    const directory=await lstat(service);
    assert.equal(directory.isDirectory(),true);
    assert.equal(directory.mode&0o077,0);
    await assert.rejects(()=>lstat(join(service,'auth.json')),{code:'ENOENT'});
    assert.equal(await readFile(join(global,'auth.json'),'utf8'),'not-a-real-token');
    delete process.env.ORBIT_CODEX_HOME;delete process.env.ORBIT_CONTEXT_RUNTIME;delete process.env.CODEX_HOME;process.env.XDG_STATE_HOME=join(root,'state');
    assert.equal(await prepareOrbitCodexHome(),join(root,'state','orbit','codex',orbitContextRuntime.replace(/[^a-zA-Z0-9._-]/g,'_')));
  }finally{
    if(previous.home===undefined)delete process.env.HOME;else process.env.HOME=previous.home;
    if(previous.global===undefined)delete process.env.CODEX_HOME;else process.env.CODEX_HOME=previous.global;
    if(previous.orbit===undefined)delete process.env.ORBIT_CODEX_HOME;else process.env.ORBIT_CODEX_HOME=previous.orbit;
    if(previous.runtime===undefined)delete process.env.ORBIT_CONTEXT_RUNTIME;else process.env.ORBIT_CONTEXT_RUNTIME=previous.runtime;
    if(previous.state===undefined)delete process.env.XDG_STATE_HOME;else process.env.XDG_STATE_HOME=previous.state;
    await rm(root,{recursive:true,force:true});
  }
});

test('legacy quota cleanup is single-flight and preserves manual queue pauses',async()=>{
  const calls:string[]=[];
  const db={query:async(sql:string)=>{calls.push(sql);return []}} as unknown as Db;
  await Promise.all([enforceCodexQuota(db),enforceCodexQuota(db),enforceCodexQuota(db)]);
  assert.equal(calls.length,1);
  assert.match(calls[0],/codexQueueAutoPaused/);
  assert.match(calls[0],/codexQueuePaused/);
  assert.doesNotMatch(calls[0],/codex app-server|account\/rateLimits\/read/);
});
