// Static, display-only observations. No source names, host paths or personal
// data leave Control. A listening port alone cannot attest an artifact.
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {readFileSync} from 'node:fs';
import {stagePlans} from './stage-layout.mjs';
import {stableRoots} from '../tools/orbit/stable-sources.mjs';

const stages=['dev','hom','prod'];
function webPorts(){
  try{
    const rows=execFileSync('/usr/bin/ss',['-H','-ltn'],{encoding:'utf8',timeout:1800,stdio:'pipe'}).trim().split('\n');
    return new Set(rows.flatMap(row=>{
      const address=row.trim().split(/\s+/)[3];
      const match=/^(?:127\.0\.0\.1|0\.0\.0\.0|\*|\[::\]):(\d+)$/.exec(address);
      return match?[Number(match[1])]:[];
    }));
  }catch{return null}
}

function changedFiles(repo,from,to){
  if(from===to)return 0;
  const bytes=execFileSync('/usr/bin/git',['diff','--no-ext-diff','--no-textconv','--name-only','-z','--no-renames',from,to,'--'],
    {cwd:repo,stdio:'pipe',timeout:5000,maxBuffer:4194304,env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1'}});
  return bytes.reduce((n,byte)=>n+Number(byte===0),0);
}

export function stageVersions(root,storage,composition,matrix,observation){
  const ports=webPorts();
  const config=JSON.parse(readFileSync(join(root,'orbit.workspace.json'),'utf8'));
  const {runtimes}=config;
  const slots=stagePlans(composition,runtimes,matrix,stableRoots(config));
  const confirmed=observation?.release?.status==='resolved'&&Date.now()<observation.release.expires&&
    observation.release.baseline===matrix[0].commit;
  const products=composition.components.map(c=>{
    const base=runtimes.find(r=>r.id===c.runtime)?.webPort;
    const refs=stages.map(stage=>matrix.find(row=>row.component===c.id&&row.stage===stage));
    const versions=refs.map(({stage,branch,commit},i)=>{
      const port=stage==='prod'?base:slots.find(row=>row.component===c.id&&row.stage===stage)?.webPort;
      const files=i===0?null:changedFiles(join(storage,c.id+'.git'),refs[i-1].commit,commit);
      const running=stage==='prod'&&confirmed&&c.id!=='core'?
        observation.release.scopes.find(row=>row.id===c.id)?.commit??null:null;
      return {stage,branch,commit,files,running,webListening:ports&&port?ports.has(port):null};
    });
    return {id:c.id,environment:c.projectEnvironmentId,versions};
  });
  return {schema:1,supervisor:matrix[0].commit,mode:observation?.mode??'unknown',products};
}

export function checkSnapshot(matrix,after){
  if(!isDeepStrictEqual(matrix,after))throw Error('stage-version-drift');
}
