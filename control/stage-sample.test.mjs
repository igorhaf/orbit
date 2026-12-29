import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {withFixtureDatabases} from './fixture-postgres.mjs';
import {digest,readSample,planSample,applySample} from './stage-sample.mjs';
import {selection,sourceOptions,createStageGroup} from './refresh-stage.mjs';
import {root} from './stage-layout.mjs';
import {checkStageIdentity} from './prepare-stages.mjs';

test('only stable local sources and exact non-production slots are accepted',()=>{
  const pin='a'.repeat(64);
  for(const args of [['--plan','workspace-prod'],['--plan','core-dev'],['--plan','fixture-hom','prod'],
    ['--apply','workspace-dev'],['--apply','workspace-hom','yes'],['--prepare','fixture-dev',pin],
    ['--group','workspace-dev'],['--group','workspace-prod',pin],['--apply','fixture-hom',pin]])
    assert.throws(()=>selection(args));
  for(const slot of ['forge-hom','forge-dev','workspace-dev','workspace-hom']){
    for(const mode of ['--apply','--group'])assert.equal(selection([mode,slot,pin]).slot,slot);
  }
  const env={DATABASE_URL:'postgresql://test:fixture@localhost:5432/orbit_native_dev'};
  assert.equal(sourceOptions('forge',env).database,'orbit_native_dev');
  assert.throws(()=>sourceOptions('workspace',env));
  assert.throws(()=>sourceOptions('forge',{...env,ORBIT_STAGE:'dev'}));
  for(const url of [env.DATABASE_URL+'?host=/tmp',env.DATABASE_URL.replace('localhost','remote.invalid')])
    assert.throws(()=>sourceOptions('forge',{DATABASE_URL:url}));
  const plan={stage:'hom',namespace:'HOMOLOG',role:'app_fixture_hom',pgPort:25012,database:'orbita_fixture_hom'};
  const state={db:plan.database,port:plan.pgPort,role:plan.role,namespace:plan.namespace,network:'',local:true,
    restricted:true,readonly:'on',recovery:false};
  checkStageIdentity(plan,state);
  for(const patch of [{namespace:'DEV'},{local:false},{restricted:false},{db:'orbit_fixture'}])
    assert.throws(()=>checkStageIdentity(plan,{...state,...patch}));
  assert.throws(()=>checkStageIdentity({...plan,stage:'prod'},state));
});

test('masked native rows, replays, conflicts, retention and rollback in isolated PostgreSQL',async()=>{
  await withFixtureDatabases(async (source,target)=>{
    const db=await target.connect(),src=await source.connect();
    const api=join(root,'products/dev/workspace/apps/api');
    const {applyVersionedMigrations}=createRequire(import.meta.url)(join(api,'dist/migrations.js'));
    const slot='workspace-dev',scope=digest([slot,'fixture']),context={slot,scope,commit:'test'};
    const projects=new Map([['orbit','Workspace']]);
    try{
      await src.query(`CREATE TABLE boards(id uuid DEFAULT gen_random_uuid(),title text,project_environment_id text,
        is_inbox boolean DEFAULT false,is_collection boolean DEFAULT false,closed_at timestamptz);
        CREATE TABLE lists(id uuid DEFAULT gen_random_uuid(),board_id uuid,title text,parent_list_id uuid,
          position float8,is_completion_list boolean DEFAULT false,archived_at timestamptz);
        CREATE TABLE cards(id uuid DEFAULT gen_random_uuid(),list_id uuid,title text,description text,
          position float8,completed boolean DEFAULT false,archived_at timestamptz);
        INSERT INTO boards(title,project_environment_id,is_inbox) VALUES('Secret','orbit',false),('Secret','orbit',true);
        INSERT INTO lists(board_id,title,position) SELECT id,'Secret',1 FROM boards;
        INSERT INTO lists(board_id,title,position,parent_list_id) SELECT board_id,'Secret',2,id FROM lists;
        INSERT INTO cards(list_id,title,description,position) SELECT id,'Secret','Token',1 FROM lists`);
      const snapshot=async()=>{
        await src.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
        try{return await readSample(src,slot,scope,projects)}finally{await src.query('ROLLBACK')}
      };
      await assert.rejects(readSample(src,slot,scope,projects),/source-not-read-only/);
      const initial=await snapshot();
      assert.deepEqual([initial.boards.length,initial.lists.length,initial.cards.length],[1,2,2]);
      assert.doesNotMatch(JSON.stringify(initial),/Secret|Token/);
      await db.query('BEGIN');
      await db.query("SET LOCAL orbit.identity_namespace='DEV'");
      for(const name of ['schema.sql','pre-022-compat.sql'])await db.query(readFileSync(join(api,'sql',name),'utf8'));
      await applyVersionedMigrations(db,join(api,'sql/migrations'));
      await db.query(`INSERT INTO users(name,email,password_hash,email_verified,is_root) VALUES ('Demo','sample@example.test','disabled',true,true)`);
      const empty=await planSample(db,context,{boards:[],lists:[],cards:[]});
      assert.equal(empty.summary.action,'current');
      const fresh=await planSample(db,context,initial);
      assert.equal(fresh.summary.action,'group');
      assert.equal((await db.query('SELECT id FROM workspaces')).rowCount,0);
      await assert.rejects(applySample(db,fresh,fresh.summary.pin),/sample-plan-changed/);
      const post=async(path,body,token)=>{
        if(path==='/auth/login')return {user:{id:fresh.owner,is_root:true},token:'local'};
        assert.equal(path,'/workspaces');
        assert.equal(token,'local');
        return (await db.query('INSERT INTO workspaces(name,owner_id) VALUES($1,$2) RETURNING id',[body.name,fresh.owner])).rows[0];
      };
      await createStageGroup(db,fresh.owner,post,{});
      await assert.rejects(createStageGroup(db,fresh.owner,post,{}),/sample-plan-changed/);
      const first=await planSample(db,context,initial);
      assert.notEqual(first.summary.pin,fresh.summary.pin);
      assert.equal(first.summary.action,'prepare');
      await db.query("INSERT INTO project_environments(id,name) VALUES('orbit','Workspace')");
      await db.query("INSERT INTO boards(title,owner_id,workspace_id,project_environment_id) VALUES($1,$2,$3,'orbit')",
        [initial.boards[0].title,first.owner,first.group]);
      await db.query('COMMIT');
      const sync=async (sample,rollback=false)=>{
        await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE');
        try{
          const plan=await planSample(db,context,sample);
          await assert.rejects(applySample(db,plan,'wrong'),/sample-plan-changed/);
          await applySample(db,plan,plan.summary.pin);
          assert.equal((await planSample(db,context,sample)).summary.action,'current');
          await db.query(rollback?'ROLLBACK':'COMMIT');
          return plan.summary;
        }catch(e){await db.query('ROLLBACK');throw e}
      };
      await sync(initial,true);
      assert.equal((await db.query('SELECT count(*)::int n FROM cards')).rows[0].n,0);
      await sync(initial);
      assert.equal((await db.query("SELECT count(*)::int n FROM workspace_identities WHERE kind='CARD' AND code LIKE 'DEV%'")).rows[0].n,2);
      assert.equal((await planSample(db,context,initial)).summary.action,'current');
      await db.query('BEGIN');
      await db.query("UPDATE boards SET title='Nome local' WHERE project_environment_id='orbit'");
      await assert.rejects(planSample(db,context,initial),/stage-board-conflict/);
      await db.query('ROLLBACK');
      await src.query('UPDATE cards SET completed=true,archived_at=now()');
      const updated=await snapshot();
      assert.equal((await sync(updated)).counts.cards.update,2);
      assert.equal((await db.query('SELECT count(*)::int n FROM cards WHERE completed AND archived_at IS NOT NULL')).rows[0].n,2);
      await db.query("UPDATE cards SET title='Editado localmente' WHERE id=$1",[initial.cards[0].id]);
      const conflict=await planSample(db,context,updated);
      assert.equal(conflict.summary.action,'review');
      assert.equal(conflict.summary.counts.cards.conflicts,1);
      await assert.rejects(applySample(db,conflict,conflict.summary.pin),/sample-plan-changed/);
      await src.query('DELETE FROM cards');
      assert.equal((await planSample(db,context,await snapshot())).summary.counts.retained,2);
      assert.equal((await db.query('SELECT count(*)::int n FROM cards')).rows[0].n,2);
      await assert.rejects(planSample(db,{...context,scope:'changed'},initial),/source-or-target-changed/);
    }finally{db.release(true);src.release(true)}
  });
});

