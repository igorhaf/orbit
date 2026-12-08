import test from 'node:test';
import assert from 'node:assert/strict';
import {ForbiddenException,HttpException} from '@nestjs/common';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import type {AccessRequest} from '../../access/access';
import {CodexIdeController,CodexIdeService} from './codex-ide.controller';
import {canUseAiCodeDevelopment} from '../../execution/runtime-code-policy';
import {orbitContextRuntime} from '../../orbit-architecture';
import {applyReversePatch} from './undo';
import {codexIdePlugin} from './codex-ide.plugin';
import {PluginRegistry} from '../../execution/registries';
test('plugin availability follows the AI dependency and guards all its routes',()=>{const r=new PluginRegistry('prod');r.register({id:'ai',name:'AI',version:'1.0.0'});r.register(codexIdePlugin);assert.equal(r.isEnabled('codex-ide'),true);assert.equal(r.routePlugin('/codex-ide/sessions'),'codex-ide');r.setEnabled('ai',false);assert.equal(r.isEnabled('codex-ide'),false)});
test('Codex IDE authorization fails before access or registry calls in product runtimes',async t=>{
 if(canUseAiCodeDevelopment(orbitContextRuntime)){t.skip('Engineering runtimes may use Codex IDE.');return}
 const calls:string[]=[];
 const service=new CodexIdeService({one:async()=>{calls.push('db');return null}} as never,{require:async()=>{calls.push('permission')}} as never,{isEnabled:()=>{calls.push('registry');return true}} as never,{} as never);
 await assert.rejects(()=>service.authorize('user-1'),error=>error instanceof ForbiddenException&&error.getStatus()===403);assert.deepEqual(calls,[])
});
test('ownership rejects another users thread before contacting a runtime',async()=>{const db={one:async()=>({sessions:{}})};const service=new CodexIdeService(db as never,{} as never,{isEnabled:()=>true} as never,{} as never);await assert.rejects(()=>service.owner('user-b','thread-user-a'),/Conversa não encontrada/)});
test('autorun preference is per actor, validates input and rejects simulation',async()=>{
 const values=new Map<string,boolean>();
 const db={one:async(_sql:string,[user]:[string])=>values.has(user)?{enabled:values.get(user)}:null,query:async(_sql:string,[user,enabled]:[string,boolean])=>{values.set(user,enabled)}};
 const service=new CodexIdeService(db as never,{} as never,{} as never,{} as never);
 assert.deepEqual(await service.autorunPreference('a'),{available:false,enabled:false});
 await service.setAutorunPreference('a',{enabled:true});
 assert.equal((await service.autorunPreference('a')).enabled,true);
 assert.equal((await service.autorunPreference('b')).enabled,false);
 await assert.rejects(()=>service.setAutorunPreference('a',{enabled:'true'}),/preferência/);
 await assert.rejects(()=>service.setAutorunPreference('a',{enabled:true,extra:true}),/preferência/);
 const controller=new CodexIdeController({authorize:async()=>undefined,autorunPreference:async()=>{throw new Error('unexpected access')}} as never);
 await assert.rejects(()=>controller.autorun({orbitActor:'a',headers:{'x-orbit-profile-simulation':'observer'}} as unknown as AccessRequest),{status:403});
});
test('undo preserves unrelated changes and refuses a conflicting later edit',async()=>{const root=await mkdtemp(join(tmpdir(),'orbit-ide-undo-'));try{execFileSync('git',['init','-q',root]);await writeFile(join(root,'a.txt'),'before\n');execFileSync('git',['add','.'],{cwd:root});await writeFile(join(root,'a.txt'),'after\n');const diff=execFileSync('git',['diff'],{cwd:root,encoding:'utf8'});await writeFile(join(root,'unrelated.txt'),'keep me\n');await applyReversePatch(root,diff,true);await applyReversePatch(root,diff);assert.equal(execFileSync('cat',['a.txt'],{cwd:root,encoding:'utf8'}),'before\n');assert.equal(execFileSync('cat',['unrelated.txt'],{cwd:root,encoding:'utf8'}),'keep me\n');await writeFile(join(root,'a.txt'),'later\n');await assert.rejects(()=>applyReversePatch(root,diff,true),/conflito/);assert.equal(execFileSync('cat',['a.txt'],{cwd:root,encoding:'utf8'}),'later\n')}finally{await rm(root,{recursive:true,force:true})}});

