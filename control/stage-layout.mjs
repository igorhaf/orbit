import {originalRoots,stableRoots} from '../tools/orbit/stable-sources.mjs';
// Git stages and the legacy runtime identifiers are independent. In particular,
// the stable Forge runtime is called "dev", even for the Forge HOM checkout.
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {readFileSync,lstatSync,realpathSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {repositoryMatrix,layout} from './inventory.mjs';

export const root=resolve(import.meta.dirname,'..');
export const stageBase=resolve(root,'../orbit-stages');
export function check(ok,message){if(!ok)throw Error(message);}
export function privateDirectory(path){
  const info=lstatSync(path);
  check(info.isDirectory()&&realpathSync(path)===path&&info.uid===process.getuid()&&!(info.mode&0o077),'unsafe-stage-directory');
}
export function stagePlans(composition,runtimes,matrix,roots=originalRoots){
  const ports=new Set();
  function reserve(value){
    check(Number.isInteger(value)&&value>1023&&value<=65535&&!ports.has(value),'conflicting-stage-port');
    ports.add(value);
    return value;
  }
  for(const r of runtimes){reserve(r.webPort);reserve(r.apiPort);}
  const result=[],ids=new Set();
  for(const c of composition.components){
    if(c.id==='core'){
      check(c.runtime===null&&c.kind==='validation-source','core-cannot-run');
      continue;
    }
    const expected={workspace:'prod',forge:'dev',rumo:'rumo','gastro-oceanica':'gastro-oceanica'}[c.id];
    const r=runtimes.find(item=>item.id===c.runtime);
    check(expected&&r&&r.id===expected&&!ids.has(r.id),'invalid-stage-runtime');
    ids.add(r.id);
    const suffix=['workspace','forge'].includes(c.id)?'':'/app';
    check(c.sourceRoots.length===1&&c.sourceRoots[0]===originalRoots[c.id]&&r.app===roots[c.id]+suffix,'runtime-path-drift');
    for(const [stage,offset] of [['dev',10000],['hom',20000]]){
      const ref=matrix.find(row=>row.component===c.id&&row.stage===stage);
      const checkout='products/'+stage+'/'+c.id;
      check(ref&&ref.branch===c.branches[stage]&&checkout===c[stage+'Checkout'],'stage-ref-drift');
      const slot=c.id+'-'+stage;
      const name=slot.replaceAll('-','_');
      result.push({component:c.id,stage,slot,runtime:r.id,branch:ref.branch,commit:ref.commit,tree:ref.tree,
        app:checkout+suffix,webPort:reserve(r.webPort+offset),apiPort:reserve(r.apiPort+offset),
        pgPort:reserve(r.apiPort+offset+1000),database:'orbita_'+name,role:'app_'+name,
        namespace:stage==='dev'?'DEV':'HOMOLOG'});
    }
  }
  check(result.length===8,'incomplete-runtime-matrix');
  return result;
}
export function plans(matrix=repositoryMatrix(root)){
  const {composition}=layout(root);
  const config=JSON.parse(readFileSync(join(root,'orbit.workspace.json')));
  return stagePlans(composition,config.runtimes,matrix,stableRoots(config));
}
export function inspectStage(plan,base=stageBase){
  const home=join(base,plan.slot);
  if(!lstatSync(base,{throwIfNoEntry:false}))return requiresCatalogMigration(plan)?'migration-required':'absent';
  try{
    privateDirectory(base);
    if(!lstatSync(home,{throwIfNoEntry:false}))return requiresCatalogMigration(plan)?'migration-required':'absent';
    for(const part of ['','pgdata','socket','data','backups','home','tmp'])privateDirectory(join(home,part));
    const file=join(home,'receipt.json'),info=lstatSync(file);
    check(info.isFile()&&info.nlink===1&&info.uid===process.getuid()&&!(info.mode&0o277),'unsafe-stage-receipt');
    const receipt=JSON.parse(readFileSync(file));
    if(!isDeepStrictEqual(plan,receipt.plan))return 'stale';
    if(lstatSync(join(home,'pgdata/postmaster.pid'),{throwIfNoEntry:false}))return 'in-use';
    return receipt.schema==='orbit.native-stage/1'&&receipt.isolationVerified===true?'prepared':'unverified';
  }catch{return 'unverified';}
}

// Both original Workspace refs have this exact pre-fix SQL tree. It cannot
// satisfy 349 on an empty database after 246 removes boardless projects.
export function requiresCatalogMigration(plan){
  if(plan.component!=='workspace')return false;
  check(/^[a-f0-9]{40}$/.test(plan.commit),'invalid-stage-commit');
  const tree=execFileSync('/usr/bin/git',['rev-parse','--verify',plan.commit+':apps/api/sql'],{
    cwd:resolve(root,'../orbit-repositories/workspace.git'),stdio:'pipe',encoding:'utf8',timeout:4000,
    env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1'}}).trim();
  return tree==='a0b5a5acf343c1eea0dd802fb8c8d7c589287060';
}

// Construct host inputs without inheriting the stable host's configuration.
// Application keys and service activation are separate operator actions.
export function stageEnvironment(plan,kind,base=stageBase){
  check(['web','api'].includes(kind)&&plan.stage!=='prod'&&['dev','hom'].includes(plan.stage)&&
    ['workspace','forge','rumo','gastro-oceanica'].includes(plan.component)&&plan.slot===plan.component+'-'+plan.stage,'invalid-stage');
  const home=join(base,plan.slot),origin='http://127.0.0.1:'+plan.apiPort;
  const shared={PATH:'/usr/bin:/bin',HOME:join(home,'home'),TMPDIR:join(home,'tmp'),ORBIT_ROOT_DIR:join(home,'data'),
    NODE_ENV:'development',ORBIT_ENV:'development',DOTENV_CONFIG_PATH:'/dev/null',ORBIT_ALLOW_EXTERNAL_AUTOMATION:'false',
    ORBIT_PRODUCT_REPOSITORY_DISPATCH:'disabled',ORBIT_STAGE:plan.stage};
  if(kind==='web')return {...shared,WEB_HOSTNAME:'127.0.0.1',PORT:String(plan.webPort),API_URL:origin,
    ORBIT_API_PROXY_URL:origin,ORBIT_NEXT_DIST_DIR:'.next-'+plan.slot,NEXT_TELEMETRY_DISABLED:'1'};
  const socket=encodeURIComponent(join(home,'socket'));
  return {...shared,API_HOST:'127.0.0.1',API_PORT:String(plan.apiPort),WEB_ORIGIN:'http://localhost:'+plan.webPort,
    WEB_LOCAL_ORIGIN:'http://127.0.0.1:'+plan.webPort,ORBIT_BACKUP_DIR:join(home,'backups'),
    ...(plan.component==='workspace'?{
      ORBIT_COMPATIBILITY_REPORT:join(shared.ORBIT_ROOT_DIR,'workspace/data/config/runtime-compatibility.json'),
      ORBIT_PLATFORM_MAINTENANCE_FILE:join(shared.ORBIT_ROOT_DIR,'workspace/data/config/.platform-maintenance.json')
    }:{}),
    DATABASE_URL:'postgresql://'+plan.role+'@localhost:'+plan.pgPort+'/'+plan.database+'?host='+socket,
    ...(['rumo','gastro-oceanica'].includes(plan.component)?{ORBIT_PRODUCT:plan.component}:{})};
}
