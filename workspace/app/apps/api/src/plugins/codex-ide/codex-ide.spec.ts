import test from 'node:test';
import assert from 'node:assert/strict';
import {ForbiddenException} from '@nestjs/common';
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
