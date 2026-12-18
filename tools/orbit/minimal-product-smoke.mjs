#!/usr/bin/env node
// Exercise the real approved generator, isolated PostgreSQL and scaffold hosts.
// The product and credentials are synthetic, and no runtime is registered.
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtemp,readFile,rm,symlink,rename,cp} from 'node:fs/promises';
import {createServer} from 'node:net';
import {join,relative,resolve} from 'node:path';
import {tmpdir,userInfo} from 'node:os';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {execute} from './generate.mjs';
import {loadWorkspaceConfig} from './workspace-config.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const config=loadWorkspaceConfig(root);
const forge=resolve(root,config.runtimes.find(runtime=>runtime.id==='dev').app);
const require=createRequire(join(forge,'package.json'));
const {Pool}=require('pg');
const {chromium}=require('playwright');
const pgBin=execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
const basicEnv={PATH:process.env.PATH||'/usr/bin:/bin',HOME:process.env.HOME||tmpdir(),LANG:'C.UTF-8',NEXT_TELEMETRY_DISABLED:'1',NODE_OPTIONS:'--max-old-space-size=1536'};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const exec=(file,args,options={})=>execFileSync(file,args,{env:basicEnv,stdio:'pipe',timeout:180000,...options});
const localPort=async()=>{
 const server=createServer();await new Promise((res,rej)=>{server.once('error',rej);server.listen(0,'127.0.0.1',res)});
 const port=server.address().port;await new Promise(res=>server.close(res));return port;
};
async function waitHttp(url,child){
 for(let attempt=0;attempt<60;attempt++){
  if(child.exitCode!==null)throw new Error('Generated runtime terminated before health check');
  try{const response=await fetch(url,{signal:AbortSignal.timeout(1500)});if(response.ok)return;}catch{/* wait for the local listener */}
  await delay(500);
 }
 throw new Error('Generated runtime health timeout');
}
async function stop(child){
 if(!child)return;
 const exited=()=>child.exitCode!==null||child.signalCode!==null;
 if(exited())return;
 const done=new Promise(res=>child.once('exit',res));
 child.kill('SIGTERM');await Promise.race([done,delay(4000)]);
 if(!exited()){
  child.kill('SIGKILL');await Promise.race([done,delay(4000)]);
  if(!exited())throw new Error('Generated runtime did not terminate');
 }
}

