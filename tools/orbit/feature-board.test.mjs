import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,readdirSync,readFileSync,rmSync,symlinkSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {isolatedPostgres} from './pg16-fixture.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url));
const require=createRequire(join(root,'workspace/app/package.json'));

test('N10 DEV • board selection before and after Workspace identifiers',async t=>{
  const pool=await isolatedPostgres(t);
  const api=join(root,'workspace/app/apps/api');
  const {applyVersionedMigrations,migrateVersions}=require('./apps/api/src/migrations.ts');
  const {createBoardFixture}=require('./apps/api/src/test-support/board-fixture.ts');
  const {getBoardCardsWithCardsPlugin}=require('./apps/api/src/plugins/cards-board-cards.ts');
  const {searchCards,searchCardsAdvanced}=require('./apps/api/src/plugins/cards-search.ts');
  const query=async(sql,args)=>(await pool.query(sql,args)).rows;
  const one=async(sql,args)=>(await query(sql,args))[0];
  const host={query,one,pool,includeIdentity:true};
  for(const file of ['schema.sql','pre-022-compat.sql'])await pool.query(readFileSync(join(api,'sql',file),'utf8'));

  const prefix=mkdtempSync(join(tmpdir(),'feature-board-'));
  t.after(()=>rmSync(prefix,{recursive:true,force:true}));
  const directory=join(api,'sql/migrations');
  for(const file of readdirSync(directory)){
    if(/^\d+_.*\.sql$/.test(file)&&Number(file.split('_')[0])<=342)symlinkSync(join(directory,file),join(prefix,file));
  }
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await applyVersionedMigrations(client,prefix);
    await client.query('COMMIT');
  } finally{client.release()}
   const actor=(await one("INSERT INTO users(name,email,password_hash) VALUES('Fixture','dev@example.invalid','x') RETURNING id")).id;
  const board=await createBoardFixture(host,'Identity',actor);
  await query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[board,actor]);
  const list=await one("INSERT INTO lists(board_id,title,position) VALUES($1,'Ready',0) RETURNING id",[board]);
  const card=await one("INSERT INTO cards(list_id,title) VALUES($1,'Sample') RETURNING id",[list.id]);

  const ready=async()=> (await one("SELECT to_regclass('public.workspace_identities') IS NOT NULL AS present")).present;
  // The production route checks membership before calling the SQL projection.
  const boardRead=async(user=actor)=>{
    const authorized=await one('SELECT 1 FROM authorized_board_members WHERE board_id=$1 AND user_id=$2',[board,user]);
    if(!authorized)return [];
    return getBoardCardsWithCardsPlugin(host,board,user,await ready());
  };
  assert.deepEqual(await boardRead(randomUUID()),[]);
  const lookup=async(user)=>searchCards({...host,includeIdentity:await ready()},user,'Sample');
  const advanced=async(user)=>searchCardsAdvanced({...host,includeIdentity:await ready()},user,{q:'Sample'});
  assert.equal(await ready(),false);
  assert.match((await one('SELECT max(version) AS last FROM schema_migrations')).last,/^342_/);
  const failed=async promise=>assert.rejects(promise,error=>error.code==='42P01'&&error.message.includes('workspace_identities'));
  await failed(getBoardCardsWithCardsPlugin(host,board,actor,true));
  await failed(searchCards(host,actor,'Sample'));
  await failed(searchCardsAdvanced(host,actor,{q:'Sample'}));
  t.diagnostic('342 · 42P01 confirmado no quadro, na busca simples e na busca avançada');
  const [old]=await boardRead();
  assert.equal(old.id,card.id);
  assert.equal(old.card_code,undefined);
  assert.equal((await lookup(actor)).cards[0].id,card.id);
  assert.equal((await advanced(actor)).cards[0].id,card.id);
  assert.equal((await lookup(randomUUID())).cards.length,0);
  assert.equal((await advanced(randomUUID())).cards.length,0);
  t.diagnostic('342 · compatibilidade de quadro e buscas OK, visitante 0 Cards');
  await migrateVersions(pool);
  assert.equal(await ready(),true);
  const [item]=await boardRead();
  assert.equal(item.id,old.id);
  assert.match(item.card_code,/CARD-00001$/);
  assert.match(item.project_code,/PRJ-/);
  t.diagnostic('347 · mesmo UUID e códigos preenchidos, buscas por código e isolamento');
  for(const term of [item.card_code,item.project_code]){
    assert.equal((await searchCards(host,actor,term)).cards[0].id,card.id);
    assert.equal((await searchCardsAdvanced(host,actor,{q:term})).cards[0].card_code,item.card_code);
    assert.equal((await searchCards(host,randomUUID(),term)).cards.length,0);
    assert.equal((await searchCardsAdvanced(host,randomUUID(),{q:term})).cards.length,0);
  }
});
