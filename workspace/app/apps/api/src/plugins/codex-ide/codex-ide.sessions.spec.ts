import 'reflect-metadata';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CodexIdeService} from './codex-ide.controller';

test('planning sessions are created through Forge and pinned to an authorized environment board',async()=>{
  const actor='actor-1',projectId='project-1',environmentId='gastro-oceanica',boardId='board-1';
  let saved:Record<string,unknown>={},forwarded:Record<string,unknown>|null=null;
  const db={
    one:async(sql:string)=>sql.includes('project_environments')?{id:boardId,environment_id:environmentId,project_id:projectId}:null,
    query:async(sql:string,values:unknown[])=>{if(sql.includes("'{forgePlanningSessions}'"))saved=JSON.parse(String(values[1]));return [];},
  };
  const access={require:async()=>undefined,boardPermission:async()=>true};
  const projects={get:async(id:string)=>({id,name:'Gastro',root:'/opaque'}),list:async()=>[{id:projectId}]};
  const service=new CodexIdeService(db as never,access as never,{isEnabled:()=>true} as never,projects as never);
  const oldFetch=globalThis.fetch,oldEnv={origin:process.env.ORBIT_FORGE_CODEX_ORIGIN,secret:process.env.ORBIT_FORGE_CODEX_SECRET,runtime:process.env.ORBIT_ENV,loopback:process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP};
  process.env.ORBIT_FORGE_CODEX_ORIGIN='http://127.0.0.1:4311';process.env.ORBIT_FORGE_CODEX_SECRET='x'.repeat(48);process.env.ORBIT_ENV='development';process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP='1';
  globalThis.fetch=async(input)=>{forwarded=JSON.parse(await (input as Request).text());return new Response(JSON.stringify({id:'thread-1',projectId,title:'Nova conversa',createdAt:'2026-12-07T12:00:00.000Z'}),{status:200});};
  try{
    const session=await service.create(actor,{environmentId});
    assert.deepEqual(forwarded,{actorId:actor,projectId,operation:'create'});
    assert.equal(session.environmentId,environmentId);assert.equal(session.boardId,boardId);
    assert.equal((saved['thread-1'] as Record<string,unknown>).projectId,projectId);
  }finally{
    globalThis.fetch=oldFetch;
    for(const [key,value] of Object.entries({ORBIT_FORGE_CODEX_ORIGIN:oldEnv.origin,ORBIT_FORGE_CODEX_SECRET:oldEnv.secret,ORBIT_ENV:oldEnv.runtime,ORBIT_FORGE_CODEX_LOOPBACK_HTTP:oldEnv.loopback}))if(value===undefined)delete process.env[key];else process.env[key]=value;
  }
});

test('planning session creation fails closed without an authorized project on the selected board',async()=>{
  const db={one:async()=>({id:'board-1',environment_id:'workspace',project_id:null}),query:async()=>[]};
  const service=new CodexIdeService(db as never,{require:async()=>undefined,boardPermission:async()=>true} as never,{isEnabled:()=>true} as never,{} as never);
  await assert.rejects(service.create('actor-1',{environmentId:'workspace'}),/Configure um projeto de IA no quadro/);
});
