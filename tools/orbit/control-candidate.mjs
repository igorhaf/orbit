// A portable, non-operational receipt of the independent G02 repository.
// Only temp directories are materialized. No stable installations or checkout
// paths are selected from argv, a receipt body, or the Workspace.
import {createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,lstatSync,readdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {checkIntegrity} from './control-registry.mjs';

const folder=join(import.meta.dirname,'control');
const patch=join(folder,'orbit-control.patch');
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
export function candidate(scope){
  const descriptor=checkIntegrity();
  const home=mkdtempSync(join(tmpdir(),'orbit-control-lab-'));
  scope.after(()=>rmSync(home,{recursive:true,force:true}));
  execFileSync('git',['apply','--whitespace=error',patch],{cwd:home,env:{HOME:home,PATH:'/usr/bin:/bin',
    GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CEILING_DIRECTORIES:home},timeout:5000,stdio:'pipe'});
  const names=readdirSync(home).sort();
  if(names.join('|')!==Object.keys(descriptor.files).sort().join('|') ||
    names.some(name=>!lstatSync(join(home,name)).isFile()||sha(join(home,name))!==descriptor.files[name]))
    throw Error('CONTROL source receipt mismatch');
  return home;
}
if(process.argv[1]===import.meta.filename){
  const [stage,...extra]=process.argv.slice(2);
  if(extra.length || !['test','laboratory','dev','homolog'].includes(stage))
    throw new Error('Use control-candidate.mjs test|laboratory|dev|homolog');
  const after=[];
  const root=candidate({after:callback=>after.push(callback)});
  try{
    const args=stage==='test'?['--test','--test-concurrency=1','--test-reporter=tap','control.test.mjs']:['service.mjs',stage];
    const child=spawn(process.execPath,['--max-old-space-size=230',...args],
      {cwd:root,env:{PATH:'/usr/bin:/bin',TZ:'UTC',LANG:'C.UTF-8'},stdio:'inherit'});
    const close=()=>child.kill('SIGTERM');
    process.once('SIGINT',close);
    process.once('SIGTERM',close);
    process.exitCode=await new Promise((ok,fail)=>{
      child.once('error',fail);
      child.once('exit',(code,signal)=>ok(code??(signal?'1':0)));
    });
  }finally{for(const fn of after)fn();}
}
