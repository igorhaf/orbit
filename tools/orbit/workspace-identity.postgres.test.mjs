import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { randomInt, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {assertPostgres16TestBin,pg16TestBin} from './pg16-test-bin.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const require = createRequire(join(root, 'workspace/app/package.json'));
const { Pool } = require('pg');
const pgBin = pg16TestBin();
const migrationPath = join(root, 'workspace/app/apps/api/sql/migrations/347_workspace_identity.sql');
const quote = value => `'${value.replaceAll("'", "'\\''")}'`;

async function isolatedPostgres(t) {
  assertPostgres16TestBin(pgBin);
  if (!existsSync(join(pgBin, 'initdb')) || !existsSync(join(pgBin, 'pg_ctl'))) throw new Error('Native PostgreSQL 16 binaries are required; never fall back to DATABASE_URL.');
  // pg reads PG* defaults lazily even when host/user/database are explicit.
  // This test file has its own Node process; restore inherited values at teardown.
  const inherited = Object.entries(process.env).filter(([key]) => key.startsWith('PG') || key === 'DATABASE_URL');
  for (const [key] of inherited) delete process.env[key];
  t.after(() => { for (const [key, value] of inherited) process.env[key] = value; });
  const directory = mkdtempSync(join(tmpdir(), 'orbit-card-revisions-pg-'));
  const data = join(directory, 'database'), socket = join(directory, 'socket');
  mkdirSync(socket, { mode: 0o700 });
  const env = { PATH: process.env.PATH || '/usr/bin:/bin', HOME: directory, LC_ALL: 'C', LANG: 'C', TZ: 'UTC' };
  const port = randomInt(20_000, 60_000);
  const pg = (binary, args) => execFileSync(join(pgBin, binary), args, { env, cwd: directory, encoding: 'utf8', timeout: 30_000, stdio: 'pipe' });
  let pool;
  t.after(async () => {
    try { if (pool) await pool.end(); }
    finally {
      // The path comes only from this test's mkdtemp, never from external configuration.
      if (existsSync(join(data, 'postmaster.pid'))) pg('pg_ctl', ['-D', data, '-m', 'immediate', '-w', '-t', '20', 'stop']);
      rmSync(directory, { recursive: true, force: true });
    }
  });
  pg('initdb', ['-D', data, '-U', 'orbit_fixture', '-A', 'trust', '--encoding=UTF8', '--locale=C', '--no-instructions', '--no-sync']);
  pg('pg_ctl', ['-D', data, '-l', join(directory, 'postgres.log'), '-w', '-t', '20', '-o', `-k ${quote(socket)} -p ${port} -c listen_addresses='' -c fsync=off`, 'start']);
  pool = new Pool({ host: socket, port, user: 'orbit_fixture', database: 'postgres', password: 'ephemeral-fixture-unused', ssl: false, max: 4, connectionTimeoutMillis: 3000, options: '-c statement_timeout=5000' });
  const identity = (await pool.query("SELECT current_setting('data_directory') AS data_directory,current_setting('listen_addresses') AS listen_addresses,inet_server_addr() AS inet,current_user AS actor")).rows[0];
  assert.equal(realpathSync(identity.data_directory), realpathSync(data));
  assert.equal(identity.listen_addresses, ''); assert.equal(identity.inet, null); assert.equal(identity.actor, 'orbit_fixture');
  return {pool,pg,socket,port,directory};
}

test('T11 isolated Workspace numbering, recovery and history',async t=>{
  const {pool,pg,socket,port,directory}=await isolatedPostgres(t);
  const query=(sql,args)=>pool.query(sql,args);
  const first=async(sql,args)=>(await query(sql,args)).rows[0];
  await query(`CREATE TABLE cards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),title text);
    CREATE TABLE project_environments(id text PRIMARY KEY);
    CREATE TABLE git_repositories(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),relative_path text);
    CREATE TABLE git_card_commits(card_id uuid,repository_id uuid,sha text,branch text);
    CREATE TABLE card_runs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),card_id uuid,card_revision int);
    CREATE TABLE card_ai_runs(LIKE card_runs INCLUDING ALL);
    CREATE TABLE git_pipeline_runs(id uuid PRIMARY KEY);
    CREATE TABLE operational_agents(owner_id uuid,namespace text,agent_key text);
    CREATE TABLE operational_agent_runs(id uuid PRIMARY KEY);
    CREATE TABLE card_revisions(card_id uuid,revision int);
    INSERT INTO project_environments VALUES ('local');
    INSERT INTO cards(title) VALUES('legacy');`);
  const legacy=await first('SELECT id FROM cards');
  const migration=readFileSync(migrationPath,'utf8');
  const client=await pool.connect();
  try {
    for(const scope of ['OFFICIAL','HOMOLOG']){
      await client.query('BEGIN');
      await client.query("SELECT set_config('orbit.identity_namespace',$1,true)",[scope]);
      await client.query(migration);
      const {rows}=await client.query("SELECT code FROM workspace_identities WHERE kind='CARD'");
      if(scope==='OFFICIAL')assert.equal(rows[0].code,'CARD-00001');
      else assert.match(rows[0].code,/^HOMOLOG[A-F0-9]+-CARD-00001$/);
      await client.query('ROLLBACK');
    }
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
  await query(migration);
  const code=async id=>(await first("SELECT code FROM workspace_identities WHERE kind='CARD' AND entity_key=$1",[id])).code;
  const initial=await code(legacy.id);
  assert.match(initial,/^DEV[A-F0-9]+-CARD-00001$/);
  await assert.rejects(query("UPDATE workspace_identity_clock SET high_water=0 WHERE kind='CARD'"),/rewind/);
  await assert.rejects(query('TRUNCATE workspace_identity_clock CASCADE'),/append only/);
  const insert=()=>first("INSERT INTO cards(title) VALUES('new') RETURNING id");
  const cards=await Promise.all(Array.from({length:40},insert));
  assert.equal(new Set(await Promise.all(cards.map(c=>code(c.id)))).size,40);
  await query("UPDATE cards SET title='renamed' WHERE id=$1",[legacy.id]);
  assert.equal(await code(legacy.id),initial);
  await assert.rejects(query('UPDATE cards SET id=gen_random_uuid() WHERE id=$1',[legacy.id]),/Immutable/);
  await assert.rejects(query("DELETE FROM workspace_identities"),/append only/);
  const repo=await first("INSERT INTO git_repositories(relative_path) VALUES('src') RETURNING id");
  await query('INSERT INTO card_revisions VALUES($1,1)',[legacy.id]);
  const run=await first('INSERT INTO card_runs(card_id,card_revision) VALUES($1,1) RETURNING id',[legacy.id]);
  await query("INSERT INTO git_card_commits SELECT $1,$2,repeat(letter,40),'feature/demo' FROM unnest(ARRAY['a','b','c']) letter",[legacy.id,repo.id]);
  await query("INSERT INTO workspace_components(registry_key) VALUES('architecture.registry')");
  await query("INSERT INTO operational_agents VALUES($1,'demo','agent')",[randomUUID()]);
  await query("INSERT INTO workspace_delivery_refs(card_id,revision,repository_id,run_id,relative_path,branch,result_sha,manifest_sha256,release_id) VALUES($1,1,$2,$3,'src','feature/demo',repeat('c',40),repeat('d',64),$4)",[legacy.id,repo.id,run.id,randomUUID()]);
  assert.equal((await first('SELECT count(DISTINCT kind) AS n FROM workspace_identities')).n,'7');
  const receipt=(id,sha)=>query(`INSERT INTO workspace_delivery_refs(card_id,revision,repository_id,run_id,relative_path,branch,result_sha,manifest_sha256)
    VALUES($1,1,$2,$3,'src','feature/demo',$4,repeat('a',64))`,[legacy.id,repo.id,id,sha]);
  await assert.rejects(receipt(randomUUID(),'a'.repeat(40)),/Invalid delivery/);
  await assert.rejects(receipt(run.id,'deadbeef'),/Invalid delivery/);
  await assert.rejects(receipt(run.id,'f'.repeat(40)),/Invalid delivery/);
  await receipt(run.id,'a'.repeat(40));
  await receipt(run.id,'b'.repeat(40));
  await query("UPDATE git_repositories SET relative_path='moved'");
  assert.equal((await first("SELECT count(*) AS n FROM workspace_delivery_refs WHERE relative_path='src'")).n,'3');

  const args=['-h',socket,'-p',String(port),'-U','orbit_fixture'];
  const backup=join(directory,'snapshot.dump');
  pg('pg_dump',[...args,'-Fc','-f',backup,'postgres']);
  await query("SELECT workspace_reconcile_identity('CARD',99999)");
  const removed=await insert();
  await query('DELETE FROM cards WHERE id=$1',[removed.id]);
  await assert.rejects(query('INSERT INTO cards(id) VALUES($1)',[removed.id]),/duplicate key/);
  const receiptFloor=await first("SELECT * FROM workspace_identity_reservations WHERE kind='CARD'");
  assert.equal(receiptFloor.reserved,'100000');
  pg('createdb',[...args,'restored']);
  pg('pg_restore',[...args,'--exit-on-error','-d','restored',backup]);
  const restored=new Pool({host:socket,port,user:'orbit_fixture',database:'restored',max:1});
  try {
    const reservations=(await query("SELECT * FROM workspace_identity_reservations ORDER BY kind")).rows;
    const recover=rows=>restored.query('SELECT workspace_restore_reservations($1)',[JSON.stringify(rows)]);
    await assert.rejects(recover(reservations.slice(1)),/Incomplete/);
    await assert.rejects(recover(reservations.map(row=>({...row,prefix:'OTHER-'}))),/no rows/);
    await recover(reservations);
    await recover(reservations);
    await restored.query("SELECT workspace_reconcile_identity('CARD',10)");
    await restored.query("INSERT INTO cards(title) VALUES('after restore')");
    const rows=(await restored.query("SELECT code FROM workspace_identities WHERE kind='CARD' ORDER BY serial_no")).rows;
    assert.equal(rows[0].code,initial);
    assert.equal(rows.at(-1).code,receiptFloor.prefix+'CARD-100001');
  } finally {await restored.end()}
});

test('T11 Workspace migrations, board projection and scoped searches',async t=>{
  const {pool}=await isolatedPostgres(t);
  const api=join(root,'workspace/app/apps/api');
  const {migrateVersions}=require('./apps/api/src/migrations.ts');
  const {createBoardFixture}=require('./apps/api/src/test-support/board-fixture.ts');
  const {getBoardCardsWithCardsPlugin}=require('./apps/api/src/plugins/cards-board-cards.ts');
  const {searchCards,searchCardsAdvanced}=require('./apps/api/src/plugins/cards-search.ts');
  const query=async(sql,args)=>(await pool.query(sql,args)).rows;
  const one=async(sql,args)=>(await query(sql,args))[0];
  const host={query,one,pool,includeIdentity:true};
  for(const file of ['schema.sql','pre-022-compat.sql'])await pool.query(readFileSync(join(api,'sql',file),'utf8'));
  await migrateVersions(pool);
  await migrateVersions(pool);
  const actor=(await one("INSERT INTO users(name,email,password_hash) VALUES('Fixture','dev@example.invalid','x') RETURNING id")).id;
  const board=await createBoardFixture(host,'Identity',actor);
  await query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[board,actor]);
  const list=await one("INSERT INTO lists(board_id,title,position) VALUES($1,'Ready',0) RETURNING id",[board]);
  const card=await one("INSERT INTO cards(list_id,title) VALUES($1,'Sample') RETURNING id",[list.id]);
  const [item]=await getBoardCardsWithCardsPlugin(host,board,actor,true);
  assert.equal(item.id,card.id);
  assert.match(item.card_code,/CARD-00001$/);
  assert.match(item.project_code,/PRJ-/);
  const {WorkspaceIdentity}=require('./apps/web/components/workspace-identity.tsx');
  const {createElement}=require('react');
  const {renderToStaticMarkup}=require('react-dom/server');
  const sha='abcdef01'+'9'.repeat(32);
  for(const compact of [true,false]){
    const render=card=>renderToStaticMarkup(createElement(WorkspaceIdentity,{card,compact}));
    assert.match(render(item),/V001/);
    assert.ok(render(item).includes(item.project_code));
    assert.ok(render(item).includes(item.card_code));
    assert.equal(render({}),'');
    const html=render({...item,latest_commit:sha});
    assert.ok(html.includes('>abcdef01<') && html.includes(sha));
    assert.equal(html.includes('Copiar '+sha),!compact);
  }
  const project=await one("INSERT INTO ai_projects(owner_id,name,local_path) VALUES($1,'Fixture','/fixture') RETURNING id",[actor]);
  await query('UPDATE boards SET ai_default_project_id=$1 WHERE id=$2',[project.id,board]);
  const repo=await one("INSERT INTO git_repositories(owner_id,project_id,name,branches) VALUES($1,$2,'Example',ARRAY['main']) RETURNING id",[actor,project.id]);
  await query("INSERT INTO git_card_commits(card_id,repository_id,sha,branch,title) VALUES($1,$2,$3,'main','test')",[card.id,repo.id,sha]);
  await query(`INSERT INTO workspace_delivery_refs(card_id,revision,repository_id,relative_path,branch,result_sha,manifest_sha256,tag_ref,release_id)
    VALUES($1,1,$2,'.','main',$3,repeat('a',64),'v0.0.1-dev',gen_random_uuid())`,[card.id,repo.id,sha]);
  const {PostgresGitStore}=require('./apps/api/src/infrastructure/git-store.ts');
  const store=new PostgresGitStore(host);
  for(const history of [await store.cardHistory(card.id), await store.cardCommits(card.id,0,10)]){
    assert.match(history[0].repository_code,/REPO-/);
    assert.equal(history[0].delivery_refs[0].tag_ref,'v0.0.1-dev');
    assert.match(history[0].delivery_refs[0].release,/REL-/);
  }
  const [updated]=await getBoardCardsWithCardsPlugin(host,board,actor,true);
  assert.equal(updated.latest_commit,sha);
  assert.equal(updated.card_code,item.card_code);
  for(const term of [item.card_code,item.project_code]){
    assert.equal((await searchCards(host,actor,term)).cards[0].id,card.id);
    assert.equal((await searchCardsAdvanced(host,actor,{q:term})).cards[0].card_code,item.card_code);
    assert.equal((await searchCards(host,randomUUID(),term)).cards.length,0);
    assert.equal((await searchCardsAdvanced(host,randomUUID(),{q:term})).cards.length,0);
  }
});
