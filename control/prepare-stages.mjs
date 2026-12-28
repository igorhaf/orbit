import {forgeApi,coreSource} from '../tools/orbit/host-sources.mjs';
// Provision offline candidates from Git only. An already running DEV peer
// can be checked in a read-only transaction on its private Unix socket.
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {userInfo} from 'node:os';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {appendFileSync,realpathSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,renameSync,lstatSync,readdirSync,statfsSync} from 'node:fs';
import {root,stageBase,plans,check,privateDirectory,inspectStage,stageEnvironment,requiresCatalogMigration} from './stage-layout.mjs';
import {repositoryMatrix,verifiedDev,verifyInitialComposition,verifyDispatchInputs,layout} from './inventory.mjs';
import {compareMigrationLedger} from '../tools/orbit/runtime-health.mjs';
import {pendingSet,planSet} from './promotion-set.mjs';
import {candidatePlan,clusterDigest,installAbsent,verifyCandidate} from './hom-database.mjs';

const require=createRequire(forgeApi);
const {Client}=require('pg');
const {require:load}=require('tsx/cjs/api');
const {applyVersionedMigrations}=load(join(coreSource,'migrations.ts'),import.meta.url);
const {acceptsAppliedMigrationChecksumReplacement}=load(join(coreSource,'migration-equivalence.ts'),import.meta.url);
const env={PATH:'/usr/bin:/bin',LC_ALL:'C',HOME:'/nonexistent',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1'};
const bin=execFileSync('/usr/bin/pg_config',['--bindir'],{encoding:'utf8',env}).trim();
const hash=content=>createHash('sha256').update(content).digest('hex');
const admin=userInfo().username;
const quiet={env,stdio:'pipe',timeout:45000,maxBuffer:8388608};
const configFiles=['postgresql.conf','postgresql.auto.conf','pg_hba.conf','pg_ident.conf','PG_VERSION'];
const configHash=home=>hash(configFiles.map(name=>hash(readFileSync(join(home,'pgdata',name)))).join(':'));
function pg(home,command,...args){
  return execFileSync(join(bin,command),args,{...quiet,cwd:home,encoding:'utf8'});
}
function control(home,online=false){
  const text=pg(home,'pg_controldata','pgdata');
  const system=text.match(/^Database system identifier:\s+(\d+)$/m)?.[1];
  check(system&&(online?/^Database cluster state:\s+in production\s*$/m:
    /^Database cluster state:\s+shut down\s*$/m).test(text),online?'database-not-running':'database-not-offline');
  return system;
}
// Initial HOM is pinned by the immutable extraction receipt. A subsequent
// HOM revision must have the matching completed Control transaction.
export function approvedHom(repo,plan,initial,supervisor=root){
  if(pendingSet(supervisor))return false;
  if(plan.stage!=='hom'||lstatSync(join(repo,'orbit-promotion.pending'),{throwIfNoEntry:false}))return false;
  if(plan.commit===initial)return true;
  return readdirSync(repo).some(name=>{
    const match=name.match(/^orbit-promotion-([a-f0-9]{64})\.json$/);
    if(!match)return false;
    const path=join(repo,name),info=lstatSync(path);
    if(!info.isFile()||info.nlink!==1||info.uid!==process.getuid()||(info.mode&0o077)||info.size>4096)return false;
    const op=JSON.parse(readFileSync(path));
    return op.component===plan.component&&op.operation===match[1]&&op.from==='dev'&&op.to==='hom'&&
      op.commit===plan.commit&&op.tree===plan.tree&&op.published===false&&/^[a-f0-9]{64}$/.test(op.release);
  });
}
function source(plan,sqlDir,receipt){
  const {component,commit,stage}=plan;
  const repo=resolve(root,'../orbit-repositories',component+'.git');
  const git=(...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null',...args],{...quiet,cwd:repo});
  const text=(...args)=>git(...args).toString().trim();
  const path=plan.app.endsWith('/app')?'app/apps/api/':'apps/api/';
  const file=stage==='dev'?'control/verified-dev.json':'orbit.composition.lock.json';
  const bytes=git('-C',root,'show','HEAD:'+file);
  check(bytes.equals(readFileSync(join(root,file))),'uncommitted-stage-evidence');
  const approved=JSON.parse(bytes);
  const pin=approved.components.find(c=>c.id===component);
  const allowed=stage==='dev'?verifiedDev(approved,repositoryMatrix())&&pin?.commit===commit&&pin.tree===plan.tree:
    approvedHom(repo,plan,pin?.nativeCleanupCommit ?? pin?.factoryCommit ?? pin?.commit);
  check(allowed&&text('rev-parse','refs/heads/'+plan.branch)===commit&&text('rev-parse',commit+'^{tree}')===plan.tree,'unverified-stage-revision');
  for(const name of ['migrations.ts','migration-equivalence.ts']){
    const bytes=git('show',commit+':'+path+'src/'+name);
    check(bytes.equals(readFileSync(join(coreSource,name))),'migration-runner-drift');
  }
  const sql=commit+':'+path+'sql';
  if(receipt){
    const old=receipt.plan;
    check(/^[a-f0-9]{40}$/.test(old.commit)&&text('rev-parse',old.commit+'^{tree}')===old.tree&&
      text('merge-base',old.commit,commit)===old.commit,'stage-history-drift');
    const previous=old.commit+':'+path+'sql';
    check(text('rev-parse',previous)===receipt.sqlTree,'stage-history-drift');
    // Preserve the original receipt. Only exact, reviewed content replacements
    // are compatible. Added, removed, renamed or mode-changed files need migration.
    if(text('rev-parse',sql)!==receipt.sqlTree){
      const delta=text('diff-tree','-r','--no-renames','--raw','--no-abbrev',previous,sql);
      for(const row of delta.split('\n')){
        const change=row.match(/^:100644 100644 ([a-f0-9]{40}) ([a-f0-9]{40}) M\tmigrations\/(\d+_[\w-]+\.sql)$/);
        check(change&&acceptsAppliedMigrationChecksumReplacement(change[3],
          hash(git('cat-file','blob',change[1])),hash(git('cat-file','blob',change[2]))),'stage-needs-database-migration');
      }
    }
    return;
  }
  check(!text('ls-tree','-r',sql).split('\n').some(line=>!/^100(644|755) blob /.test(line)),'unexpected-sql-source');
  execFileSync('/usr/bin/tar',['-x','--no-same-owner','--no-same-permissions','-C',sqlDir],
    {...quiet,input:git('archive','--format=tar',sql)});
  const migrations=join(sqlDir,'migrations');
  const expected=new Map(readdirSync(migrations).filter(name=>/^\d+_[\w-]+\.sql$/.test(name)).map(name=>[name,hash(readFileSync(join(migrations,name)))]));
  check(expected.size>0,'empty-stage-migrations');
  return {tree:text('rev-parse',sql),expected,migrations};
}

function client(home,plan,user=plan.role,database=plan.database,options){
  return new Client({host:join(home,'socket'),port:plan.pgPort,user,database,ssl:false,
    options,statement_timeout:25000,connectionTimeoutMillis:5000,application_name:'orbit-stage-preparation'});
}
async function deny(home,plan,user,database){
  const probe=client(home,plan,user,database);
  try{
    try{await probe.connect();}catch(error){if(error.code==='28000')return;throw error;}
    throw Error('unexpected-cross-stage-access');
  }finally{await probe.end();}
}
async function provision(home,plan,peer,sqlPlan=plan){
  const {role,database,namespace,pgPort}=plan;
  check(/^[a-z_][a-z0-9_]*$/.test(admin)&&admin!==role,'invalid-local-owner');
  for(const part of ['home','socket','data','backups','tmp','sql'])mkdirSync(join(home,part),{mode:0o700});
  const sqlDir=join(home,'sql');
  const {tree,expected,migrations}=source(sqlPlan,sqlDir);
  pg(home,'initdb','-D','pgdata','--auth-local=peer','--auth-host=scram-sha-256','--locale=C','--encoding=UTF8','-U',admin);
  const cfg=name=>join(home,'pgdata',name);
  appendFileSync(cfg('postgresql.conf'),"\nlisten_addresses = ''\nunix_socket_directories = '../socket'\nunix_socket_permissions = 0700\n"+
    'port = '+pgPort+'\nshared_buffers = 16MB\nmax_connections = 20\n');
  const access='local '+database+' '+role+' peer map=orbit_stage\n';
  writeFileSync(cfg('pg_ident.conf'),'orbit_stage '+admin+' '+role+'\n');
  writeFileSync(cfg('pg_hba.conf'),'local postgres '+admin+' peer\n'+access);
  let prefix=null;
  pg(home,'pg_ctl','-D','pgdata','-l','bootstrap.log','-w','start');
  try{
    const db=client(home,plan,admin,'postgres');
    try{
      await db.connect();
      await db.query('CREATE ROLE '+role+' LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION');
      await db.query('CREATE DATABASE '+database+' OWNER '+role);
      await db.query('REVOKE ALL ON DATABASE '+database+' FROM PUBLIC');
      await db.query("ALTER DATABASE "+database+" SET orbit.identity_namespace TO '"+namespace+"'");
      writeFileSync(cfg('pg_hba.conf'),access);
      check((await db.query('SELECT pg_reload_conf() AS ok')).rows[0].ok,'profile-reload-failed');
      await db.query('SELECT pg_sleep(0.1)');
    }finally{await db.end();}
    await deny(home,plan,admin,'postgres');
    await deny(home,plan,peer.role,database);
    await deny(home,plan,role,peer.database);
    const app=client(home,plan);
    try{
      await app.connect();
      const state=(await app.query("SELECT current_database() AS db,current_user AS role,current_setting('is_superuser') AS elevated,"+
        "current_setting('listen_addresses') AS network,current_setting('orbit.identity_namespace') AS namespace")).rows[0];
      check(state.db===database&&state.role===role&&state.elevated==='off'&&state.network===''&&state.namespace===namespace,'wrong-stage-identity');
      await app.query('BEGIN');
      for(const name of ['schema.sql','pre-022-compat.sql'])await app.query(readFileSync(join(sqlDir,name),'utf8'));
      await applyVersionedMigrations(app,migrations);
      const ledger=compareMigrationLedger(expected,(await app.query('SELECT version,checksum FROM schema_migrations')).rows);
      check(ledger.status==='aligned'&&!ledger.extraApplied.length,'stage-ledger-drift');
      if(plan.component==='workspace'){
        const values=(await app.query('SELECT DISTINCT prefix FROM workspace_identity_clock')).rows;
        check(values.length===1&&new RegExp('^'+namespace+'[A-F0-9]{12}-$').test(values[0].prefix),'invalid-stage-card-namespace');
        prefix=hash(values[0].prefix);
      }
      await app.query('COMMIT');
    }finally{await app.end();}
  }finally{pg(home,'pg_ctl','-D','pgdata','-m','fast','-w','stop');}
  rmSync(sqlDir,{recursive:true});
  const receipt={schema:'orbit.native-stage/1',plan,sqlTree:tree,migrations:expected.size,cluster:control(home),
    config:configHash(home),prefix,isolationVerified:true};
  writeFileSync(join(home,'receipt.json'),JSON.stringify(receipt)+'\n',{flag:'wx',mode:0o400,flush:true});
}

// The original receipt stays immutable. Only the Git revision can differ.
// Check the old plan against the physically present profile before reuse.
export function verifyRevision(plan,record){
  check(isDeepStrictEqual({...record.plan,commit:plan.commit,tree:plan.tree},plan),'stage-profile-drift');
  source(plan,null,record);
}
export function verifyOffline(plan){
  return inspectOffline(plan,stageBase,record=>verifyRevision(plan,record));
}

export function checkLiveIdentity(plan,state){
  check(plan.stage==='dev'&&plan.namespace==='DEV','wrong-live-dev-identity');
  checkStageIdentity(plan,state);
}
export function checkStageIdentity(plan,state){
  check(((plan.stage==='dev'&&plan.namespace==='DEV')||(plan.stage==='hom'&&plan.namespace==='HOMOLOG'))&&
    state.db===plan.database&&state.role===plan.role&&
    state.port===plan.pgPort&&state.network===''&&state.local===true&&state.restricted===true&&
    state.namespace===plan.namespace&&state.readonly==='on'&&!state.recovery,'wrong-live-dev-identity');
}

async function verifyDev(plan){
  check(plan.stage==='dev'&&plan.namespace==='DEV','expected-dev-profile');
  return inspectRunningStage(plan);
}
export async function verifyStage(plan){
  check(plans().some(p=>isDeepStrictEqual(p,plan)),'unknown-stage');
  return inspectRunningStage(plan);
}
async function inspectRunningStage(plan){
  const home=join(stageBase,plan.slot);
  if(!lstatSync(join(home,'pgdata','postmaster.pid'),{throwIfNoEntry:false}))
    return {record:verifyOffline(plan),online:false};
  const inspect=()=>{
    check(['in-use','stale'].includes(inspectStage(plan)),'invalid-live-profile');
    const record=JSON.parse(readFileSync(join(home,'receipt.json')));
    check(record.schema==='orbit.native-stage/1'&&record.isolationVerified===true&&
      record.plan.slot===plan.slot&&inspectStage(record.plan)==='in-use','invalid-live-receipt');
    verifyRevision(plan,record);
    check(control(home,true)===record.cluster&&configHash(home)===record.config,'live-config-drift');
    const socket=lstatSync(join(home,'socket','.s.PGSQL.'+plan.pgPort));
    check(socket.isSocket()&&socket.uid===process.getuid()&&!(socket.mode&0o077),'invalid-live-socket');
    return {record,inode:socket.ino,device:socket.dev};
  };
  const before=inspect(),{record}=before;
  const dir=mkdtempSync(join(stageBase,'.check-sql-'));
  const db=client(home,plan,plan.role,plan.database,'-c default_transaction_read_only=on -c search_path=pg_catalog');
  try{
    const {expected}=source(plan,dir);
    await db.connect();
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const state=(await db.query(`SELECT current_database() AS db,current_user AS role,
      current_setting('port')::int AS port,current_setting('listen_addresses') AS network,
      inet_server_addr() IS NULL AS local,current_setting('orbit.identity_namespace') AS namespace,
      current_setting('transaction_read_only') AS readonly,pg_is_in_recovery() AS recovery,
      session_user=current_user AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
        AS restricted FROM pg_roles WHERE rolname=current_user`)).rows[0];
    checkStageIdentity(plan,state);
    check(realpathSync('/proc/'+db.processID+'/cwd')===join(home,'pgdata'),'wrong-dev-cluster');
    const ledger=compareMigrationLedger(expected,(await db.query('SELECT version,checksum FROM public.schema_migrations')).rows,acceptsAppliedMigrationChecksumReplacement);
    check(expected.size===record.migrations&&ledger.status==='aligned'&&!ledger.extraApplied.length,'stage-ledger-drift');
    if(plan.component==='workspace'){
      const values=(await db.query('SELECT DISTINCT prefix FROM public.workspace_identity_clock')).rows;
      check(values.length===1&&hash(values[0].prefix)===record.prefix,'invalid-stage-card-namespace');
    }
    check(isDeepStrictEqual(before,inspect()),'live-stage-drift');
    await db.query('ROLLBACK');
    return {record,online:true};
  }finally{
    try{await db.end();}finally{rmSync(dir,{recursive:true,force:true});}
  }
}
function inspectOffline(plan,base,validate){
  const state=inspectStage(plan,base);
  check(['prepared','stale'].includes(state),'stage-unavailable-'+plan.slot);
  const home=join(base,plan.slot);
  const record=JSON.parse(readFileSync(join(home,'receipt.json')));
  check(record.plan.slot===plan.slot&&inspectStage(record.plan,base)==='prepared','stage-not-offline');
  validate(record);
  const api=stageEnvironment(plan,'api',base),web=stageEnvironment(plan,'web',base);
  const parsed=new Client({connectionString:api.DATABASE_URL});
  check(parsed.host===join(home,'socket')&&parsed.user===plan.role&&parsed.database===plan.database&&parsed.port===plan.pgPort&&
    !web.DATABASE_URL&&web.ORBIT_API_PROXY_URL==='http://127.0.0.1:'+api.API_PORT,'invalid-stage-host');
  check(control(home)===record.cluster&&record.config===configHash(home),'offline-config-drift');
  return record;
}
async function homDatabase(mode,args,entries){
  const [slot,pin]=args,create=mode==='--stage-hom',adopt=mode==='--adopt-hom';
  check(args.length===(create?1:2)&&(create||/^[a-f0-9]{64}$/.test(pin)),'invalid-candidate-arguments');
  const hom=entries.find(p=>p.slot===slot&&p.stage==='hom');
  check(hom&&!pendingSet(root),'hom-review-required');
  privateDirectory(stageBase);
  const dev=entries.find(p=>p.component===hom.component&&p.stage==='dev');
  const {storage}=layout(root),repo=join(storage,hom.component+'.git');
  const matrix=repositoryMatrix();
  const promoted=()=>approvedHom(repo,hom,null);
  const assertCurrent=()=>{
    check(!pendingSet(root)&&!lstatSync(join(repo,'orbit-promotion.pending'),{throwIfNoEntry:false})&&
      isDeepStrictEqual(matrix,repositoryMatrix())&&isDeepStrictEqual(entries,plans()),'candidate-ref-drift');
    check(!lstatSync(join(stageBase,slot),{throwIfNoEntry:false}),'stage-already-exists');
  };
  assertCurrent();
  const location=plan=>join(stageBase,'.candidate-'+slot+'-'+plan.commit);
  const atDestination=adopt||(!create&&lstatSync(join(location(hom),slot),{throwIfNoEntry:false}));
  let target=hom;
  if(atDestination){
    check(promoted(),'completed-control-promotion-required');
  }else{
    verifyDispatchInputs(root,matrix);
    const {promotionPlan}=await import('./repositories.mjs');
    const set=planSet(root,'hom',(id,to)=>promotionPlan(root,id,to));
    target=candidatePlan(hom,dev,set.steps.find(step=>step.component===hom.component));
  }
  check(!requiresCatalogMigration(target),'candidate-migration-required');
  const base=location(target);
  const home=join(base,slot);
  const inspect=dir=>inspectOffline(target,dir,record=>{
    check(isDeepStrictEqual(target,record.plan),'candidate-profile-drift');
    if(atDestination)verifyRevision(hom,record);
    else source(dev,null,record);
  });
  let digest=pin;
  if(create){
    check(!lstatSync(base,{throwIfNoEntry:false}),'candidate-already-exists');
    const fs=statfsSync(stageBase);
    check(fs.bavail*fs.bsize>2*1024**3,'insufficient-stage-space');
    const temp=mkdtempSync(join(stageBase,'.seed-'));
    const scratch=join(temp,slot);
    mkdirSync(scratch,{mode:0o700});
    await provision(scratch,target,dev,dev);
    const candidate=inspect(temp),{record:current}=await verifyDev(dev);
    check(candidate.cluster!==current.cluster&&(!candidate.prefix||candidate.prefix!==current.prefix),'duplicate-candidate');
    digest=clusterDigest(scratch);
    assertCurrent();
    installAbsent(temp,base);
  }
  privateDirectory(base);
  const record=inspect(base);
  verifyCandidate(home,digest,target,record);
  assertCurrent();
  if(adopt){
    check(promoted(),'completed-control-promotion-required');
    installAbsent(home,join(stageBase,slot));
    verifyOffline(hom);
  }
  return [{slot,status:adopt?'prepared-offline':'candidate-offline',commit:target.commit,tree:target.tree,
    sqlTree:record.sqlTree,migrations:record.migrations,namespace:target.namespace,sha256:digest,activated:false}];
}
async function main(mode,slots){
  check(['--plan','--prepare','--verify','--verify-dev','--stage-hom','--verify-candidate','--adopt-hom'].includes(mode),'invalid-stage-operation');

  verifyInitialComposition();
  const entries=plans();
  if(['--stage-hom','--verify-candidate','--adopt-hom'].includes(mode))return homDatabase(mode,slots,entries);
  const available=mode==='--verify-dev'?entries.filter(p=>p.stage==='dev'):entries;
  const selected=slots.length?available.filter(p=>slots.includes(p.slot)):available;
  check(!slots.length||slots.length===selected.length,'unknown-stage');
  if(mode==='--plan')return selected.map(plan=>({...plan,status:inspectStage(plan)}));
  if(mode==='--prepare'){
    if(!lstatSync(stageBase,{throwIfNoEntry:false}))mkdirSync(stageBase,{mode:0o700});
    privateDirectory(stageBase);
    const fs=statfsSync(stageBase);
    check(fs.bavail*fs.bsize>2*1024**3,'insufficient-stage-space');
    const failed=[];
    for(const plan of selected){
      const status=inspectStage(plan);
      if(status==='prepared'||status==='stale'){try{verifyOffline(plan);}catch{failed.push(plan.slot);}continue;}
      if(status!=='absent'){console.error(plan.slot,status);failed.push(plan.slot);continue;}
      const home=mkdtempSync(join(stageBase,'.prepare-'+plan.slot+'-'));
      try{
        await provision(home,plan,entries.find(p=>p.component===plan.component&&p.stage!==plan.stage));
        check(inspectStage(plan)==='absent'&&isDeepStrictEqual(entries,plans()),'stage-drift');
        renameSync(home,join(stageBase,plan.slot));
      }catch(error){
        console.error(plan.slot,error.code??'failed',error.message?.slice(0,120));
        failed.push(plan.slot);
      }
    }
    check(!failed.length,'stage-not-published '+failed.join(','));
  }
  const records=[],active=new Set();
  for(const plan of selected){
    if(mode==='--verify-dev'){
      const {record,online}=await verifyDev(plan);
      if(online)active.add(plan.slot);
      records.push(record);
    }else records.push(verifyOffline(plan));
  }
  check(new Set(records.map(row=>row.cluster)).size===records.length,'duplicate-stage-cluster');
  check(new Set(records.map(row=>row.prefix).filter(Boolean)).size===selected.filter(p=>p.component==='workspace').length,'duplicate-card-namespace');
  check(isDeepStrictEqual(entries,plans()),'stage-drift');
  return records.map(({plan,migrations},i)=>({slot:plan.slot,migrations,...(active.has(plan.slot)?
    {status:'verified-live-dev',preparedAt:plan.commit,verifiedFor:selected[i].commit}:plan.commit===selected[i].commit?
    {status:'prepared-offline'}:{status:'compatible-offline',preparedAt:plan.commit,verifiedFor:selected[i].commit})}));
}
if(process.argv[1]===import.meta.filename)main(process.argv[2],process.argv.slice(3)).then(rows=>console.log(JSON.stringify(rows,null,2))).catch(error=>{
  console.error(error.message);process.exitCode=1;
});
