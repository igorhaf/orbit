// This adapter is private to the fixed G10 corpus. No app, service, DSN or
// command line can be selected by the CLI caller.
import {execFileSync} from 'node:child_process';
import {expansion} from './evolution-engineering.mjs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {readFileSync,mkdirSync} from 'node:fs';
import {pg16TestBin} from './pg16-test-bin.mjs';
import {head,dirty,cleanEnv,requireState,fingerprint,stamp} from './generation-baseline.mjs';
import {readState,persist} from './generation-store.mjs';
import {loadWorkspaceConfig} from './workspace-config.mjs';

const require=createRequire(new URL('../../forge/app/package.json',import.meta.url));
const ts=require('typescript');
const hosts={dev:'forge',prod:'workspace'};
const probes=String.raw`
const fs=require('node:fs'),files=JSON.parse(fs.readFileSync(0,'utf8')),id=process.argv[1];
for(const [path,body] of Object.entries(files)){
  if(!/^(dev|prod)\/(domain\/card-revision|(dev|prod)-(entry|generation))\.js$/.test(path))throw Error('unexpected-module');
  fs.mkdirSync(require('node:path').dirname(path),{recursive:true});
  if(!fs.existsSync(path))fs.writeFileSync(path,body,{flag:'wx'});
  if(fs.readFileSync(path,'utf8')!==body)throw Error('installed-module-drift');
}
process.stdout.write(JSON.stringify(require('./'+id+'/'+id+'-entry.js').readiness()));
`;

export function buildFixture(root,version){
  requireState(!dirty(root),'uncommitted-artifact');
  const modules={},consumerChecks={};
  for(const {id,app} of loadWorkspaceConfig(root).runtimes){
    const source=join(root,app,'apps/api/src');
    for(const name of [...(hosts[id]?[id+'-entry']:[]),id+'-generation','domain/card-revision']){
      const input=readFileSync(join(source,name+'.ts'),'utf8');
      const result=ts.transpileModule(input,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
        reportDiagnostics:true});
      requireState(!result.diagnostics.length,'generation-build-failed');
      const output=hosts[id]?modules:consumerChecks;
      output[id+'/'+name+'.js']=result.outputText;
    }
  }
  return JSON.stringify({commit:head(root),version,modules,consumerChecks},null,2)+'\n';
}

export function checkArtifact(home,release){
  const file=join(home,'artifacts',release.artifact+'.json');
  requireState(stamp(file)===release.artifact,'image-drift');
  const image=readState(file);
  requireState(image.commit===release.commit && image.version===release.version,'image-substitution');
  const directory=join(home,'services',release.artifact);
  mkdirSync(directory,{recursive:true,mode:0o700});
  return Object.entries(hosts).map(([id,component])=>{
    const output=execFileSync(process.execPath,['--max-old-space-size=72','--input-type=commonjs','-e',probes,id],
      {cwd:directory,env:cleanEnv,timeout:6000,input:JSON.stringify(image.modules),encoding:'utf8',maxBuffer:4096});
    const readiness=JSON.parse(output);
    return {component,commit:image.commit,...readiness,ok:readiness.healthy===true && readiness.generation===release.version};
  });
}

