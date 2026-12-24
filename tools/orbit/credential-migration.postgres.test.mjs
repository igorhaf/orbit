import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {randomUUID,randomInt} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,realpathSync,rmSync,readdirSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';

const root=fileURLToPath(new URL('../..',import.meta.url));
const app=resolve(root,'forge/app'),req=createRequire(join(app,'package.json'));

test('credential migration over isolated HTTP and PostgreSQL: refusal, retry and encrypted recovery', {timeout:60000}, async()=>{
  const dir=mkdtempSync(join(tmpdir(),'orbit-credential-migration-'));
  const data=join(dir,'db'),socket=join(dir,'socket'),port=randomInt(20000,60000);
  const envFile=join(dir,'api.env'),secondaryEnv=join(dir,'secondary.env'),backupDir=join(dir,'recovery');
  mkdirSync(socket,{mode:0o700});
  const bin=process.env.ORBIT_TEST_PG16_BIN||execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
  const pg=(name,args)=>execFileSync(join(bin,name),args,{cwd:dir,env:{PATH:'/usr/bin:/bin',HOME:dir,LC_ALL:'C',TZ:'UTC'},encoding:'utf8',timeout:30000,stdio:'pipe'});
  // All credentials, files and configuration used by this process are synthetic.
  const synthetic={smtp:'fixture-smtp-secret',oauth:'fixture-oauth-token',delivery:'fixture-deploy-secret',plugin:'fixture-plugin-secret'};
  const key='fixture-only-encryption-key-with-32-characters';
  const previousEnv={...process.env};
  const observations=[],receipts=[];
  let db,server,started=false;
  const originalLog=console.log;
  try{
    pg('initdb',['-D',data,'-U','fixture','-A','trust','--encoding=UTF8','--locale=C','--no-instructions','--no-sync']);
    pg('pg_ctl',['-D',data,'-l',join(dir,'server.log'),'-w','-t','20','-o',`-k ${socket} -p ${port} -c listen_addresses='' -c unix_socket_permissions=0700 -c fsync=off`,'start']);
    started=true;
    for(const name of Object.keys(process.env))delete process.env[name];
    Object.assign(process.env,{PATH:'/usr/bin:/bin',TSX_TSCONFIG_PATH:join(app,'apps/api/tsconfig.json'),DOTENV_CONFIG_PATH:envFile,
      ORBIT_ENV:'development',ORBIT_CREDENTIAL_MIGRATION_APPLY:'development',ORBIT_CREDENTIAL_ENV_PATHS:`${envFile},${secondaryEnv}`,
      ORBIT_CREDENTIAL_MIGRATION_BACKUP_DIR:backupDir,ORBIT_API_ENV_FILE:envFile,ORBIT_WEB_ENV_FILE:join(dir,'web.env'),
      DATABASE_URL:`postgresql://fixture@localhost/postgres?host=${encodeURIComponent(socket)}&port=${port}`,
      JWT_SECRET:key,ORBIT_SECRET_KEY:key,VAULT_ENCRYPTION_KEY:key});
    const originalEnv=`ORBIT_ENV=development\nSMTP_PASSWORD=${synthetic.smtp}\nORBIT_FIXTURE_TOKEN=${synthetic.plugin}\nORBIT_FIXTURE_MODE=fixture-mode\n`;
    for(const path of [envFile,secondaryEnv])writeFileSync(path,originalEnv,{mode:0o600});
    req('tsx/cjs/api').register();
    const from=name=>req(join(app,'apps/api/src',name));
    const {Db}=from('db.ts'),{SecretVault}=from('secrets.ts');
    const {FeaturesService,SINGLE_EMAIL}=from('features.ts'),{AccessService,AccessGuard}=from('access/access.ts');
    const {EnvironmentSettingsController}=from('env-settings.ts'),{PluginRegistry}=from('execution/registries.ts');
    const {resolveVaultReference}=from('credential-store.ts');
    const {migrateIntegrationCredentials}=from('migrate-integration-credentials.ts');
    const jwt=req('jsonwebtoken'),express=req('express'),{parse}=req('dotenv');
    db=new Db();
    const actual=await db.one("SELECT current_setting('data_directory') AS dir,inet_server_addr() AS inet");
    assert.equal(realpathSync(actual.dir),realpathSync(data));assert.equal(actual.inet,null);
    await db.query(`CREATE TABLE users(id uuid PRIMARY KEY,name text,email text UNIQUE,is_root boolean NOT NULL DEFAULT false,disabled boolean NOT NULL DEFAULT false,session_version int NOT NULL DEFAULT 0);
      CREATE TABLE access_roles(id text PRIMARY KEY,name text,permissions text[]); CREATE TABLE access_grants(user_id uuid,role_id text,scope_type text,scope_id text);
      CREATE TABLE access_groups(id uuid,permissions text[]); CREATE TABLE access_group_members(group_id uuid,user_id uuid); CREATE TABLE access_user_exceptions(user_id uuid,permission_id text,effect text); CREATE TABLE access_permission_settings(permission_id text,enabled boolean);
      CREATE TABLE access_audit(id bigserial PRIMARY KEY,actor_id uuid,action text NOT NULL,target text,scope_type text,scope_id uuid);
      CREATE TABLE integration_connections(id uuid PRIMARY KEY,owner_id uuid,plugin_id text,display_name text,credentials_encrypted text,metadata jsonb DEFAULT '{}',updated_at timestamptz DEFAULT now());
      CREATE TABLE delivery_credentials(id uuid PRIMARY KEY,owner_id uuid,name text,kind text,encrypted_value text);`);
    for(const migration of ['010_vault.sql','022_vault_categories.sql','023_vault_category_icons_order.sql','038_vault_card_titles.sql','345_credential_migration_recovery.sql'])await db.query(readFileSync(join(app,'apps/api/sql/migrations',migration),'utf8'));
    const migrations=join(app,'apps/api/sql/migrations');
    for(const name of readdirSync(migrations).sort().filter(name=>/^(33[12389]|34[0-4]|346)_/.test(name))){
      await db.query(readFileSync(join(migrations,name),'utf8'));
    }
    const owner=randomUUID(),reader=randomUUID(),connection=randomUUID(),delivery=randomUUID(),vault=new SecretVault();
    await db.query('INSERT INTO users(id,name,email,is_root,session_version) VALUES($1,$2,$3,true,2),($4,$5,$6,false,0)',[owner,'Fixture ROOT',SINGLE_EMAIL,reader,'Fixture reader','reader@example.invalid']);
    await db.query("INSERT INTO integration_connections(id,owner_id,plugin_id,display_name,credentials_encrypted) VALUES($1,$2,'google','Fixture OAuth',$3)",[connection,owner,vault.seal({access_token:synthetic.oauth,scope:'fixture'})]);
    await db.query("INSERT INTO delivery_credentials VALUES($1,$2,'Fixture deploy','SSH_PASSWORD',$3)",[delivery,owner,vault.seal({value:synthetic.delivery})]);
    const registry=new PluginRegistry('dev');registry.register({id:'credential_fixture',name:'Credential fixture',version:'1.0.0',configuration:[{key:'ORBIT_FIXTURE_TOKEN',label:'Token',secret:true},{key:'ORBIT_FIXTURE_MODE',label:'Mode',secret:false}]});
    const access=new AccessService(db),guard=new AccessGuard(access,db),controller=new EnvironmentSettingsController(new FeaturesService(db),registry,undefined,db);
    const {IntegrationObservationCollector}=from('integration-observation-collector.ts');
    const {MonitoringService}=from('monitoring.ts');
    const collector=new IntegrationObservationCollector(db);
    const api=express();
    api.use(new MonitoringService(db,undefined,collector.record).requestMiddleware);
    api.use(express.json());let interrupt=true;
    // Actual AccessGuard and settings controller; the catalog mount and fault injection belong to the fixture.
    api.use((request,response)=>{void access.runRequest(async()=>{
      const start=performance.now();let status=200,result;
      try{
        await guard.canActivate({switchToHttp:()=>({getRequest:()=>request})});
        const id=request.path.split('/').at(-1);
        if(request.method==='PATCH'&&interrupt){interrupt=false;status=503;result={message:'Synthetic interruption'};}
        else if(request.path==='/plugins')result={plugins:registry.catalog()};
        else if(request.path==='/settings/environment')result=request.method==='GET'?await controller.list(request):await controller.update(request,request.body);
        else if(request.path==='/settings/environment/plugins/credential_fixture')result=request.method==='GET'?await controller.pluginSettings(request,id):await controller.updatePlugin(request,id,request.body);
        else{status=404;result={};}
      }catch(error){status=error.getStatus?.()||500;result={message:'Request rejected'};}
      observations.push({method:request.method,route:request.path,status,durationMs:Math.round(performance.now()-start)});
      response.status(status).json(result);
    });});
    server=api.listen(0,'127.0.0.1');await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}`;process.env.ORBIT_CREDENTIAL_API_URL=base;
    const token=jwt.sign({sub:reader},key);
    assert.equal((await fetch(base+'/settings/environment')).status,401);
    assert.equal((await fetch(base+'/settings/environment',{method:'PATCH',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({values:{SMTP_PASSWORD:'refused'},clear:[]})})).status,403);
    assert.equal(parse(readFileSync(envFile,'utf8')).SMTP_PASSWORD,synthetic.smtp);
    console.log=value=>receipts.push(String(value));
    await db.query('UPDATE users SET is_root=false WHERE id=$1',[owner]);
    await assert.rejects(migrateIntegrationCredentials,/ROOT ativo não encontrado/);
    await db.query('UPDATE users SET is_root=true WHERE id=$1',[owner]);
    const count=async()=>Number((await db.one('SELECT count(*) FROM vault_items')).count);
    assert.equal(await count(),0);
    assert.equal(readFileSync(envFile,'utf8'),originalEnv);
    // Stop at the first rename, after the transaction has committed and before any file changes.
    const pending=async()=>db.one('SELECT plan_encrypted FROM credential_migration_recovery');
    await assert.rejects(()=>migrateIntegrationCredentials(async()=>{
      assert.equal(await count(),4);
      assert.ok(await pending());
      await assert.rejects(migrateIntegrationCredentials,/já em andamento/);
      throw new Error('fixture before rename');
    }),/fixture before rename/);
    assert.equal(readFileSync(envFile,'utf8'),originalEnv);
    assert.ok(!readdirSync(dir).some(name=>name.endsWith('.tmp')));
    const encryptedPlan=(await pending()).plan_encrypted;
    const plan=vault.open(encryptedPlan);
    assert.equal(await resolveVaultReference(db,plan.references.SMTP_PASSWORD,owner),synthetic.smtp);
    for(const path of [envFile,secondaryEnv])writeFileSync(path,originalEnv.replace(synthetic.smtp,'fixture-changed'));
    await assert.rejects(migrateIntegrationCredentials,/alterada durante a recuperação/);
    for(const path of [envFile,secondaryEnv])writeFileSync(path,originalEnv);
    assert.equal(await count(),4);
    await assert.rejects(migrateIntegrationCredentials,/HTTP 503/);
    assert.equal((await pending()).plan_encrypted,encryptedPlan);
    const file=parse(readFileSync(envFile,'utf8'));
    assert.equal(file.SMTP_PASSWORD,plan.references.SMTP_PASSWORD);
    const after=await count();assert.equal(after,4);
    assert.equal(file.ORBIT_FIXTURE_MODE,'fixture-mode');
    assert.equal(await resolveVaultReference(db,file.SMTP_PASSWORD,owner),synthetic.smtp);
    await assert.rejects(()=>resolveVaultReference(db,file.SMTP_PASSWORD,reader),/não autorizada/);
    const recoveryFiles=readdirSync(backupDir);assert.equal(recoveryFiles.length,1);
    const recovery=join(backupDir,recoveryFiles[0]);assert.equal(statSync(recovery).mode&0o777,0o600);
    const envelope=readFileSync(recovery,'utf8');const original=vault.open(envelope);
    assert.equal(parse(original.environment[envFile]).SMTP_PASSWORD,synthetic.smtp);
    assert.equal(vault.open(original.connections[0].credentials_encrypted).access_token,synthetic.oauth);
    assert.equal(vault.open(original.delivery[0].encrypted_value).value,synthetic.delivery);
    const persistedConnection=vault.open((await db.one('SELECT credentials_encrypted FROM integration_connections WHERE id=$1',[connection])).credentials_encrypted);
    const persistedDelivery=vault.open((await db.one('SELECT encrypted_value FROM delivery_credentials WHERE id=$1',[delivery])).encrypted_value);
    assert.equal(await resolveVaultReference(db,persistedConnection.access_token,owner),synthetic.oauth);
    assert.equal(await resolveVaultReference(db,persistedDelivery.value,owner),synthetic.delivery);
    delete process.env.SMTP_PASSWORD;delete process.env.ORBIT_FIXTURE_TOKEN;
    // A secondary file can still contain the original value after an interrupted replacement.
    writeFileSync(secondaryEnv,originalEnv,{mode:0o600});
    await migrateIntegrationCredentials();
    assert.equal(await count(),after,'retry must not create additional notebooks');
    assert.equal(parse(readFileSync(envFile,'utf8')).SMTP_PASSWORD,file.SMTP_PASSWORD);
    assert.equal(parse(readFileSync(secondaryEnv,'utf8')).SMTP_PASSWORD,file.SMTP_PASSWORD);
    assert.equal(process.env.SMTP_PASSWORD,synthetic.smtp,'retry must apply persisted reference after interrupted PATCH');
    assert.equal(process.env.ORBIT_FIXTURE_TOKEN,synthetic.plugin,'retry must apply plugin reference');
    await migrateIntegrationCredentials();assert.equal(await count(),after);
    assert.equal(await pending(),null);
    await collector.onModuleDestroy();
    const events=await db.query('SELECT * FROM integration_transport_observations');
    const origins=events.filter(e=>e.component==='credential_migration');
    const destinations=events.filter(e=>e.component==='credential_migration_api');
    const audit=await db.query('SELECT action,target,scope_type FROM access_audit ORDER BY id');
    const transport=receipts.map(line=>JSON.parse(line)).filter(receipt=>receipt.type==='credential-migration-transport');
    assert.deepEqual(transport.map(r=>[r.method,r.statusCode]),observations.slice(2).map(r=>[r.method,r.status]));
    assert.ok(transport.every(r=>r.side==='origin'&&r.requestBytes===null&&r.responseBytes===null&&r.durationMs>=0));
    assert.ok(transport.some(r=>r.statusCode===503&&r.failed));
    assert.equal(origins.length,transport.length);
    assert.equal(destinations.length,transport.length);
    assert.equal(new Set(origins.map(e=>e.operation_id)).size,transport.length);
    for(const receipt of transport){
      const origin=origins.find(e=>e.id===receipt.id);
      const destination=destinations.find(e=>e.id===receipt.operationId);
      assert.equal(origin.operation_id,destination.id);
      for(const side of [origin,destination]){
        assert.equal(side.status_code,receipt.statusCode);
        assert.equal(side.failed,receipt.failed);
        assert.equal(side.method,receipt.method);
        assert.ok(side.duration_ms>=0);
        assert.equal(side.request_bytes,null);
        assert.equal(side.response_bytes,null);
      }
    }
    const sanitized=JSON.stringify({receipts,observations,audit,events,encryptedPlan});
    for(const value of [...Object.values(synthetic),key,token]){assert.ok(!sanitized.includes(value),'receipt must not contain synthetic secret');assert.ok(!envelope.includes(value),'backup must be encrypted');}
    assert.ok(audit.some(entry=>entry.action==='access.denied'));
    assert.ok(audit.some(entry=>entry.action==='vault.credential.resolved'));
    originalLog(JSON.stringify({notebooks:after,preRenameRecovery:true,concurrentRefused:true,driftRefused:true,oamPairs:origins.length,initialInterruption:503,denials:[401,403],nonRootCommandRefused:true,retries:2,secondaryFileRecovered:true,nonSecretFieldPreserved:true,originTransportReceipts:transport.length,destinationStatuses:observations.map(o=>o.status),auditActions:[...new Set(audit.map(a=>a.action))],sanitized:true}));
  }finally{
    console.log=originalLog;
    if(server)await new Promise(resolve=>server.close(resolve));
    await db?.pool.end();
    for(const name of Object.keys(process.env))delete process.env[name];Object.assign(process.env,previousEnv);
    if(started)pg('pg_ctl',['-D',data,'-m','fast','-w','stop']);
    rmSync(dir,{recursive:true,force:true});
  }
});
