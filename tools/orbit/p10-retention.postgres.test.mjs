import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {randomInt} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../..',import.meta.url));
const req=createRequire(join(root,'forge/app/package.json'));
const {Pool}=req('pg');
test('bounded telemetry expiry in an isolated database preserves recent evidence', {timeout:60000}, async()=>{
 const dir=mkdtempSync(join(tmpdir(),'orbit-p10-')),data=join(dir,'db'),socket=join(dir,'socket'),port=randomInt(20000,60000);mkdirSync(socket);
 const bin=process.env.ORBIT_TEST_PG16_BIN||execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
 const pg=(name,args)=>execFileSync(join(bin,name),args,{cwd:dir,env:{PATH:'/usr/bin:/bin',HOME:dir,LC_ALL:'C'},timeout:30000,stdio:'pipe'});
 let pool,started=false;
 try{
  pg('initdb',['-D',data,'-U','fixture','-A','trust','--encoding=UTF8','--locale=C','--no-instructions','--no-sync']);
  pg('pg_ctl',['-D',data,'-l',join(dir,'log'),'-w','-t','20','-o',`-k ${socket} -p ${port} -c listen_addresses='' -c unix_socket_permissions=0700 -c fsync=off`,'start']);started=true;
  pool=new Pool({host:socket,port,user:'fixture',database:'postgres',max:1});
  const q=async(sql)=> (await pool.query(sql)).rows;
  const server=(await q("SELECT current_setting('data_directory') AS dir,inet_server_addr() AS addr"))[0];assert.equal(realpathSync(server.dir),realpathSync(data));assert.equal(server.addr,null);
  const files=[['forge/app/apps/api/src/runtime-resource-history.ts',1000],['forge/app/apps/api/src/integration-observation-collector.ts',10000]];
  for(const [file,limit] of files){
   const source=readFileSync(resolve(root,file),'utf8');const match=source.match(/WITH expired AS \(SELECT[\s\S]*?DELETE FROM (?:runtime_resource_samples|integration_transport_observations) r USING expired e WHERE [^`]+/);assert.ok(match,file);const sql=match[0];
   const tables=[...sql.matchAll(/SELECT (?:instance_id,bucket|id) FROM ([a-z_]+) WHERE observed_at/g)].map(x=>x[1]);assert.ok(tables.length);
   await q('BEGIN');for(const table of tables){await q(`CREATE TEMP TABLE ${table}(id bigint PRIMARY KEY,instance_id bigint,bucket bigint,observed_at timestamptz,UNIQUE(instance_id,bucket))`);await q(`INSERT INTO ${table} SELECT n,n,n,now()-interval '31 days' FROM generate_series(1,${limit+1}) n`);await q(`INSERT INTO ${table} VALUES (${limit+2},${limit+2},${limit+2},now()-interval '30 days'),(${limit+3},${limit+3},${limit+3},now())`)}
   await q("CREATE TEMP TABLE immutable_evidence(id bigint PRIMARY KEY,observed_at timestamptz)");await q("INSERT INTO immutable_evidence VALUES (1,now()-interval '90 days') ON CONFLICT(id) DO NOTHING");await q("INSERT INTO immutable_evidence VALUES (1,now()-interval '90 days') ON CONFLICT(id) DO NOTHING");
   await q(sql);for(const table of tables)assert.equal(Number((await q(`SELECT count(*) AS n FROM ${table}`))[0].n),3);await q(sql);for(const table of tables)assert.equal(Number((await q(`SELECT count(*) AS n FROM ${table}`))[0].n),2);assert.equal(Number((await q('SELECT count(*) AS n FROM immutable_evidence'))[0].n),1);await q('ROLLBACK');
  }
 }finally{if(pool)await pool.end();if(started)pg('pg_ctl',['-D',data,'-m','fast','-w','stop']);rmSync(dir,{recursive:true,force:true});}
});
