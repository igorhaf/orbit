import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { chmod, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CodexAiService, codexErrorMessage } from './codex-ai';
import { PromptSessionsService } from './prompt-sessions';
import { orbitArchitecturePrompt, orbitContextRuntime } from './orbit-architecture';
import { canExecuteCodeLocally } from './execution/runtime-code-policy';
import { withWorkspaceWriteLease } from './execution/workspace-coordinator';

function codexServiceAt(home:string){
  const service=new CodexAiService();
  Object.assign(service,{codexHome:async()=>home});
  return service;
}

async function guardedCodex<T>(directory:string,action:()=>Promise<T>):Promise<T>{
  let owner='';
  const db={pool:{connect:async()=>Object.assign(new EventEmitter(),{
    query:async()=>({rows:[{locked:true}]}),
    release(){},
  })}};
  try{
    return await withWorkspaceWriteLease(db,{queue:'card_ai_runs',runId:'pending-fixes-codex-fixture',cardId:'fixture-card',projectId:'fixture-project',projectRoot:directory},async lease=>{
      owner=lease.owner;
      return action();
    });
  }finally{
    if(owner)await rm(`/tmp/orbit-write-coordination-${process.getuid?.()}/${owner}.json`,{force:true});
  }
}

function errorChain(error:unknown){
  const messages:string[]=[];
  let current=error;
  while(current instanceof Error){
    messages.push(current.message);
    current=(current as Error&{cause?:unknown}).cause;
  }
  return messages.join('\n');
}

test('Codex errors distinguish account quota, context tokens and timeouts',()=>{
  assert.match(codexErrorMessage('You have exceeded your current quota: insufficient_quota'),/limite de uso ou de tokens/);
  assert.match(codexErrorMessage('maximum context length and too many tokens'),/limite de tokens do modelo/);
  assert.equal(codexErrorMessage('A resposta do Codex excedeu o tempo limite.'),'A resposta do Codex excedeu o tempo limite.');
});

test('Codex errors explain authentication, unavailable models and CLI incompatibility',()=>{
  assert.match(codexErrorMessage('Error: not logged in; run codex login'),/codex login/);
  assert.match(codexErrorMessage('model_not_found: gpt-6-luna'),/Escolha outro modelo/);
  assert.match(codexErrorMessage('unknown argument --new-option'),/Atualize o Codex CLI/);
});

test('Codex receives long prompts through stdin instead of process arguments',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'orbit-codex-test-'));
  const executable=join(directory,'fake-codex.mjs');
  const previousBin=process.env.CODEX_BIN;
  const prompt='context '.repeat(20_000);
  try{
    await writeFile(executable,`#!/usr/bin/env node\nimport {writeFile} from 'node:fs/promises';\nconst args=process.argv.slice(2);\nconst output=args[args.indexOf('--output-last-message')+1];\nif(args.at(-1)!=='-'||args.includes('--dangerously-bypass-approvals-and-sandbox')||args[args.indexOf('--sandbox')+1]!=='read-only')process.exit(2);\nlet prompt='';for await(const chunk of process.stdin)prompt+=chunk;\nawait writeFile(output,String(prompt.length));\n`);
    await chmod(executable,0o755);
    process.env.CODEX_BIN=executable;
    assert.match(orbitArchitecturePrompt,/Delegação em demandas Orbit é opcional/);
    assert.match(orbitArchitecturePrompt,/respeite context\.write_scope/);
    assert.equal(await codexServiceAt(directory).complete(prompt,'gpt-6-luna','high'),String(`${orbitArchitecturePrompt}\n\n${prompt}`.length));
  }finally{
    if(previousBin===undefined)delete process.env.CODEX_BIN;else process.env.CODEX_BIN=previousBin;
    await rm(directory,{recursive:true,force:true});
  }
});

test('Codex kills a silent process after the inactivity deadline',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'orbit-codex-idle-'));
  const executable=join(directory,'silent-codex.mjs');
  const previous={bin:process.env.CODEX_BIN,idle:process.env.CODEX_AI_TIMEOUT_MS,max:process.env.CODEX_AI_MAX_RUNTIME_MS};
  try{
    await writeFile(executable,`#!/usr/bin/env node\nawait new Promise(resolve=>setTimeout(resolve,5000));\n`);
    await chmod(executable,0o755);
    process.env.CODEX_BIN=executable;process.env.CODEX_AI_TIMEOUT_MS='120';process.env.CODEX_AI_MAX_RUNTIME_MS='2000';
    await assert.rejects(()=>codexServiceAt(directory).complete('travou','gpt-6-luna','low'),/inatividade/);
  }finally{
    if(previous.bin===undefined)delete process.env.CODEX_BIN;else process.env.CODEX_BIN=previous.bin;
    if(previous.idle===undefined)delete process.env.CODEX_AI_TIMEOUT_MS;else process.env.CODEX_AI_TIMEOUT_MS=previous.idle;
    if(previous.max===undefined)delete process.env.CODEX_AI_MAX_RUNTIME_MS;else process.env.CODEX_AI_MAX_RUNTIME_MS=previous.max;
    await rm(directory,{recursive:true,force:true});
  }
});

