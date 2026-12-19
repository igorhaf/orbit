import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {randomInt,randomUUID} from 'node:crypto';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {Pool} from 'pg';
import {TrelloClient} from './trello-client';
import {TrelloSyncService} from './trello-sync.service';
import {trelloPluginDefinition} from './trello.plugin';
import {PluginRegistry} from '../../execution/registries';
import {cardsPlugin} from '../cards.plugin';
import type {Db} from '../../db';
import type {IntegrationObservation} from '../integration-observation';

test('Trello transport uses explicit credentials, rejects redirects and separates uncertain mutations',async()=>{
  const requests:Array<{url:URL;init?:RequestInit}>=[];
  const observations:IntegrationObservation[]=[];
  const client=new TrelloClient({TRELLO_KEY:'fixture-key',TRELLO_TOKEN:'fixture-token'},async(url,init)=>{
    requests.push({url:new URL(String(url)),init});
    return new Response(JSON.stringify({id:'card'}));
  },event=>observations.push(event));
  await client.request('cards','POST',{name:'Card fixture'});
  assert.equal(requests[0].url.origin,'https://api.trello.com');
  assert.equal(requests[0].url.searchParams.get('key'),'fixture-key');
  assert.equal(requests[0].init?.redirect,'error');
  assert.equal(new URLSearchParams(String(requests[0].init?.body)).has('token'),false);
  assert.equal(observations.length,1);
  assert.equal(observations[0].requestBytes,Buffer.byteLength(String(requests[0].init?.body)));
  assert.equal(observations[0].responseBytes,Buffer.byteLength(JSON.stringify({id:'card'})));
  assert.equal(observations[0].failed,false);
  assert.doesNotMatch(JSON.stringify(observations),/fixture-key|fixture-token|Card fixture/);
  assert.throws(()=>new TrelloClient({}).assertConfigured(),/não está configurada/);
  await assert.rejects(()=>client.request('../outside'),/inválido/);
  const uncertain=new TrelloClient({TRELLO_KEY:'fixture-key',TRELLO_TOKEN:'fixture-token'},async()=>{throw new Error('private URL');});
  await assert.rejects(()=>uncertain.request('cards','POST'),error=>Boolean(error&&typeof error==='object'&&'outcome' in error&&error.outcome==='unknown'&&!String(error).includes('private URL')));
});

