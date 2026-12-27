import {forgePackage,coreSource} from '../tools/orbit/host-sources.mjs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {realpathSync} from 'node:fs';
import {cleanEnv,requireState} from '../tools/orbit/generation-baseline.mjs';

// Load the same canonical coordinator and guardian used by the Forge queues.
// No runtime or product database is started by Control.
const {require:load}=createRequire(forgePackage)('tsx/cjs/api');
const core=name=>load(join(coreSource,'execution',name+'.ts'),import.meta.url);
const {withWorkspaceWriteLease,assertWorkspaceWriteCoverage}=core('workspace-coordinator');
const {runManagedProcess}=core('managed-process');

export function withPromotionLease(options,callback){
  return withRepositoryLease(options,'control_promotions',options.component.homCheckout,callback);
}

export function withGoalLease(options,callback){
  return withRepositoryLease(options,'goal_branches',options.component.devCheckout,callback);
}

function withRepositoryLease({root,component,repo,operation,mountedProduction=false,pool,signal},queue,mount,callback){
  const checkout=join(root,mount);
  requireState(realpathSync(checkout)===checkout&&realpathSync(repo)===repo,'invalid-promotion-root');
  // The global matrix must stay stable during the transition. Protect the
  // supervisor tree (including all DEV/HOM mounts) and this external common-dir.
  const request={queue,runId:operation,cardId:null,projectId:component.id,
    projectRoot:root,workingDirectory:checkout,signal};
  return withWorkspaceWriteLease({pool},request,async lease=>{
    const active=async()=>{
      await lease.assertActive();
      for(const path of [root,checkout,repo])await assertWorkspaceWriteCoverage(path);
    };
    await active();
    async function mutate(cwd,args){
      requireState(cwd===repo||queue==='control_promotions'&&
        (cwd===checkout||(mountedProduction&&cwd===join(root,component.checkout))),'unbound-mutation');
      await active();
      await assertWorkspaceWriteCoverage(cwd);
      const result=await runManagedProcess('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false',
        '-c','core.untrackedCache=false','-c','gc.auto=0','-c','maintenance.auto=false','-c','submodule.recurse=false',...args],
        {cwd,env:cleanEnv,signal:lease.signal,timeoutMs:30000,maxOutputBytes:4096});
      await active();
      requireState(result.code===0&&!result.signal,queue==='goal_branches'?'goal-worktree-failed':'promotion-mutation-failed');
    }
    return callback({assertActive:active,mutate});
  });
}
