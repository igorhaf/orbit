import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ForbiddenException} from '@nestjs/common';
import {orbitContextRuntime} from '../orbit-architecture';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {PluginRegistry,filesystemPlugin} from './registries';
import {localToolsPlugin} from '../plugins/local-tools.plugin';
import type {ExecutionInput} from './types';
import {verifyLocalToolReceipt,LocalToolExecutionError,localToolFailureOutput} from './local-tool-contract';
import {withIsolatedExecution} from './isolated-execution-policy';

function registry(runtime='dev'){
 const plugins=new PluginRegistry(runtime);plugins.register(filesystemPlugin());plugins.register(localToolsPlugin);return plugins;
}
function input(root:string,permissions=['filesystem.read','process.execute']):ExecutionInput{
 return {runId:'fixture-run',cardId:'fixture-card',userId:'actor',projectId:'project',title:'Fixture',prompt:'Inspect',workingDirectory:root,projectRoot:root,permissions,action:'execute',integrations:[],signal:new AbortController().signal};
}

test('local tool broker discovers authorized actions while preserving product runtime restrictions',()=>{
 const active=registry();const tool=active.discover(['filesystem.read','process.execute']).find(plugin=>plugin.id==='local-tools');
 assert.equal(tool?.actions.length,9);assert.ok(tool?.actions.every(action=>action.outputSchema));
 assert.equal(active.discover(['filesystem.read']).find(plugin=>plugin.id==='local-tools')?.actions.length,1);
 assert.equal(registry('rumo').list().some(plugin=>plugin.id==='local-tools'),false);
});

// A forged developer registry must never override the physical host policy.
if (String(orbitContextRuntime)!=='dev') {
  test('T35 non-Forge hosts refuse local filesystem and Git even with a developer registry',async()=>{
    const broker=registry('dev');
    const scope=input(tmpdir());
    for(const request of [
      {plugin:'local-tools',action:'inspect-file',config:{path:'document.txt'}},
      {plugin:'local-tools',action:'git-status',config:{}},
    ]){
      await assert.rejects(()=>broker.execute(request,scope),error=>{
        assert.ok(error instanceof ForbiddenException);
        assert.equal(error.getStatus(),403);
        assert.equal((error.getResponse() as {code:string}).code,'local_code_execution_unavailable');
        return true;
      });
    }
  });
} else {
test('file metadata is streamed, permission-scoped and does not disclose content or reserved files',async()=>{
 const root=await mkdtemp(join(tmpdir(),'orbit-tool-file-'));
 try{
  const body=Buffer.from('Fixture private content\n'.repeat(5000));await writeFile(join(root,'document.txt'),body);await writeFile(join(root,'.env'),'fixture_value');
  const broker=registry(),scope=input(root,['filesystem.read']);
  const result=await broker.execute({plugin:'local-tools',action:'inspect-file',config:{path:'document.txt'}},scope);
  const value=verifyLocalToolReceipt(result,'inspect-file');assert.throws(()=>verifyLocalToolReceipt({...result,value:{...value,resultBytes:0}},'inspect-file'),/Recibo/);assert.equal(value.status,'completed');assert.equal(value.tool,'inspect-file');assert.equal(value.exitCode,null);
  assert.deepEqual(value.data,{path:'document.txt',bytes:body.length,sha256:createHash('sha256').update(body).digest('hex')});
  assert.doesNotMatch(JSON.stringify(result),/Fixture private content/);
  await assert.rejects(()=>broker.execute({plugin:'local-tools',action:'inspect-file',config:{path:'.env'}},scope),/reservado/);
  await assert.rejects(()=>broker.execute({plugin:'local-tools',action:'git-status',config:{}},scope),/permissão/i);
  await withIsolatedExecution({runId:'fixture-run',queue:'card_runs',root,baseCommit:'a'.repeat(40),cardRevision:1},async()=>{
   assert.ok(await broker.execute({plugin:'local-tools',action:'inspect-file',config:{path:'document.txt'}},scope));
   await assert.rejects(()=>broker.execute({plugin:'local-tools',action:'template-plan',config:{kind:'plugin',id:'example'}},input(root)),/efeitos isolados/);
  });
 }finally{await rm(root,{recursive:true,force:true})}
});

test('Git inspection uses fixed commands, preserves the working tree and refuses a foreign CLI root',async()=>{
 const root=await mkdtemp(join(tmpdir(),'orbit-tool-git-'));
 try{
  const git=(args:string[])=>execFileSync('/usr/bin/git',args,{cwd:root,encoding:'utf8'});
  git(['init','-q']);git(['config','user.email','fixture@example.invalid']);git(['config','user.name','Fixture']);await writeFile(join(root,'document.txt'),'initial\n');git(['add','document.txt']);git(['commit','-qm','fixture']);await writeFile(join(root,'document.txt'),'modified\n');
  const before=git(['status','--porcelain']);const broker=registry(),scope=input(root);
  const status=await broker.execute({plugin:'local-tools',action:'git-status',config:{}},scope);assert.match(JSON.stringify(status),/document\.txt/);assert.equal(verifyLocalToolReceipt(status,'git-status').exitCode,0);
  const receipt=verifyLocalToolReceipt(status,'git-status');if(receipt.resources){assert.ok(receipt.resources.peakRssKiB>0);assert.equal(receipt.resources.source,'linux-command-rusage');assert.throws(()=>verifyLocalToolReceipt({...status,value:{...receipt,resources:{...receipt.resources,secret:'private'}}},'git-status'),/Recibo/);}
  const diff=await broker.execute({plugin:'local-tools',action:'git-diff-summary',config:{}},scope);assert.match(JSON.stringify(diff),/document\.txt/);
  assert.equal(git(['status','--porcelain']),before);
  await assert.rejects(()=>broker.execute({plugin:'local-tools',action:'dependency-inventory',config:{path:'document.txt'}},scope),error=>{assert.ok(error instanceof LocalToolExecutionError);assert.match(error.message,/monorepo autorizado/);assert.equal(localToolFailureOutput(error)?.outputs[0].value.status,'failed');assert.equal(error.receipt.resultBytes,0);return true;});
 }finally{await rm(root,{recursive:true,force:true})}
});
}
