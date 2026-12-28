import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {mkdtemp,rm,access} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import test from 'node:test';
import {isolatedPostgres} from './pg16-fixture.mjs';

test('T02 starts the ExampleB API against a fresh database without contextual capabilities',{timeout:120000},async t=>{
  const pool=await isolatedPostgres(t);
  const folder=await mkdtemp(join(tmpdir(),'orbit-context-disabled-'));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  const app=join(import.meta.dirname,'../../products/example-b/app');
  const tsx=join(app,'node_modules/tsx/dist/cli.mjs');
  const api=join(app,'apps/api');
  const {host,port,user}=pool.options;
  const database='orbit_restore_tests_'+randomBytes(8).toString('hex');
  await pool.query('CREATE DATABASE '+database);
  const databaseUrl=`postgresql://${user}@localhost:${port}/${database}?host=${encodeURIComponent(host)}`;
  const env={PATH:process.env.PATH,HOME:folder,LANG:'C.UTF-8',ORBIT_ENV:'development',DATABASE_URL:databaseUrl,
    ORBIT_TEST_ISOLATED_DATABASE:database};
  const launch=[tsx,'--tsconfig',join(api,'tsconfig.json')];
  execFileSync(process.execPath,[...launch,join(app,'scripts/prepare-test-database.ts')],
    {cwd:folder,env,timeout:60000,stdio:'pipe'});
  const listener=createServer();
  listener.listen(0,'127.0.0.1');
  await once(listener,'listening');
  const httpPort=listener.address().port;
  await new Promise(resolve=>listener.close(resolve));
  const origin=`http://127.0.0.1:${httpPort}`;
  const email='exampleB-context-disabled@fixture.invalid',password=randomBytes(24).toString('hex');
  Object.assign(env,{ORBIT_BOOTSTRAP_ROOT_NAME:'ROOT de ensaio',ORBIT_BOOTSTRAP_ROOT_EMAIL:email,
    ORBIT_BOOTSTRAP_ROOT_PASSWORD:password,ORBIT_SEED_DEFAULT_BOARDS:'false'});
  execFileSync(process.execPath,[...launch,join(api,'src/seed.ts')],{cwd:folder,env,timeout:30000,stdio:'pipe'});
  const child=spawn(process.execPath,['--import',join(app,'node_modules/tsx/dist/loader.mjs'),join(api,'src/main.ts')],{
    cwd:folder,env:{...env,TSX_TSCONFIG_PATH:join(api,'tsconfig.json'),API_PORT:String(httpPort),API_HOST:'127.0.0.1',
      JWT_SECRET:randomBytes(32).toString('hex')},
    detached:true,stdio:['ignore','ignore','pipe'],
  });
  const exited=once(child,'exit');
  t.after(async()=>{
    if(child.exitCode!==null||child.signalCode!==null)return;
    process.kill(-child.pid,'SIGTERM');
    await Promise.race([exited,delay(5000)]);
    if(child.exitCode===null&&child.signalCode===null)process.kill(-child.pid,'SIGKILL');
    await exited;
  });
  let diagnostics='';
  child.stderr.setEncoding('utf8').on('data',chunk=>{diagnostics=(diagnostics+chunk).slice(-1500);});
  let health;
  for(let i=0;i<80;i++){
    if(child.exitCode!==null||child.signalCode!==null)assert.fail('ExampleB API exited during startup: '+diagnostics);
    health=await fetch(origin+'/health',{signal:AbortSignal.timeout(500)}).catch(()=>null);
    if(health?.ok)break;
    await delay(250);
  }
  assert.equal(health?.status,200,'ExampleB API health check');
  const login=await fetch(origin+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email,password})});
  assert.ok(login.ok,`Synthetic ROOT login returned ${login.status}`);
  const {token}=await login.json();
  assert.ok(token);
  const headers={authorization:'Bearer '+token};
  const read=await fetch(origin+'/workspaces',{headers});
  assert.equal(read.status,200);
  assert.ok(Array.isArray(await read.json()));
  const blocked=await fetch(origin+'/ai/queue',{headers});
  assert.equal(blocked.status,409);
  assert.match((await blocked.json()).message,/desativad|indisponível|não está instalado/i);
  const client=new pool.constructor({connectionString:databaseUrl,max:1});
  try{
    const {rows:[row]}=await client.query("SELECT to_regnamespace('orbit_ucs') AS context_schema");
    assert.equal(row.context_schema,null);
  }finally{await client.end();}
  for(const path of ['.git','data/cards','.orbit/knowledge'])await assert.rejects(access(join(folder,path)),{code:'ENOENT'});
  t.diagnostic(JSON.stringify({health:health.status,login:login.status,groups:read.status,ai:blocked.status,
    contextSchema:false,projectionPaths:false,isolatedPostgres:true}));
});