test('planning endpoints deny simulation, write options and approval before dispatch',async()=>{
  const calls:string[]=[];
  const service={
    authorize:async()=>{calls.push('authorize');},
    conversation:async()=>{calls.push('dispatch');},
  };
  const controller=new CodexIdeController(service as never);
  const mockRequest = (headers:AccessRequest['headers']) => {
    const request:Pick<AccessRequest,'orbitActor'|'headers'> = {orbitActor:'actor',headers};
    return request as AccessRequest;
  };
  const request = mockRequest({});
  const simulated = mockRequest({'x-orbit-profile-simulation':'observer'});
  await assert.rejects(()=>controller.turn(simulated,'session',{text:'Plano'}),{status:403,message:'A operação exige a identidade real do ator.'});
  assert.deepEqual(calls,[]);
  await assert.rejects(()=>controller.turn(request,'session',{text:'Plano',permission:'full'}),/apenas o texto/);
  await assert.rejects(()=>controller.action(request,'session',{action:'approval'}),/indisponível/);
  await assert.rejects(()=>controller.action(request,'session',{action:'undo'}),/indisponível/);
  assert.deepEqual(calls,['authorize','authorize','authorize']);
});

test('reconciliation expands missing card candidates, replans and requires independent approval',async()=>{
 const originalFetch=globalThis.fetch,originalEnv={origin:process.env.ORBIT_FORGE_CODEX_ORIGIN,secret:process.env.ORBIT_FORGE_CODEX_SECRET,loopback:process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP};
 const actor='11111111-1111-4111-8111-111111111111',first='22222222-2222-4222-8222-222222222222',missing='33333333-3333-4333-8333-333333333333';
 const calls:string[]=[];let planCalls=0,reviewCalls=0,rejectReview=false;
 process.env.ORBIT_FORGE_CODEX_ORIGIN='https://forge.test';process.env.ORBIT_FORGE_CODEX_SECRET='01234567890123456789012345678901';delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;
 globalThis.fetch=async input=>{const request=input as Request;const payload=await request.json() as Record<string,unknown>;const operation=String(payload.operation);calls.push(operation);let result:unknown;
  if(operation==='reconcile_cards'){planCalls++;result={summary:'Plano revisado',changes:planCalls===1?[{type:'create',title:'Novo',description:'Nova demanda',reason:'Não localizada no primeiro conjunto.'}]:[{type:'update',cardId:missing,description:'Demanda conciliada',reason:'Card existente relacionado.'}]}}
  else if(operation==='review_reconciliation'){reviewCalls++;result=rejectReview?{approved:false,missingCardIds:[],reason:'A cobertura continua duvidosa.'}:reviewCalls===1?{approved:false,missingCardIds:[missing],reason:'Há outro card potencialmente afetado.'}:{approved:true,missingCardIds:[],reason:'Cobertura confirmada.'}}
  else throw new Error(`Operação inesperada ${operation}`);
  return new Response(JSON.stringify(result),{status:200,headers:{'content-type':'application/json'}});
 };
 const base={id:first,revision:1,title:'Agenda',description:'Demanda atual de agenda',list:'Backlog',archived:false,has_successful_run:false,rank:1};
 const extra={id:missing,revision:3,title:'Consultas',description:'Regra atual de consultas',list:'Backlog',archived:false,has_successful_run:false,rank:0};
 const db={one:async(sql:string)=>sql.includes('FROM boards b JOIN project_environments')?{id:'board-1',title:'Projeto',project_environment_id:'gastro',project_environment_name:'Gastro',closed_at:null}:{id:'list-1'},query:async(sql:string)=>sql.includes('seed_lists')?[base,extra]:sql.includes('c.id=ANY($1::uuid[])')?[extra]:[base]};
 const access={require:async()=>undefined,boardPermission:async()=>true};
 const service=new CodexIdeService(db as never,access as never,{isEnabled:()=>true} as never,{} as never);
 try{
  const result=await service.reconcileCards(actor,{environmentId:'gastro',prompt:'Atualizar agenda e consultas'});
  assert.deepEqual(calls,['reconcile_cards','review_reconciliation','reconcile_cards','review_reconciliation']);
  assert.equal(planCalls,2);assert.equal(reviewCalls,2);assert.equal(result.candidates.length,2);assert.equal(result.context.reviewed,true);assert.equal(result.context.expanded,true);
  calls.length=0;planCalls=0;reviewCalls=0;rejectReview=true;
  await assert.rejects(()=>service.reconcileCards(actor,{environmentId:'gastro',prompt:'Atualizar agenda e consultas'}),error=>error instanceof HttpException&&error.getStatus()===409);
  assert.deepEqual(calls,['reconcile_cards','review_reconciliation']);
 }finally{
  globalThis.fetch=originalFetch;
  if(originalEnv.origin===undefined)delete process.env.ORBIT_FORGE_CODEX_ORIGIN;else process.env.ORBIT_FORGE_CODEX_ORIGIN=originalEnv.origin;
  if(originalEnv.secret===undefined)delete process.env.ORBIT_FORGE_CODEX_SECRET;else process.env.ORBIT_FORGE_CODEX_SECRET=originalEnv.secret;
  if(originalEnv.loopback===undefined)delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;else process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP=originalEnv.loopback;
 }
});
