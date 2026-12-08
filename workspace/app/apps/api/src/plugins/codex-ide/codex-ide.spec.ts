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
import {PromptSessionsService} from '../ai/prompt-sessions';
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
 await assert.rejects(()=>service.setAutorunPreference('a',{enabled:true}),/worker de autorun/);
 await service.setAutorunPreference('a',{enabled:false});
 assert.equal((await service.autorunPreference('a')).enabled,false);
 assert.equal((await service.autorunPreference('b')).enabled,false);
 await assert.rejects(()=>service.setAutorunPreference('a',{enabled:'true'}),/preferência/);
 await assert.rejects(()=>service.setAutorunPreference('a',{enabled:true,extra:true}),/preferência/);
 const controller=new CodexIdeController({authorize:async()=>undefined,autorunPreference:async()=>{throw new Error('unexpected access')}} as never);
 await assert.rejects(()=>controller.autorun({orbitActor:'a',headers:{'x-orbit-profile-simulation':'observer'}} as unknown as AccessRequest),{status:403});
});
test('autorun claims once and terminates a revision that is no longer eligible',async()=>{
 const statements:string[]=[];let releases=0,dispatches=0;
 const client={query:async(sql:string)=>{statements.push(sql);if(sql.includes('pg_try_advisory_lock'))return {rows:[{locked:true}]};if(sql.includes('WITH RECURSIVE'))return {rows:[{id:'q',user_id:'u',card_id:'c',card_revision:2,run_id:null}]};return {rows:[]}},release:()=>{releases++}};
 const updates:Array<unknown[]>=[];
 const db={pool:{connect:async()=>client},one:async()=>null,query:async(_sql:string,params:unknown[])=>{updates.push(params)}};
 const service=new CodexIdeService(db as never,{} as never,{} as never,{} as never,{enqueue:async()=>{dispatches++}} as never);
 await service.processAutorun();
 assert.equal(dispatches,0);assert.equal(releases,1);
 assert.match(statements.find(sql=>sql.includes('WITH RECURSIVE'))||'',/LIMIT 1 FOR UPDATE OF q SKIP LOCKED/);
 assert.equal(updates[0][2],'failed');assert.match(String(updates[0][4]),/revisão não são mais elegíveis/);
});
test('autorun queue insertion is idempotent and rejects ineligible or stale revisions',async()=>{
 const saved=new Set<string>(); let enabled=true,technical=true,current=2,archived=false;
 const db={query:async(sql:string,[card,user,revision]:[string,string,number])=>{
  assert.match(sql,/pref\.enabled/);assert.match(sql,/software-development/);assert.match(sql,/c\.card_revision=\$3/);
  assert.match(sql,/c\.archived_at IS NULL/);assert.match(sql,/ON CONFLICT\(user_id,card_id,card_revision\) DO NOTHING/);
  const key=`${user}:${card}:${revision}`;
  if(!enabled||!technical||archived||revision!==current||saved.has(key))return [];
  saved.add(key);return [{id:key}];
 }};
 const service=new PromptSessionsService(db as never,{} as never,{} as never,{} as never);
 enabled=false;assert.equal((await service.autorunCardRevision('c','u',2)).queued,false);
 enabled=true;technical=false;assert.equal((await service.autorunCardRevision('c','u',2)).queued,false);
 technical=true;archived=true;assert.equal((await service.autorunCardRevision('c','u',2)).queued,false);
 archived=false;assert.equal((await service.autorunCardRevision('c','u',1)).queued,false);
 const results=await Promise.all(Array.from({length:10},()=>service.autorunCardRevision('c','u',2)));
 assert.equal(results.filter(result=>result.queued).length,1);assert.equal(saved.size,1);
 current=3;assert.equal((await service.autorunCardRevision('c','u',2)).queued,false);
});
test('autorun queue exposes only entries in boards the actor can read',async()=>{
 const db={query:async()=>[{board_id:'allowed',id:'a'},{board_id:'denied',id:'b'}]};
 const service=new CodexIdeService(db as never,{boardPermission:async(board:string,user:string,permission:string)=>board==='allowed'&&user==='actor'&&permission==='boards.read'} as never,{} as never,{} as never);
 assert.deepEqual(await service.cardAutorunQueue('actor'),{available:false,items:[{board_id:'allowed',id:'a'}]});
 const controller=new CodexIdeController({authorize:async()=>undefined} as never);
 await assert.rejects(()=>controller.cardAutorunQueue({orbitActor:'actor',headers:{'x-orbit-profile-simulation':'observer'}} as unknown as AccessRequest),{status:403});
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
 const base={id:first,revision:1,title:'Agenda',description:'x'.repeat(5000),list:'Backlog',archived:false,has_successful_run:false,rank:1};
 const extra={id:missing,revision:3,title:'Consultas',description:'Regra atual de consultas',list:'Backlog',archived:false,has_successful_run:false,rank:0};
 const db={one:async(sql:string)=>sql.includes('FROM boards b JOIN project_environments')?{id:'board-1',title:'Projeto',project_environment_id:'gastro',project_environment_name:'Gastro',closed_at:null}:{id:'list-1'},query:async(sql:string)=>{if(sql.includes('WITH RECURSIVE eligible')){assert.doesNotMatch(sql,/count\(\*\) FROM eligible/);assert.match(sql,/to_tsvector/);assert.match(sql,/JOIN edges/);assert.match(sql,/c\.id=ANY\(\$3::uuid\[\]\)/)}return sql.includes('seed_lists')?[base,extra]:sql.includes('c.id=ANY($1::uuid[])')?[extra]:[base]}};
 const access={require:async()=>undefined,boardPermission:async()=>true};
 const service=new CodexIdeService(db as never,access as never,{isEnabled:()=>true} as never,{} as never);
 try{
  const result=await service.reconcileCards(actor,{environmentId:'gastro',prompt:'Atualizar agenda e consultas'});
  assert.deepEqual(calls,['reconcile_cards','review_reconciliation','reconcile_cards','review_reconciliation']);
  assert.equal(planCalls,2);assert.equal(reviewCalls,2);assert.equal(result.candidates.length,2);assert.equal(result.candidates[0].description.length,4000);assert.equal(result.candidates[0].descriptionTruncated,true);assert.equal(result.truncated,true);assert.equal(result.context.reviewed,true);assert.equal(result.context.expanded,true);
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

test('reconciliation seeds an explicitly quoted card title independently of lexical ranking',async()=>{
 const originalFetch=globalThis.fetch,originalEnv={origin:process.env.ORBIT_FORGE_CODEX_ORIGIN,secret:process.env.ORBIT_FORGE_CODEX_SECRET,loopback:process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP};
 process.env.ORBIT_FORGE_CODEX_ORIGIN='https://forge.test';process.env.ORBIT_FORGE_CODEX_SECRET='01234567890123456789012345678901';delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;
 let queryText='',queryParams:unknown[]=[];
 const named={id:'33333333-3333-4333-8333-333333333333',revision:4,title:'Corrigir flag incompatível do Codex CLI',description:'Ajuste do provider',list:'Concluído',archived:false,has_successful_run:true,rank:0};
 const db={one:async(sql:string)=>sql.includes('FROM boards b JOIN project_environments')?{id:'board-1',title:'Workspace',project_environment_id:'orbit',project_environment_name:'Workspace',closed_at:null}:{id:'list-1'},query:async(sql:string,params:unknown[])=>{queryText=sql;queryParams=params;return [named]}};
 const access={require:async()=>undefined,boardPermission:async()=>true};
 globalThis.fetch=async()=>new Response(JSON.stringify({summary:'Sem alterações',changes:[]}),{status:200,headers:{'content-type':'application/json'}});
 try{
  const service=new CodexIdeService(db as never,access as never,{isEnabled:()=>true} as never,{} as never);
  const result=await service.reconcileCards('actor',{environmentId:'orbit',prompt:'Valide o estado do cartão "Corrigir flag incompatível do Codex CLI"; as verificações desse código foram concluídas, apenas mantenha o conteúdo existente.'});
  assert.match(queryText,/lower\(trim\(c\.title\)\)=lower\(trim\(explicit_title\)\)/);
  assert.deepEqual(queryParams[3],['Corrigir flag incompatível do Codex CLI']);
  assert.equal(result.candidates[0]?.id,named.id);
  for(const quoted of ['“Corrigir flag incompatível do Codex CLI”','«Corrigir flag incompatível do Codex CLI»','”Corrigir flag incompatível do Codex CLI”']){
   await service.reconcileCards('actor',{environmentId:'orbit',prompt:`Verifique ${quoted}`});
   assert.deepEqual(queryParams[3],[named.title]);
  }
 }finally{
  globalThis.fetch=originalFetch;
  if(originalEnv.origin===undefined)delete process.env.ORBIT_FORGE_CODEX_ORIGIN;else process.env.ORBIT_FORGE_CODEX_ORIGIN=originalEnv.origin;
  if(originalEnv.secret===undefined)delete process.env.ORBIT_FORGE_CODEX_SECRET;else process.env.ORBIT_FORGE_CODEX_SECRET=originalEnv.secret;
  if(originalEnv.loopback===undefined)delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;else process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP=originalEnv.loopback;
 }
});