export async function isolatedAdapter(pool,home){
  const settings={expansion:fingerprint('ALTER TABLE probe '+expansion+';\n'),network:'disabled',database:'postgres-16-unix',probe:'readiness-v1',toolchain:ts.version};
  const {host,port,user}=pool.options;
  requireState(host.startsWith('/') && user==='orbit_fixture' && pool.options.database==='postgres','external-database-forbidden');
  const client=(name,db,params=[])=>execFileSync(join(pg16TestBin(),name),['-h',host,'-p',String(port),'-U',user,'-d',db,...params],
    {cwd:home,env:cleanEnv,timeout:15000,stdio:'pipe'});
  const environments=['homolog','replica'];
  const active=target=>{
    requireState(environments.includes(target),'unknown-test-target');
    return join(home,'active-'+target+'.json');
  };
  const schema=target=>{
    active(target);
    return 'see_'+target;
  };
  const signature=async(db,target)=>{
    const name=schema(target);
    const columns=(await db.query('SELECT column_name,data_type,is_nullable FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2 ORDER BY ordinal_position',[name,'probe'])).rows;
    const rows=(await db.query('SELECT * FROM '+name+'.probe ORDER BY id')).rows;
    return {columns:fingerprint(columns),data:fingerprint(rows),rows:rows.length};
  };
  const expected={};
  for(const target of environments){
    await pool.query('CREATE SCHEMA '+schema(target)+'; CREATE TABLE '+schema(target)+'.probe(id int primary key, note text not null);'+
      "INSERT INTO "+schema(target)+".probe VALUES (1,'preserve')");
    expected[target]=await signature(pool,target);
  }
  const faults=new Map();
  const fail=phase=>{
    if(faults.has(phase)){
      faults.delete(phase);
      return true;
    }
    return false;
  };
  return {
    settings,canRestore:true,inject:phase=>faults.set(phase,true),
    switchTo(target,next){
      const path=active(target);
      persist(path,next);
      if(fail('cutover'))throw new Error('lost-cutover-acknowledgement');
    },
    async health(target,wanted){
      const running=readState(active(target)),data=await signature(pool,target);
      const hosts=checkArtifact(home,running);
      const drift=['commit','artifact','configuration','version','composition'].filter(field=>running[field]!==wanted[field]);
      if(fingerprint(settings)!==wanted.configuration)drift.push('settings');
      if(fingerprint(expected[target])!==fingerprint(data))drift.push('database');
      if(!wanted.receipt && fail('smoke'))hosts[1].ok=false;
      return {ok:!drift.length && hosts.every(item=>item.ok),hosts,drift,data};
    },
    async backup(target,attempt){
      const before=await signature(pool,target);
      const file=join(home,attempt+'.dump');
      client('pg_dump','postgres',['-Fc','-n',schema(target),'-f',file]);
      const restore='restore_'+attempt.replaceAll(/[^a-z0-9]/g,'_').slice(0,40);
      await pool.query('CREATE DATABASE '+restore+' TEMPLATE template0');
      client('pg_restore',restore,['--exit-on-error','--single-transaction','--no-owner','--no-privileges',file]);
      const {Pool}=require('pg');
      const verification=new Pool({host,port,user,database:restore,password:'fixture',ssl:false,max:1,connectionTimeoutMillis:2500});
      try{
        const observed=await signature(verification,target);
        return {digest:stamp(file),before,restored:observed,verified:fingerprint(before)===fingerprint(observed)};
      }finally{await verification.end();}
    },
    async migrate(target){
      const db=await pool.connect();
      const table=schema(target)+'.probe';
      try{
        await db.query('BEGIN');
        await db.query('ALTER TABLE '+table+' '+expansion);
        if(fail('migration'))await db.query('SELECT 1/0');
        await db.query('COMMIT');
        expected[target]=await signature(db,target);
        return {strategy:'expand',schema:expected[target].columns,contraction:'deferred'};
      }catch(error){
        await db.query('ROLLBACK');
        throw error;
      }finally{db.release();}
    },
    async reconcileData({target,snapshot}){
      const observed=await signature(pool,target);
      const unchanged=fingerprint(observed)===fingerprint(snapshot.before);
      const expanded=(await pool.query('SELECT id,note FROM '+schema(target)+'.probe ORDER BY id')).rows;
      const compatible=unchanged || (fingerprint(expanded)===snapshot.before.data && observed.rows===snapshot.before.rows &&
        observed.columns===expected[target].columns);
      return {compatible,action:unchanged?'transaction-preserved':'keep-compatible-expansion',automaticRestore:false};
    }
  };
}