if (canExecuteCodeLocally(orbitContextRuntime)) {
  test('Codex enforces an absolute deadline even when a process keeps producing output',async()=>{
    const directory=await mkdtemp(join(tmpdir(),'orbit-codex-deadline-'));
    const executable=join(directory,'chatty-codex.mjs');
    const previous={bin:process.env.CODEX_BIN,idle:process.env.CODEX_AI_TIMEOUT_MS,max:process.env.CODEX_AI_MAX_RUNTIME_MS};
    try{
      await writeFile(executable,`#!/usr/bin/env node\nsetInterval(()=>process.stdout.write('still alive\\n'),15);\n`);
      await chmod(executable,0o755);
      process.env.CODEX_BIN=executable;process.env.CODEX_AI_TIMEOUT_MS='500';process.env.CODEX_AI_MAX_RUNTIME_MS='160';
      await assert.rejects(()=>guardedCodex(directory,()=>codexServiceAt(directory).execute('travou',directory,'gpt-6-luna','low',()=>undefined)),error=>/tempo máximo/.test(errorChain(error)));
    }finally{
      if(previous.bin===undefined)delete process.env.CODEX_BIN;else process.env.CODEX_BIN=previous.bin;
      if(previous.idle===undefined)delete process.env.CODEX_AI_TIMEOUT_MS;else process.env.CODEX_AI_TIMEOUT_MS=previous.idle;
      if(previous.max===undefined)delete process.env.CODEX_AI_MAX_RUNTIME_MS;else process.env.CODEX_AI_MAX_RUNTIME_MS=previous.max;
      await rm(directory,{recursive:true,force:true});
    }
  });

  test('Codex stops promptly when the run is no longer owned by its worker',async()=>{
    const directory=await mkdtemp(join(tmpdir(),'orbit-codex-orphan-'));
    const executable=join(directory,'orphan-codex.mjs');
    const previous={bin:process.env.CODEX_BIN,idle:process.env.CODEX_AI_TIMEOUT_MS,max:process.env.CODEX_AI_MAX_RUNTIME_MS,heartbeat:process.env.CODEX_AI_HEARTBEAT_INTERVAL_MS};
    try{
      await writeFile(executable,`#!/usr/bin/env node\nsetInterval(()=>process.stdout.write('still alive\\n'),15);\n`);
      await chmod(executable,0o755);
      process.env.CODEX_BIN=executable;process.env.CODEX_AI_TIMEOUT_MS='1000';process.env.CODEX_AI_MAX_RUNTIME_MS='2000';process.env.CODEX_AI_HEARTBEAT_INTERVAL_MS='100';
      await assert.rejects(()=>guardedCodex(directory,()=>codexServiceAt(directory).execute('órfão',directory,'gpt-6-luna','low',()=>undefined,null,undefined,()=>false)),error=>/não está mais ativa/.test(errorChain(error)));
    }finally{
      if(previous.bin===undefined)delete process.env.CODEX_BIN;else process.env.CODEX_BIN=previous.bin;
      if(previous.idle===undefined)delete process.env.CODEX_AI_TIMEOUT_MS;else process.env.CODEX_AI_TIMEOUT_MS=previous.idle;
      if(previous.max===undefined)delete process.env.CODEX_AI_MAX_RUNTIME_MS;else process.env.CODEX_AI_MAX_RUNTIME_MS=previous.max;
      if(previous.heartbeat===undefined)delete process.env.CODEX_AI_HEARTBEAT_INTERVAL_MS;else process.env.CODEX_AI_HEARTBEAT_INTERVAL_MS=previous.heartbeat;
      await rm(directory,{recursive:true,force:true});
    }
  });
} else if (['prod'].includes(orbitContextRuntime)) {
  test('Workspace rejects mutable Codex execution before starting a local process',async()=>{
    const directory=await mkdtemp(join(tmpdir(),'orbit-codex-denied-'));
    try{
      const service=new CodexAiService();
      Object.assign(service,{run:()=>assert.fail('Workspace started the local provider')});
      await assert.rejects(
        ()=>service.execute('Task',directory,'gpt-6-luna','low'),
        {status:403,message:/não gera nem altera código/},
      );
      assert.deepEqual(await readdir(directory),[]);
    }finally{await rm(directory,{recursive:true,force:true})}
  });

  test('Workspace rejects mutable Codex execution before the worker heartbeat starts',async()=>{
    const directory=await mkdtemp(join(tmpdir(),'orbit-codex-heartbeat-denied-'));
    try{
      const service=new CodexAiService();
      Object.assign(service,{run:()=>assert.fail('Workspace started the local provider')});
      const heartbeat=()=>assert.fail('Workspace started the worker heartbeat');
      await assert.rejects(
        ()=>service.execute('Task',directory,'gpt-6-luna','low',undefined,null,undefined,heartbeat),
        {status:403,message:/não gera nem altera código/},
      );
      assert.deepEqual(await readdir(directory),[]);
    }finally{await rm(directory,{recursive:true,force:true})}
  });
}

