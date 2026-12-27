// Regenerate the Workspace board links after a change to the stage layout.
// Only public project identifiers, labels and web ports belong in the browser.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {execFileSync} from 'node:child_process';
import {realpathSync,lstatSync} from 'node:fs';
import {plans,root} from './stage-layout.mjs';

const config=JSON.parse(readFileSync(join(root,'orbit.workspace.json'),'utf8'));
const stages=plans();
const catalog=loadComposition(root).components.flatMap(component=>{
  if(!component.runtime)return [];
  const runtime=config.runtimes.find(row=>row.id===component.runtime);
  const port=stage=>stages.find(row=>row.component===component.id&&row.stage===stage).webPort;
  return [{id:component.projectEnvironmentId,name:runtime.name,prod:runtime.webPort,hom:port('hom'),dev:port('dev')}];
});
const data=JSON.stringify(catalog,null,2)+'\n';
if(process.argv.includes('--write')){
  const workspace=loadComposition(root).components.find(c=>c.id==='workspace');
  const cwd=join(root,workspace.devCheckout),file='apps/web/plugins/project-boards/board-environments.json',path=join(cwd,file);
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
  if(realpathSync(path)!==path||lstatSync(path).nlink!==1||git('rev-parse','--show-toplevel')!==cwd||
    git('branch','--show-current')!==workspace.branches.dev||git('status','--porcelain','--',file))
    throw Error('review-workspace-dev-checkout');
  writeFileSync(path,data);
}else process.stdout.write(data);