test('Trello synchronization preserves board scope and reconciles uncertain creates in disposable PostgreSQL',{timeout:90000},async t=>{
  // The fixture never reads DATABASE_URL and exposes only a private Unix socket.
  const pgBin=process.env.ORBIT_TEST_PG_NATIVE_BIN||execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
  assert.match(execFileSync(join(pgBin,'postgres'),['--version'],{encoding:'utf8'}),/^postgres \(PostgreSQL\) (?:1[6-9]|[2-9]\d)\./);
  const directory=mkdtempSync(join(tmpdir(),'orbit-trello-pg-'));
  const data=join(directory,'data'),socket=join(directory,'sock');mkdirSync(socket,{mode:0o700});
  const port=randomInt(20000,60000);
  const pg=(name:string,args:string[])=>execFileSync(join(pgBin,name),args,{cwd:directory,env:{PATH:process.env.PATH||'/usr/bin:/bin',LC_ALL:'C'},stdio:'pipe',timeout:30000});
  const pool=new Pool({host:socket,port,user:'orbit_fixture',database:'postgres',ssl:false,max:4,connectionTimeoutMillis:3000});
  t.after(async()=>{try{await pool.end();if(existsSync(join(data,'postmaster.pid')))pg('pg_ctl',['-D',data,'-m','fast','-w','stop']);}finally{rmSync(directory,{recursive:true,force:true});}});
  pg('initdb',['-D',data,'-U','orbit_fixture','-A','trust','--no-locale','-E','UTF8','--no-sync']);
  pg('pg_ctl',['-D',data,'-l',join(directory,'postgres.log'),'-o',`-k ${socket} -p ${port} -c listen_addresses='' -c unix_socket_permissions=0700 -c fsync=off`,'-w','start']);
  const identity=(await pool.query("SELECT current_setting('data_directory') AS data,current_setting('listen_addresses') AS listen,inet_server_addr() AS inet")).rows[0];
  assert.equal(identity.data,data);assert.equal(identity.listen,'');assert.equal(identity.inet,null);
  await pool.query(`
    CREATE TABLE users(id uuid PRIMARY KEY);
    CREATE TABLE boards(id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users(id));
    CREATE TABLE lists(id uuid PRIMARY KEY,board_id uuid NOT NULL REFERENCES boards(id),archived_at timestamptz);
    CREATE TABLE cards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),list_id uuid NOT NULL REFERENCES lists(id),title varchar(300),description text DEFAULT '',due_date timestamptz,archived_at timestamptz,position double precision DEFAULT 0,updated_at timestamptz DEFAULT now(),card_revision integer DEFAULT 1,kind text DEFAULT 'normal',mirror_source_id uuid);
    CREATE TABLE vault_items(card_id uuid REFERENCES cards(id));
    CREATE TABLE record_card_links(card_id uuid REFERENCES cards(id),board_id uuid REFERENCES boards(id));
    CREATE TABLE labels(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),board_id uuid REFERENCES boards(id),name text,color text);
    CREATE TABLE card_labels(card_id uuid REFERENCES cards(id),label_id uuid REFERENCES labels(id),PRIMARY KEY(card_id,label_id));
  `);
  const migration=readFileSync(resolve(__dirname,'../../../sql/migrations/330_trello_sync.sql'),'utf8');
  await pool.query(migration);
  // The migration can also run over an existing Rumo installation.
  await pool.query(migration);
  const db={pool,query:async(sql:string,args:unknown[]=[])=> (await pool.query(sql,args)).rows,one:async(sql:string,args:unknown[]=[])=> (await pool.query(sql,args)).rows[0]??null} as unknown as Db;
  const [owner,other,board,otherBoard,list,otherList,local,vaultCard]=Array.from({length:8},()=>randomUUID());
  await pool.query('INSERT INTO users VALUES($1),($2)',[owner,other]);
  await pool.query('INSERT INTO boards VALUES($1,$2),($3,$4)',[board,owner,otherBoard,other]);
  await pool.query('INSERT INTO lists(id,board_id) VALUES($1,$2),($3,$4)',[list,board,otherList,otherBoard]);
  await pool.query("INSERT INTO cards(id,list_id,title,description,updated_at) VALUES($1,$2,'Local','Local body',now()),($3,$2,'Vault','Fixture secret must stay local',now())",[local,list,vaultCard]);
  await pool.query('INSERT INTO vault_items VALUES($1)',[vaultCard]);
  const remoteCards=new Map<string,Record<string,unknown>>();
  const calls:Array<{method:string;path:string;body:string}>=[];
  let lostResponse=false,serial=0,mayWrite=true;
  const client=new TrelloClient({TRELLO_KEY:'fixture-key',TRELLO_TOKEN:'fixture-token'},async(input,init)=>{
    const url=new URL(String(input)),path=url.pathname.slice(3),method=init?.method||'GET',body=String(init?.body||'');
    calls.push({method,path,body});
    if(path==='boards/remote')return Response.json({id:'remote',name:'Remote',closed:false});
    if(path==='lists/list')return Response.json({id:'list',name:'List',idBoard:'remote',closed:false});
    if(path==='lists/list/cards')return Response.json([...remoteCards.values()]);
    if(path==='cards'&&method==='POST'){
      const values=Object.fromEntries(new URLSearchParams(body)),id='remote'+(++serial);
      const card={id,...values,dateLastActivity:new Date(Date.now()+serial*1000).toISOString(),closed:false};
      remoteCards.set(id,card);
      if(lostResponse){lostResponse=false;throw new Error('simulated response loss');}
      return Response.json(card);
    }
    if(path.startsWith('cards/')){
      const id=path.split('/')[1],card=remoteCards.get(id);
      if(!card)return new Response(null,{status:404});
      if(method==='PUT')Object.assign(card,Object.fromEntries(new URLSearchParams(body)),{dateLastActivity:new Date(Date.now()+10000).toISOString()});
      return Response.json(card);
    }
    return new Response(null,{status:404});
  });
  const registry=new PluginRegistry('dev');registry.register(cardsPlugin);registry.register(trelloPluginDefinition);
  const service=new TrelloSyncService(db,{member:async(b:string,u:string)=>{assert.equal(b,board);assert.ok(u===owner||u===other);}} as never,{boardChanged:()=>{}} as never,registry,{boardPermission:async(_b:string,u:string)=>mayWrite&&u===owner} as never);
  Object.defineProperty(service,'client',{value:client});
  await assert.rejects(()=>service.connect(board,other,'remote'),/Sem permissão/);
  assert.equal(calls.length,0);
  const connection=await service.connect(board,owner,'remote') as {id:string};
  await service.mapList(list,owner,connection.id,'list');
  assert.equal(serial,1);
  assert.ok(!calls.some(call=>call.body.includes('Fixture+secret')));
  const mapped=(await pool.query('SELECT trello_card_id FROM trello_card_mappings WHERE orbit_card_id=$1',[local])).rows[0].trello_card_id;
  assert.equal(mapped,'remote1');
  await service.sync(connection.id);assert.equal(calls.filter(call=>call.method==='PUT').length,0,'unchanged update does not loop on PostgreSQL microsecond precision');
  await pool.query("UPDATE cards SET title='Changed locally',updated_at=now(),card_revision=2 WHERE id=$1",[local]);
  await service.sync(connection.id);assert.equal(calls.filter(call=>call.method==='PUT').length,1);
  await pool.query('UPDATE cards SET list_id=$2,updated_at=now(),card_revision=3 WHERE id=$1',[local,otherList]);
  remoteCards.set(mapped,{id:mapped,name:'Remote changed',desc:'Remote body',idList:'list',dateLastActivity:new Date(Date.now()+20000).toISOString(),closed:false});
  await service.sync(connection.id);
  assert.equal((await pool.query('SELECT list_id FROM cards WHERE id=$1',[local])).rows[0].list_id,otherList);
  const pending=randomUUID();
  await pool.query("INSERT INTO cards(id,list_id,title,description) VALUES($1,$2,'Pending','Safe body')",[pending,list]);
  lostResponse=true;
  await assert.rejects(()=>service.sync(connection.id),/Não foi possível conectar/);
  assert.equal(serial,2);
  await assert.rejects(()=>service.sync(connection.id),/sem confirmação/);
  assert.equal(serial,2,'ambiguity cannot create another external card');
  assert.equal((await service.pendingCreates(board,owner,connection.id)).length,1);
  await assert.rejects(()=>service.reconcileCreate(board,other,connection.id,{card_id:pending,trello_card_id:'remote2'}),/Sem permissão/);
  await service.reconcileCreate(board,owner,connection.id,{card_id:pending,trello_card_id:'remote2'});
  await service.sync(connection.id);
  assert.equal(serial,2);
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM trello_create_attempts')).rows[0].n,0);
  mayWrite=false;const before=calls.length;
  await assert.rejects(()=>service.sync(connection.id),/Sem permissão/);
  assert.equal(calls.length,before);
  registry.setEnabled('cards',false);
  assert.equal((await service.sync(connection.id)).status,'disabled');
  registry.setEnabled('cards',true);
  registry.setEnabled('trello',false);
  assert.equal((await service.sync(connection.id)).status,'disabled');
  assert.equal(calls.length,before);
});