test('project creation reports a duplicate path instead of an internal error',async()=>{
  const service=new PromptSessionsService({one:async()=>null} as never,{} as never,{} as never,{} as never);
  await assert.rejects(
    ()=>service.createProject('user-1',{name:'Duplicate',local_path:'/tmp'}),
    (error:unknown)=>{const detail=error as {status?:number;response?:{message?:string}};return detail.status===409&&String(detail.response?.message).includes('já está cadastrada');},
  );
});

test('card prompt settings inherit the board default project',async()=>{
  const db={one:async(sql:string)=>sql.includes('SELECT c.id')?{id:'card-1',title:'Card',description:'',ai_project_id:null,ai_model:null,ai_effort:null,ai_default_project_id:'project-1',ai_default_model:'gpt-6-luna',ai_default_effort:'high'}:null};
  const service=new PromptSessionsService(db as never,{cardBoard:async()=> 'board-1'} as never,{} as never,{} as never);
  assert.deepEqual(await service.settingsForCard('card-1','user-1'),{projectId:'project-1',model:'gpt-6-luna',effort:'high'});
});

test('mounted project paths remain executable without mapping the container prefix twice',async()=>{
  const previousHostRoot=process.env.ORBIT_HOST_PROJECTS_ROOT;
  const previousContainerRoot=process.env.ORBIT_CONTAINER_PROJECTS_ROOT;
  const directory=await mkdtemp(join(process.cwd(),'.orbit-project-path-'));
  const service=new PromptSessionsService({} as never,{} as never,{} as never,{} as never);
  const paths=service as unknown as {projectPathToContainer:(value:string)=>string;localPath:(value:string)=>Promise<string>};
  try{
    process.env.ORBIT_HOST_PROJECTS_ROOT='/';
    process.env.ORBIT_CONTAINER_PROJECTS_ROOT='/host-filesystem';
    assert.equal(paths.projectPathToContainer('/home/projects/site'),'/host-filesystem/home/projects/site');
    assert.equal(paths.projectPathToContainer('/host-filesystem/home/projects/site'),'/host-filesystem/home/projects/site');
    assert.equal(paths.projectPathToContainer('/host-filesystem-other/site'),'/host-filesystem/host-filesystem-other/site');
    process.env.ORBIT_CONTAINER_PROJECTS_ROOT=process.cwd();
    assert.equal(await paths.localPath(directory),directory);
    process.env.ORBIT_HOST_PROJECTS_ROOT='/home/projects';
    process.env.ORBIT_CONTAINER_PROJECTS_ROOT='/mounted/projects';
    assert.equal(paths.projectPathToContainer('/home/projects/site'),'/mounted/projects/site');
    assert.equal(paths.projectPathToContainer('/mounted/projects/site'),'/mounted/projects/site');
    assert.equal(paths.projectPathToContainer('/other/site'),'/other/site');
  }finally{
    if(previousHostRoot===undefined)delete process.env.ORBIT_HOST_PROJECTS_ROOT;else process.env.ORBIT_HOST_PROJECTS_ROOT=previousHostRoot;
    if(previousContainerRoot===undefined)delete process.env.ORBIT_CONTAINER_PROJECTS_ROOT;else process.env.ORBIT_CONTAINER_PROJECTS_ROOT=previousContainerRoot;
    await rm(directory,{recursive:true,force:true});
  }
});