test('Forge HOM accepts ordinary boards without an environment registry and keeps local work separate',async()=>{
  await withFixtureDatabases(async (source,target)=>{
    const db=await target.connect(),src=await source.connect();
    const api=join(root,'products/dev/forge/apps/api');
    const {applyVersionedMigrations}=createRequire(import.meta.url)(join(api,'dist/migrations.js'));
    const slot='forge-hom',scope=digest([slot,'fixture']),context={slot,scope,commit:'test'};
    try{
      await src.query(`CREATE TABLE boards(id uuid DEFAULT gen_random_uuid(),is_inbox boolean DEFAULT false,
        is_collection boolean DEFAULT false,closed_at timestamptz);
        CREATE TABLE lists(id uuid DEFAULT gen_random_uuid(),board_id uuid,parent_list_id uuid,
          position float8,is_completion_list boolean DEFAULT false,archived_at timestamptz);
        CREATE TABLE cards(id uuid DEFAULT gen_random_uuid(),list_id uuid,position float8,completed boolean,archived_at timestamptz);
        INSERT INTO boards DEFAULT VALUES;
        INSERT INTO lists(board_id,position) SELECT id,1 FROM boards;
        INSERT INTO cards(list_id,position,completed) SELECT id,1,false FROM lists`);
      await src.query('BEGIN READ ONLY');
      const sample=await readSample(src,slot,scope,new Map());
      await src.query('ROLLBACK');
      await db.query('BEGIN');
      await db.query("SET LOCAL orbit.identity_namespace='HOMOLOG'");
      for(const name of ['schema.sql','pre-022-compat.sql'])await db.query(readFileSync(join(api,'sql',name),'utf8'));
      await applyVersionedMigrations(db,join(api,'sql/migrations'));
      await db.query(`INSERT INTO users(name,email,password_hash,email_verified,is_root) VALUES ('Demo','test@example.test','disabled',true,true);
        INSERT INTO workspaces(name,owner_id) SELECT 'Local',id FROM users WHERE is_root;
        INSERT INTO boards(title,owner_id,workspace_id) SELECT 'Local',owner_id,id FROM workspaces`);
      await db.query('SET LOCAL search_path=pg_catalog,public');
      const proposal=await planSample(db,context,sample);
      assert.equal(proposal.summary.action,'apply');
      await applySample(db,proposal,proposal.summary.pin);
      assert.equal((await planSample(db,context,sample)).summary.action,'current');
      assert.equal((await db.query("SELECT count(*)::int n FROM boards WHERE title='Local'")).rows[0].n,1);
      assert.equal((await db.query("SELECT count(*)::int n FROM board_members WHERE role='owner'")).rows[0].n,1);
      await db.query('COMMIT');
    }finally{db.release(true);src.release(true)}
  });
});
