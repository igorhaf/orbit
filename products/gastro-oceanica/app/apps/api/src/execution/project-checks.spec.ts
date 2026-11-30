import { ForbiddenException } from '@nestjs/common';
import {EventEmitter} from 'node:events';
import {withWorkspaceWriteLease} from './workspace-coordinator';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import { canExecuteCodeLocally } from './runtime-code-policy';
import { orbitContextRuntime } from '../orbit-architecture';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runProjectChecks,validateProjectChecks} from './project-checks';
import {CodexAiService} from '../codex-ai';

test('project checks fail on failed verification and do not run later checks',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-checks-'));
  try{
    await assert.rejects(()=>runProjectChecks(root,[['node','-e','console.error("failed types");process.exit(1)'],['node','-e','require("fs").writeFileSync("later","bad")']]),/obrigatória falhou.*failed types/);
    await assert.rejects(()=>readFile(join(root,'later')));
    await runProjectChecks(root,[['node','-e','require("fs").writeFileSync("proof","passed")']]);
    assert.equal(await readFile(join(root,'proof'),'utf8'),'passed');
  }finally{await rm(root,{recursive:true,force:true})}
});
test('project checks stop a nonresponsive command',async()=>{
  await assert.rejects(()=>runProjectChecks(tmpdir(),[['node','-e','setInterval(()=>{},1000)']],50),/obrigatória falhou/);
});
test('project check configuration uses argv, with no shell interpolation',()=>{
  for(const value of ['npm run check',[[]],[['npm\nrestart']],[['npm',42]],[['/bin/sh','-c','anything']]])assert.throws(()=>validateProjectChecks(value),/Verificações do projeto inválidas/);
  assert.deepEqual(validateProjectChecks(undefined),[]);
  assert.deepEqual(validateProjectChecks([['npm','run','check']]),[['npm','run','check']]);
});

async function guarded<T>(root:string,action:()=>Promise<T>){
  let owner='';const fake={pool:{connect:async()=>Object.assign(new EventEmitter(),{query:async()=>({rows:[{locked:true}]}),release(){}})}};
  try{return await withWorkspaceWriteLease(fake,{queue:'card_ai_runs',runId:'scope-check-fixture',cardId:'fixture-card',projectId:'fixture-project',projectRoot:root},async lease=>{owner=lease.owner;return action()})}
  finally{if(owner)await rm(`/tmp/orbit-write-coordination-${process.getuid?.()}/${owner}.json`,{force:true})}
}

if (canExecuteCodeLocally(orbitContextRuntime)) {
  test('an AI success cannot bypass mandatory checks and validator writes remain preserved for review', async()=>{
    const root=await mkdtemp(join(tmpdir(),'orbit-ai-checks-'));
    try{
      const ai=new CodexAiService();
      (ai as unknown as {run:()=>Promise<string>}).run=async()=> 'AI claimed success';
      const execute=(checks:string[][])=>guarded(root,()=>ai.execute('Task',root,'fixture','medium',undefined,undefined,undefined,undefined,'bypass',[],[],checks));
      await assert.rejects(()=>execute([['node','-e','process.exit(1)']]),/obrigatória falhou/);
      await assert.rejects(()=>execute([['node','-e','require("fs").writeFileSync("unexpected","bad")']]),/autoria/);
      assert.equal(await readFile(join(root,'unexpected'),'utf8'),'bad');
    }finally{await rm(root,{recursive:true,force:true})}
  });
  test('failed verification cannot erase source changes without proven authorship', async()=>{
    for(const failInRun of [false,true]){
      const root=await mkdtemp(join(tmpdir(),'orbit-ai-rollback-'));
      try{
        await writeFile(join(root,'page.tsx'),'original layout');
        const ai=new CodexAiService();
        (ai as unknown as {run:()=>Promise<string>}).run=async()=>{
          await writeFile(join(root,'page.tsx'),'invalid replacement');
          await writeFile(join(root,'added.tsx'),'invented fields');
          if(failInRun)throw new Error('Executor failed');
          return 'AI claimed success';
        };
        await assert.rejects(()=>guarded(root,()=>ai.execute('Task',root,'fixture','medium',undefined,undefined,undefined,undefined,'bypass',[],['page.tsx','added.tsx'],[['node','-e','process.exit(1)']])),/autoria/);
        assert.equal(await readFile(join(root,'page.tsx'),'utf8'),'invalid replacement');
        assert.equal(await readFile(join(root,'added.tsx'),'utf8'),'invented fields');
      }finally{await rm(root,{recursive:true,force:true})}
    }
  });
} else if (['prod'].includes(orbitContextRuntime)) {
  for(const {label,writeScope,checks} of [
    {label:'local project checks',writeScope:undefined,checks:[['node','-e','require("fs").writeFileSync("unexpected","bad")']]},
    {label:'a writable file scope',writeScope:['page.tsx'],checks:[]},
  ]){
    test(`Workspace rejects planning requests with ${label} before running the provider`,async()=>{
      const root=await mkdtemp(join(tmpdir(),'orbit-ai-checks-'));
      try{
        await writeFile(join(root,'page.tsx'),'original layout');
        const ai=new CodexAiService();
        Object.assign(ai,{run:()=>assert.fail('Workspace started the local provider')});
        await assert.rejects(
          ()=>ai.execute('Task',root,'fixture','medium',undefined,undefined,undefined,undefined,'planning',[],writeScope,checks),
          (error: unknown) => error instanceof ForbiddenException
            && error.getStatus() === 403
            && (error.getResponse() as {code: string}).code === 'ai_code_development_unavailable',
        );
        assert.deepEqual(await readdir(root),['page.tsx']);
        assert.equal(await readFile(join(root,'page.tsx'),'utf8'),'original layout');
      }finally{await rm(root,{recursive:true,force:true})}
    });
  }
}
