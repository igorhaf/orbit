import {createHash,randomBytes,randomUUID,randomInt} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,readdirSync,rmSync,readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,join,relative,dirname,delimiter,isAbsolute} from 'node:path';
import {tmpdir} from 'node:os';
import {run,getVerificationSnapshot} from './verification-runtime.mjs';
import {pg16TestBin,assertPostgres16TestBin} from './pg16-test-bin.mjs';

const digest=value=>createHash('sha256').update(value).digest('hex');
const groups=['tooling','core','products'];
const selectableGroups=[...groups,'web','supplemental'];
const flag=(args,key)=>{const i=args.indexOf(key);return i<0?null:args[i+1];};
// The workspace lint script invokes npm again with -w. A pnpm shim can
// re-enter the root script indefinitely, even with suite concurrency 1.
export function productNpm(path,apps=[]){
  for(const dir of path.split(delimiter)){
    if(!isAbsolute(dir))throw new Error('Unrecognized npm lookup in relative PATH.');
    const bin=join(dir,'npm');
    if(!existsSync(bin))continue;
    try{
      const cli=realpathSync(bin),root=dirname(dirname(cli));
      const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
      if(pkg.name==='npm'&&pkg.bin?.npm==='bin/npm-cli.js'&&cli===join(root,pkg.bin.npm)){
        // npm run prepends local and ancestor .bin directories before PATH.
        for(const app of apps){
          for(let parent=resolve(app);;parent=dirname(parent)){
            const local=join(parent,'node_modules','.bin','npm');
            if(existsSync(local)&&realpathSync(local)!==cli)throw new Error('Shadowed npm');
            if(parent===dirname(parent))break;
          }
        }
        return bin;
      }
    }catch{/* Refuse unknown wrappers without executing them. */}
    throw new Error('Unrecognized npm launcher. Use native npm CLI without a pnpm shim.');
  }
  throw new Error('Native npm CLI missing from PATH. Product suites require npm workspace semantics.');
}
export function regressionPlan(config,args=[]){
  for(let i=0;i<args.length;i++){
    if(args[i]==='--run')continue;
    if((args[i]==='--only'||args[i]==='--runtime')&&args[i+1]&&!args[i+1].startsWith('--')){i++;continue;}
    throw new Error('Argumento de regressão inválido.');
  }
  const only=flag(args,'--only'),runtime=flag(args,'--runtime');
  if(args.includes('--only')&&!selectableGroups.includes(only)||args.includes('--runtime')&&!runtime)throw new Error('Escopo de regressão inválido.');
  const runtimes=config.runtimes.filter(item=>!runtime||item.id===runtime);
  if(!runtimes.length)throw new Error('Runtime de regressão desconhecido.');
  if(runtime&&only&&!['products','web','supplemental'].includes(only))throw new Error('A seleção de runtime aplica-se aos checks de produto.');
  const selected=only?[only]:runtime?['products']:groups;
  return {groups:selected,runtimes:runtimes.map(({id,app})=>({id,app})),database:'ephemeral-postgresql-unix-socket',concurrency:1};
}

/** Node supports TAP and the spec reporter. Keep each reported summary distinct
 * so wrapper and child counts are never added twice. */
export function reportedTestCounts(output){
  const counts=[];let current;
  for(const line of output.split('\n')){
    const m=/^(?:#|ℹ) (tests|pass|fail|cancelled|skipped) (\d+)$/.exec(line.trim());
    if(!m)continue;
    if(m[1]==='tests'){current={tests:Number(m[2])};counts.push(current);}else if(current)current[m[1]]=Number(m[2]);
  }
  return counts;
}

/** Capture bounded test identifiers for remote diagnosis without publishing process output. */
export function reportedFailureNames(output){
  const failures=new Set();
  for(const line of output.split('\n')){
    const match=/^(?:✖\s+|not ok \d+ - )(.+)$/.exec(line.trim());
    if(!match||/^(?:failing tests:|test failed)$/.test(match[1]))continue;
    const title=match[1].replace(/\s+\(\d+(?:\.\d+)?ms\)$/,'').replace(/(?:password|secret|token|api[_-]?key|authorization)\s*[:=]\s*\S+/gi,'[REDACTED]').replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,'[REDACTED]').replace(/[A-Za-z0-9_-]{40,}/g,'[REDACTED]').slice(0,180);
    failures.add(title);if(failures.size===20)break;
  }
  return [...failures];
}

