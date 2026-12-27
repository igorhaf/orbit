// Regenerate the Workspace board links after a change to the stage layout.
// Only public project identifiers, labels and web ports belong in the browser.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {stableRoots} from '../tools/orbit/stable-sources.mjs';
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
  const path=join(root,stableRoots(config).workspace,'apps/web/plugins/project-boards/board-environments.json');
  writeFileSync(path,data);
}else process.stdout.write(data);
