import test from 'node:test';
import assert from 'node:assert/strict';
import {ForbiddenException} from '@nestjs/common';
import {mkdtemp,writeFile,chmod,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {CodexTransport} from './transport';
import {CodexIdeService,permissionPolicy} from './codex-ide.controller';
import {canUseAiCodeDevelopment} from '../../execution/runtime-code-policy';
import {orbitContextRuntime} from '../../orbit-architecture';
import {applyReversePatch} from './undo';
import {codexIdePlugin} from './codex-ide.plugin';
import {PluginRegistry} from '../../execution/registries';
test('plugin availability follows the AI dependency and guards all its routes',()=>{const r=new PluginRegistry('prod');r.register({id:'ai',name:'AI',version:'1.0.0'});r.register(codexIdePlugin);assert.equal(r.isEnabled('codex-ide'),true);assert.equal(r.routePlugin('/codex-ide/sessions'),'codex-ide');r.setEnabled('ai',false);assert.equal(r.isEnabled('codex-ide'),false);assert.equal(permissionPolicy('ask').sandbox,'read-only');assert.equal(permissionPolicy('workspace').sandbox,'workspace-write');assert.equal(permissionPolicy('full').approvalPolicy,'never');assert.throws(()=>permissionPolicy('invalid'))});
test('Codex IDE authorization fails before access or registry calls in product runtimes',async t=>{
 if(canUseAiCodeDevelopment(orbitContextRuntime)){t.skip('Engineering runtimes may use Codex IDE.');return}
 const calls:string[]=[];
 const service=new CodexIdeService({one:async()=>{calls.push('db');return null}} as never,{require:async()=>{calls.push('permission')}} as never,{isEnabled:()=>{calls.push('registry');return true}} as never,{} as never);
 try{await assert.rejects(()=>service.authorize('user-1'),error=>error instanceof ForbiddenException&&error.getStatus()===403);assert.deepEqual(calls,[])}finally{await service.onModuleDestroy()}
});
test('ownership rejects another users thread before contacting a runtime',async()=>{const db={one:async()=>({sessions:{}})};const service=new CodexIdeService(db as never,{} as never,{isEnabled:()=>true} as never,{} as never);try{await assert.rejects(()=>service.owner('user-b','thread-user-a'),/Conversa não encontrada/)}finally{await service.onModuleDestroy()}});
test('stdio transport routes concurrent responses, approval requests and process failure',async()=>{const dir=await mkdtemp(join(tmpdir(),'orbit-ide-rpc-'));const executable=join(dir,'codex');await writeFile(executable,`#!/usr/bin/env node\nconst {createInterface}=require('readline');createInterface({input:process.stdin}).on('line',line=>{const e=JSON.parse(line);if(e.method==='quit')process.exit();if(e.id!==undefined)process.stdout.write(JSON.stringify({id:e.id,result:{method:e.method}})+'\\n');if(e.method==='approval')process.stdout.write(JSON.stringify({id:99,method:'item/commandExecution/requestApproval',params:{threadId:'thread-a'}})+'\\n')});`);await chmod(executable,0o700);const events:unknown[]=[];const rpc=new CodexTransport(dir,event=>events.push(event),executable);try{await rpc.initialize();const results=await Promise.all([rpc.call('one'),rpc.call('two')]);assert.equal(results[0].method,'one');assert.equal(results[1].method,'two');await rpc.call('approval');await new Promise(resolve=>setTimeout(resolve,20));assert.equal(events.length,1);await assert.rejects(()=>rpc.call('quit'),/encerrada/)}finally{rpc.close();await rm(dir,{recursive:true,force:true})}});
test('undo preserves unrelated changes and refuses a conflicting later edit',async()=>{const root=await mkdtemp(join(tmpdir(),'orbit-ide-undo-'));try{execFileSync('git',['init','-q',root]);await writeFile(join(root,'a.txt'),'before\n');execFileSync('git',['add','.'],{cwd:root});await writeFile(join(root,'a.txt'),'after\n');const diff=execFileSync('git',['diff'],{cwd:root,encoding:'utf8'});await writeFile(join(root,'unrelated.txt'),'keep me\n');await applyReversePatch(root,diff,true);await applyReversePatch(root,diff);assert.equal(execFileSync('cat',['a.txt'],{cwd:root,encoding:'utf8'}),'before\n');assert.equal(execFileSync('cat',['unrelated.txt'],{cwd:root,encoding:'utf8'}),'keep me\n');await writeFile(join(root,'a.txt'),'later\n');await assert.rejects(()=>applyReversePatch(root,diff,true),/conflito/);assert.equal(execFileSync('cat',['a.txt'],{cwd:root,encoding:'utf8'}),'later\n')}finally{await rm(root,{recursive:true,force:true})}});