const generationRoot=await mkdtemp(join(root,'.orbit-minimal-smoke-'));
const sandbox=await mkdtemp(join(tmpdir(),'orbit-minimal-smoke-'));
const product=join(sandbox,'product'),data=join(sandbox,'db');
let databaseStarted=false,pool,api,web,browser,result;
try{
 const webPort=await localPort(),apiPort=await localPort(),dbPort=await localPort();
 const slug=`goal001-minimal-${randomBytes(4).toString('hex')}`;
 const generated=await execute('generate',['product',slug,'--target',relative(root,join(generationRoot,'product')),'--plugins','none','--web-port',String(webPort),'--api-port',String(apiPort),'--write'],{root,config});
 assert.equal(generated.mode,'written');assert.deepEqual(generated.profile.plugins.enabled,[]);
 const original=join(generationRoot,'product');
 const manifest=JSON.parse(await readFile(join(original,'generation.manifest.json'),'utf8'));
 for(const entry of manifest.files)assert.equal(digest(await readFile(join(original,entry.path))),entry.sha256,entry.path);
 // Move the synthetic tree out of the repository before starting any test processes.
 try{await rename(original,product)}catch(error){if(error.code!=='EXDEV')throw error;await cp(original,product,{recursive:true});await rm(original,{recursive:true,force:true});}
 const app=join(product,'app'),apiDir=join(app,'apps/api'),webDir=join(app,'apps/web');
 await symlink(join(forge,'node_modules'),join(app,'node_modules'),'dir');
 exec(join(pgBin,'initdb'),['-D',data,'-A','trust','--no-locale','-E','UTF8']);
 exec(join(pgBin,'pg_ctl'),['-D',data,'-l',join(sandbox,'pg.log'),'-o',`-k ${sandbox} -p ${dbPort} -c listen_addresses='' -c unix_socket_permissions=0700`,'-w','start']);databaseStarted=true;
 const databaseUrl=`postgresql://${encodeURIComponent(userInfo().username)}@localhost:${dbPort}/postgres?host=${encodeURIComponent(sandbox)}`;
 pool=new Pool({connectionString:databaseUrl,max:1});
 await pool.query(await readFile(join(apiDir,'sql/migrations/001_core_host.sql'),'utf8'));
 const email='root@minimal-fixture.invalid',password=randomBytes(24).toString('hex'),inventorySecret=randomBytes(32).toString('hex');
 exec(process.execPath,[join(forge,'node_modules/typescript/bin/tsc'),'-p','tsconfig.json'],{cwd:apiDir});
 const apiOrigin=`http://127.0.0.1:${apiPort}`;
 api=spawn(process.execPath,['dist/apps/api/src/main.js'],{cwd:apiDir,env:{...basicEnv,DATABASE_URL:databaseUrl,PORT:String(apiPort),HOST:'127.0.0.1',ORBIT_ROOT_NAME:'Synthetic ROOT',ORBIT_ROOT_EMAIL:email,ORBIT_ROOT_PASSWORD:password,ORBIT_RUNTIME_INVENTORY_SECRET:inventorySecret},stdio:'ignore'});
 await waitHttp(apiOrigin+'/health',api);
 const login=await fetch(apiOrigin+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});assert.equal(login.status,200);
 const {token}=await login.json();assert.ok(token);
 const authorized={headers:{authorization:`Bearer ${token}`}};
 const registered=await fetch(apiOrigin+'/plugins',authorized);assert.equal(registered.status,200);assert.deepEqual(await registered.json(),[]);
 for(const route of ['/cards','/ai','/architecture-observability'])assert.equal((await fetch(apiOrigin+route,authorized)).status,404,route);
 assert.equal((await fetch(apiOrigin+'/plugins')).status,401);
 // Sign the actual canonical Core contract, without using real credentials or data.
 const workspace=resolve(root,config.runtimes.find(runtime=>runtime.id==='prod').app);
 const workspaceRequire=createRequire(join(workspace,'package.json'));
 process.env.TSX_TSCONFIG_PATH=join(workspace,'apps/api/tsconfig.json');
 workspaceRequire('reflect-metadata');workspaceRequire('tsx/cjs');
 const {inventoryHeaders}=workspaceRequire(join(workspace,'apps/api/src/access/environment-inventory-auth.ts'));
 const signed=()=>inventoryHeaders(slug,inventorySecret);
 const inventoryRequest=await fetch(apiOrigin+'/plugins',{headers:signed()});assert.equal(inventoryRequest.status,200);
 const inventory=await inventoryRequest.json();assert.equal(inventory.runtime.id,slug);assert.equal(inventory.runtime.sourcePackageVersion,manifest.source.version);assert.equal(inventory.runtime.host,'metadata');assert.deepEqual(inventory.plugins,[]);
 const replay=signed();assert.equal((await fetch(apiOrigin+'/plugins',{headers:replay})).status,200);assert.equal((await fetch(apiOrigin+'/plugins',{headers:replay})).status,401);
 for(const headers of [inventoryHeaders('other-runtime',inventorySecret),inventoryHeaders(slug,'z'.repeat(32)),inventoryHeaders(slug,inventorySecret,Date.now()-60_000),{...signed(),authorization:`Bearer ${token}`},{...signed(),'x-orbit-simulated-role':'ROOT'}])assert.equal((await fetch(apiOrigin+'/plugins',{headers})).status,401);
 assert.equal((await fetch(apiOrigin+'/auth/me',{headers:signed()})).status,401);

 const tables=(await pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows.map(row=>row.tablename);
 assert.deepEqual(tables,['host_role_permissions','host_roles','host_sessions','host_user_roles','host_users']);
 const webEnv={...basicEnv,NODE_ENV:'production',ORBIT_API_URL:apiOrigin};
 const next=join(forge,'node_modules/next/dist/bin/next');
 exec(process.execPath,[next,'build','--webpack'],{cwd:webDir,env:webEnv});
 web=spawn(process.execPath,[next,'start','--hostname','127.0.0.1','--port',String(webPort)],{cwd:webDir,env:webEnv,stdio:'ignore'});
 const webOrigin=`http://127.0.0.1:${webPort}`;await waitHttp(webOrigin,web);
 // Exercise the Workspace registry consumer against the living generated host.
 // Its secret is synthetic; the normal four services and their data are untouched.
 const previousSecret=process.env.ORBIT_RUNTIME_INVENTORY_SECRET,previousRoot=process.env.ORBIT_ROOT_DIR;
 process.env.ORBIT_RUNTIME_INVENTORY_SECRET=inventorySecret;process.env.ORBIT_ROOT_DIR=root;
 let workspaceInventory;
 try{
  const {ReleaseOperationsService}=workspaceRequire(join(workspace,'apps/api/src/plugins/environment-management/runtime/release-operations.ts'));
  const service=new ReleaseOperationsService();
  workspaceInventory=await service.environment({id:slug,name:'Synthetic product',path:app,apiUrl:apiOrigin+'/health',webUrl:webOrigin,webPort,monitoringOnly:true,coreManifest:{sourcePackageVersion:manifest.source.version,version:inventory.runtime.core.version,pluginApiVersion:inventory.runtime.core.pluginApiVersion}});
  assert.equal(workspaceInventory.runtime.coreVersionSource,'live');assert.equal(workspaceInventory.runtime.sourcePackageVersion,manifest.source.version);assert.equal(workspaceInventory.runtime.coreVersionAligned,true);assert.equal(workspaceInventory.runtime.pluginInventorySource,'live');assert.deepEqual(workspaceInventory.runtime.plugins,[]);assert.equal(workspaceInventory.processManagementAvailable,false);assert.equal(workspaceInventory.services.length,2);assert.ok(workspaceInventory.services.every(item=>item.health==='healthy'));
 }finally{if(previousSecret===undefined)delete process.env.ORBIT_RUNTIME_INVENTORY_SECRET;else process.env.ORBIT_RUNTIME_INVENTORY_SECRET=previousSecret;if(previousRoot===undefined)delete process.env.ORBIT_ROOT_DIR;else process.env.ORBIT_ROOT_DIR=previousRoot;}

 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage();await page.goto(webOrigin,{waitUntil:'domcontentloaded'});
 await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Senha',{exact:true}).fill(password);await page.getByRole('button',{name:'Entrar',exact:true}).click();
 await page.getByText('Nenhum plugin registrado.',{exact:true}).waitFor({timeout:15000});
 await page.getByRole('button',{name:'Sair',exact:true}).click();await page.getByRole('heading',{name:'Entrar na Orbita',exact:true}).waitFor({timeout:15000});
 result={schemaVersion:1,observedAt:new Date().toISOString(),syntheticProduct:true,sourceVersion:manifest.source.version,sourceCommit:manifest.source.commit,approvalFingerprint:manifest.source.approvalFingerprint,manifestFilesVerified:manifest.files.length,enabledPlugins:[],postgresVersion:(await pool.query('SHOW server_version')).rows[0].server_version,isolatedTables:tables,apiBuild:'PASS',webBuild:'PASS',checks:{health:true,authentication:true,authorizedRegistryEmpty:true,unauthenticatedRegistryDenied:true,optionalRoutesAbsent:true,browserLogin:true,browserCompositionEmpty:true,browserLogout:true,signedInventory:true,replayDenied:true,wrongAudienceDenied:true,wrongSecretDenied:true,expiredSignatureDenied:true,mixedCredentialsDenied:true,simulationDenied:true,unrelatedRouteDenied:true,workspaceInventory:true},workspaceInventory:{coreVersionSource:workspaceInventory.runtime.coreVersionSource,sourcePackageVersion:workspaceInventory.runtime.sourcePackageVersion,coreVersionAligned:workspaceInventory.runtime.coreVersionAligned,serviceStates:workspaceInventory.services.map(({name,state,health})=>({name,state,health})),processManagementAvailable:workspaceInventory.processManagementAvailable},registered:false};
}finally{
 const cleanup=await Promise.allSettled([browser?.close(),stop(web),stop(api),pool?.end()]);
 if(databaseStarted)exec(join(pgBin,'pg_ctl'),['-D',data,'-w','stop','-m','fast']);
 await rm(sandbox,{recursive:true,force:true});await rm(generationRoot,{recursive:true,force:true});
 const failure=cleanup.find(item=>item.status==='rejected');if(failure)throw failure.reason;
}
console.log(JSON.stringify(result));
