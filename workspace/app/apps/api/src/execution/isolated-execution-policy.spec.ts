import 'reflect-metadata';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {withIsolatedExecution,currentIsolatedExecution,assertIsolatedExecutionRoot,isolatedCodexPolicy,isolatedProcessEnvironment,assertIsolatedExecutionDirectory} from './isolated-execution-policy';
import {runProjectChecks} from './project-checks';
import {PluginRegistry,filesystemPlugin} from './registries';
import {LocalCommandExecutor,SshCommandExecutor} from '../delivery/executors';
import {ExecutionInput} from './types';
import {codexExecutionArgs,codexExecutionEnvelope} from './codex-executor';

test('Codex envelope permits the validated leased root and preserves execution boundaries',()=>{
  const envelope=codexExecutionEnvelope('implement-feature',['filesystem.read','filesystem.write'],'Demand');
  assert.match(envelope,/project root validated for this run while its Orbit Core write lease is active/);
  assert.match(envelope,/restrict changes to the authorized write scope/);
  assert.match(envelope,/Never modify Git refs, the index, or worktree metadata/);
  assert.match(envelope,/Never read credentials or contact external services/);
  assert.doesNotMatch(envelope,/original checkout/);
  assert.ok(envelope.endsWith('\n\nDemand'));
});

test('Codex argv disables plugins in isolated and shared execution',()=>{
  for(const writable of [true,false]){
    const args=codexExecutionArgs(true,writable,'/checkout','/output');
    assert.deepEqual(args,['exec','--disable','multi_agent','--disable','multi_agent_v2','--disable','plugins','--ignore-user-config','--sandbox',writable?'workspace-write':'read-only','-c','approval_policy="never"','-c','mcp_servers={}','-c','sandbox_workspace_write.network_access=false','-c','sandbox_workspace_write.exclude_tmpdir_env_var=true','-c','sandbox_workspace_write.exclude_slash_tmp=true','--skip-git-repo-check','-c','mcp_servers={}','-C','/checkout','--json','--output-last-message','/output','-']);
  }
  for(const writable of [true,false]){
    assert.deepEqual(codexExecutionArgs(false,writable,'/checkout','/output'),['exec','--disable','multi_agent','--disable','multi_agent_v2','--disable','plugins','--ignore-user-config',...(writable?['--dangerously-bypass-approvals-and-sandbox']:['--sandbox','read-only','-c','approval_policy="never"']),'--skip-git-repo-check','-c','mcp_servers={}','-C','/checkout','--json','--output-last-message','/output','-']);
    assert.deepEqual(codexExecutionArgs(false,writable,'/checkout','/output','gpt-6.2-codex').slice(writable?9:12,writable?12:15),['--skip-git-repo-check','--model','gpt-6.2-codex']);
    assert.throws(()=>codexExecutionArgs(false,writable,'/checkout','/output','--bad'),/Modelo Codex inválido/);
  }
});

test('isolated host authority blocks external actions, checks and delivery before side effects',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-isolated-policy-'));
  try{
    const registry=new PluginRegistry();let effects=0;
    registry.register(filesystemPlugin());
    registry.register({id:'outside',name:'Outside',version:'1.0.0',actions:[{id:'write',name:'External write',inputSchema:{type:'object'},async execute(){effects++;return {type:'text',value:'unsafe'}}}]});
    const input:ExecutionInput={projectRoot:root,workingDirectory:root,permissions:[],userId:'fixture',runId:'fixture',cardId:'fixture',projectId:'fixture',title:'Fixture',prompt:'Fixture',action:'write',integrations:[],signal:new AbortController().signal};
    await withIsolatedExecution({runId:'fixture',queue:'card_runs',root,baseCommit:'a'.repeat(40),cardRevision:3},async()=>{
      assert.equal(currentIsolatedExecution()?.cardRevision,3);
      await assertIsolatedExecutionRoot(root);
      await assertIsolatedExecutionDirectory(root);
      await assert.rejects(()=>assertIsolatedExecutionDirectory(tmpdir()),/worktree/);
      await assert.rejects(()=>assertIsolatedExecutionRoot(tmpdir()),/worktree/);
      await assert.rejects(()=>registry.execute({plugin:'outside',action:'write'},input),/authority|autoridade|homologada/);
      await assert.rejects(()=>runProjectChecks(root,[['must-never-spawn']]),/provisionamento/);
      await assert.rejects(()=>new LocalCommandExecutor().execute({cwd:root,projectRoot:root,command:'must-never-spawn',timeoutMs:1,userId:'fixture'}),/Delivery/);
      await assert.rejects(()=>new SshCommandExecutor({} as never,{} as never).execute({cwd:root,serverId:'must-never-query',timeoutMs:1,userId:'fixture'}),/Delivery/);
    });
    assert.equal(effects,0);assert.equal(currentIsolatedExecution(),undefined);
    const policy=isolatedCodexPolicy();
    assert.equal(policy.includes('--dangerously-bypass-approvals-and-sandbox'),false);
    assert.ok(isolatedCodexPolicy(false).includes('read-only'));
    assert.equal(isolatedProcessEnvironment('/owned/home').DATABASE_URL,undefined);
    assert.equal(isolatedProcessEnvironment('/owned/home').CODEX_HOME,'/owned/home');
    assert.ok(policy.includes('workspace-write'));assert.ok(policy.includes('approval_policy="never"'));
    assert.ok(policy.includes('mcp_servers={}'));assert.ok(policy.includes('sandbox_workspace_write.network_access=false'));
  }finally{await rm(root,{recursive:true,force:true})}
});