/** Product-owned units not already covered by npm scripts or the canonical Core gate. */
export function supplementalApiTests(config,runtime,files,scripts){
  const prefix=`${runtime.app}/apps/api/`;
  const declared=new Set(['test','test:integration','test:browser'].flatMap(key=>(scripts[key]??'').match(/src\/[^\s]+\.spec\.ts/g)??[]));
  const core=config.sharedPackages?.find(item=>item.id==='@orbit/core-source');
  const canonical=new Set((core?.files??[]).map(file=>file.target.replace(/^apps\/api\//,'')));
  return [...new Set(files.filter(path=>path.startsWith(prefix)).map(path=>path.slice(prefix.length)))].filter(path=>
    /^src\/.*\.spec\.ts$/.test(path)&&!/\.(?:postgres|integration|browser)\./.test(path)&&!declared.has(path)&&!canonical.has(path)&&!(runtime.id==='dev'&&path==='src/architecture-observability.spec.ts')).sort();
}

const bootstrap=`const fs=require('node:fs');const {Pool}=require('pg');const {migrateVersions}=require('./src/migrations.ts');const pool=new Pool({connectionString:process.env.DATABASE_URL});(async()=>{const r=(await pool.query("SELECT current_setting('data_directory') AS data,current_setting('listen_addresses') AS listen,inet_server_addr() AS inet")).rows[0];if(r.data!==process.env.ORBIT_REGRESSION_DATA_DIRECTORY||r.listen!==''||r.inet!==null)throw Error('Ephemeral database identity mismatch');await pool.query(fs.readFileSync('./sql/schema.sql','utf8'));await pool.query(fs.readFileSync('./sql/pre-022-compat.sql','utf8'));await migrateVersions(pool);console.log('Migrations applied',(await pool.query('SELECT count(*)::int n FROM schema_migrations')).rows[0].n);})().then(()=>pool.end()).catch(async e=>{console.error(e.message);await pool.end();process.exitCode=1;});`;

export async function execute(_command,args,{root,config}){
  const plan=regressionPlan(config,args);
  if(!args.includes('--run'))return {schemaVersion:1,operation:'regression-plan',...plan};
  const scopes=['tools/orbit','packages','orbit.workspace.json','.orbit/orbit.yaml',...plan.runtimes.flatMap(item=>[`${item.app}/apps`,`${item.app}/package.json`,`${item.app}/package-lock.json`,`${item.app}/pnpm-lock.yaml`,`${item.app}/orbit.shared-lock.json`])];
  const before=getVerificationSnapshot(root,scopes);
  const directory=mkdtempSync(join(existsSync('/var/tmp')?'/var/tmp':tmpdir(),'orbit-regression-'));
  const logDirectory=join(root,'.orbit/cache/regression',randomUUID());mkdirSync(logDirectory,{recursive:true,mode:0o700});
  const socket=join(directory,'socket'),data=join(directory,'database');mkdirSync(socket,{mode:0o700});
  const env={PATH:`${dirname(process.execPath)}:${process.env.PATH??'/usr/bin:/bin'}`,TMPDIR:dirname(directory),NODE_ENV:'test',DATABASE_URL:'',ORBIT_TEST_DB_ADMIN_URL:'',DOTENV_CONFIG_PATH:join(directory,'fixture.env'),ORBIT_API_ENV_FILE:join(directory,'fixture.env'),ORBIT_BACKUP_DIR:join(directory,'backups'),ORBIT_SECRET_KEY:randomBytes(32).toString('hex'),JWT_SECRET:randomBytes(32).toString('hex'),ORBIT_SECRET_KEY_PREVIOUS:'',ORBIT_CONTEXT_COMPILER_ENABLED:'0',ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED:'0',ORBIT_KNOWLEDGE_SEMANTIC_ENABLED:'0',ORBIT_DISCOVERY_JOURNAL_ENABLED:'0',ORBIT_AI_EMBEDDINGS_ENABLED:'false',ORBIT_TEST_DB_HOST:'localhost',ORBIT_SELENIUM_DB_HOST:'localhost'};
  env.ORBIT_WEB_ENV_FILE=join(directory,'fixture-web.env');
  env.ORBIT_TEST_PG_BINDIR=process.env.ORBIT_TEST_PG_BINDIR||pg16TestBin();
  env.ORBIT_CONFIG_BACKUP_PATHS='';
  for(const file of [env.DOTENV_CONFIG_PATH,env.ORBIT_WEB_ENV_FILE])writeFileSync(file,'',{mode:0o600});
  // Unit and Core fixtures exercise the legacy fallback with their own flags.
  // Explicit undefined also removes inherited card overrides from the child.
  const bridgeFlags=['ENABLED','KNOWLEDGE_ENABLED','CODEX_ENABLED','HISTORY_ENABLED'];
  const bridgeOverrides={};
  for(const suffix of bridgeFlags){
    env['ORBIT_CONTEXT_BRIDGE_'+suffix]='0';
    env['ORBIT_CARD_CONTEXT_BRIDGE_'+suffix]='0';
    bridgeOverrides['ORBIT_CARD_CONTEXT_BRIDGE_'+suffix]=undefined;
  }
  let pgBin,started=false;const steps=[];
  const record=(id,status,reason)=>{steps.push({id,status,reason});};
  const step=async(id,command,cwd,overrides={},timeout=480_000)=>{
    process.stderr.write(`Orbit regression: ${id}\n`);
    const result=await run(command,cwd,timeout,{...env,...overrides});
    const log=join(logDirectory,`${id}.log`);writeFileSync(log,result.output,{mode:0o600});
    const passed=result.exitCode===0&&!result.timedOut;
    const failureNames=passed?[]:reportedFailureNames(result.output);
    steps.push({id,status:passed?'passed':'failed',exitCode:result.exitCode,elapsedMs:result.elapsedMs,timedOut:result.timedOut,counts:reportedTestCounts(result.output),...(passed?{}:{failureNames}),log:relative(root,log),outputHash:digest(result.output)});
    if(!passed)process.stderr.write(`Orbit regression failure: ${id} ${JSON.stringify(failureNames)}\n`);
    return passed;
  };
  const webUnit=async runtime=>{
    const app=join(root,runtime.app);
    const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z','--',`${runtime.app}/apps/web`],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
    const tests=[...new Set(files.split('\0').filter(path=>/\.spec\.tsx?$/.test(path)&&existsSync(join(root,path))).map(path=>relative(app,join(root,path))))].sort();
    if(tests.length)await step(`${runtime.id}-web-unit`,[process.execPath,'--import','tsx','--test','--test-concurrency=1',...tests],app,{ORBIT_TEST_RUNTIME:runtime.id,TSX_TSCONFIG_PATH:'apps/web/tsconfig.json'});
  };
  const apiSupplemental=async(runtime,overrides={})=>{
    const api=join(root,runtime.app,'apps/api');
    const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z','--',`${runtime.app}/apps/api/src`],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}).split('\0').filter(path=>path&&existsSync(join(root,path)));
    const scripts=JSON.parse(readFileSync(join(api,'package.json'),'utf8')).scripts??{};
    const tests=supplementalApiTests(config,runtime,files,scripts);
    if(tests.length)await step(`${runtime.id}-api-supplemental`,[process.execPath,'--import','tsx','--test','--test-concurrency=1',...tests],api,{...overrides,ORBIT_TEST_RUNTIME:runtime.id});
  };
  const forge=config.runtimes.find(item=>item.id==='dev');
  try{
    if(plan.groups.includes('tooling')){
      try{const bin=pg16TestBin();assertPostgres16TestBin(bin);const tests=readdirSync(join(root,'tools/orbit')).filter(file=>file.endsWith('.test.mjs')).sort().map(file=>`tools/orbit/${file}`);
        await step('tooling',[process.execPath,'--import',join(root,forge.app,'node_modules/tsx/dist/loader.mjs'),'--test','--test-concurrency=1',...tests],root,{ORBIT_TEST_RUNTIME:'dev',ORBIT_TEST_PG16_BIN:bin},900_000);
      }catch(error){record('tooling','blocked',error.message);}
    }
    if(plan.groups.includes('core')){
      await step('core',[process.execPath,'tools/orbit/cli.mjs','core','verify','--run'],root,bridgeOverrides,900_000);
    }
    if(plan.groups.includes('web'))for(const runtime of plan.runtimes)await webUnit(runtime);
    if(plan.groups.includes('supplemental'))for(const runtime of plan.runtimes)await apiSupplemental(runtime);
    if(plan.groups.includes('products')){
      try{
        const npm=productNpm(env.PATH,plan.runtimes.map(runtime=>join(root,runtime.app)));
        pgBin=realpathSync(process.env.ORBIT_TEST_PG_NATIVE_BIN||execFileSync('pg_config',['--bindir'],{encoding:'utf8',timeout:5000}).trim());
        const version=execFileSync(join(pgBin,'postgres'),['--version'],{encoding:'utf8',timeout:5000}).trim();
        if(!/^postgres \(PostgreSQL\) (?:1[6-9]|[2-9]\d)\./.test(version))throw new Error('PostgreSQL nativo compatível não encontrado.');
        const port=randomInt(20000,60000);const pg=(name,argv)=>execFileSync(join(pgBin,name),argv,{cwd:directory,stdio:'pipe',timeout:60000,env:{PATH:env.PATH,LC_ALL:'C',TZ:'UTC'}});
        pg('initdb',['-D',data,'-U','orbit_fixture','-A','trust','--no-locale','-E','UTF8','--no-sync']);
        pg('pg_ctl',['-D',data,'-l',join(directory,'postgres.log'),'-o',`-k ${socket} -p ${port} -c listen_addresses='' -c unix_socket_permissions=0700 -c fsync=off`,'-w','start']);started=true;
        for(const runtime of plan.runtimes){
          const app=join(root,runtime.app),api=join(app,'apps/api');
          for(const suite of ['unit','integration']){
            const database=`orbit_${runtime.id.replaceAll('-','_')}_${suite}`;
            pg('createdb',['-h',socket,'-p',String(port),'-U','orbit_fixture',database]);
            const url=`postgresql://orbit_fixture@localhost/${database}?host=${encodeURIComponent(socket)}&port=${port}`;
            const testEnv={ORBIT_TEST_RUNTIME:runtime.id,DATABASE_URL:url,ORBIT_TEST_DB_ADMIN_URL:url,ORBIT_REGRESSION_DATA_DIRECTORY:realpathSync(data)};
            if(!await step(`${runtime.id}-${suite}-migrations`,[process.execPath,'--import','tsx','-e',bootstrap],api,testEnv,150_000)){record(`${runtime.id}-${suite}`,'blocked','Disposable schema initialization failed.');continue;}
            if(suite==='unit'){
              await step(`${runtime.id}-unit`,[npm,'test'],api,{...testEnv,...bridgeOverrides});
            }else{
              await step(`${runtime.id}-integration`,[npm,'run','test:integration'],api,testEnv);
            }
            if(suite==='unit'&&runtime.id==='dev'&&existsSync(join(api,'src/architecture-observability.spec.ts')))await step('forge-oam',[process.execPath,'--import','tsx','--test','--test-concurrency=1','src/architecture-observability.spec.ts'],api,testEnv);
            if(suite==='unit')await apiSupplemental(runtime,testEnv);
          }
          await webUnit(runtime);
          for(const part of ['api','web'])await step(`${runtime.id}-${part}-typecheck`,[process.execPath,join(app,'node_modules/typescript/bin/tsc'),'--noEmit','--incremental','false','-p','tsconfig.json'],join(app,`apps/${part}`),{ORBIT_TEST_RUNTIME:runtime.id});
          await step(`${runtime.id}-lint`,[npm,'run','lint'],app,{ORBIT_TEST_RUNTIME:runtime.id});
        }
      }catch(error){record('products','blocked',String(error.message??error).split('\n')[0]);}
    }
  }finally{
    try{
      if(pgBin&&(started||existsSync(join(data,'postmaster.pid'))))execFileSync(join(pgBin,'pg_ctl'),['-D',data,'-w','stop','-m','fast'],{cwd:directory,stdio:'pipe',timeout:60000});
      rmSync(directory,{recursive:true,force:true});
    }catch{record('fixture-cleanup','failed',`Disposable PostgreSQL cleanup failed; inspect ${directory}`);}
  }
  const after=getVerificationSnapshot(root,scopes);
  const receipt={schemaVersion:1,operation:'regression',...plan,sourceBefore:before,sourceAfter:after,sourcesStable:before===after,steps,ok:before===after&&steps.every(item=>item.status==='passed'),finishedAt:new Date().toISOString()};
  const receiptPath=join(logDirectory,'receipt.json');writeFileSync(receiptPath,JSON.stringify(receipt,null,2)+'\n',{mode:0o600});
  return {...receipt,receipt:relative(root,receiptPath)};
}
