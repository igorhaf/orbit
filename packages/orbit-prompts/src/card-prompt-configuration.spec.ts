import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {Pool,type QueryResultRow} from 'pg';
import {CardPromptConfiguration,effectiveCardPromptSettings,requireCommentPromptSettings} from './card-prompt-configuration';

class Rejection extends Error {
  constructor(message:string,readonly status:number){super(message);}
}
function reject(message:string,status=400):never{throw new Rejection(message,status);}
const status=(code:number)=>(error:unknown)=>error instanceof Rejection&&error.status===code;

test('card settings prefer local overrides and require a complete selection for comment jobs',()=>{
  const card={ai_project_id:null,ai_model:'card-model',ai_effort:null,ai_execution_mode:'planning' as const,
    ai_default_project_id:'board-project',ai_default_model:'board-model',ai_default_effort:null,
    project_ai_default_model:'project-model',project_ai_default_effort:'high' as const,
    user_ai_default_model:'global-model',user_ai_default_effort:'low' as const};
  assert.deepEqual(requireCommentPromptSettings(effectiveCardPromptSettings(card),reject),
    {projectId:'board-project',model:'card-model',effort:'high'});
  assert.throws(()=>requireCommentPromptSettings(effectiveCardPromptSettings({...card,ai_default_project_id:null}),reject),status(409));
});

const testDirectory=process.env.ORBIT_REGRESSION_DATA_DIRECTORY;
test('configuration writes serialize independent patches and preserve project and label rules in PostgreSQL',
  {skip:!testDirectory||!process.env.DATABASE_URL},async()=>{
  const connectionString=process.env.DATABASE_URL;
  const admin=new Pool({connectionString,max:1});
  const schema='prompt_config_'+randomUUID().replaceAll('-','');
  let pool:Pool|undefined;
  let schemaCreated=false;
  try{
    const identity=(await admin.query("SELECT current_setting('data_directory') AS path,current_setting('listen_addresses') AS listen,inet_server_addr() AS address")).rows[0];
    assert.deepEqual(identity,{path:testDirectory,listen:'',address:null});
    await admin.query(`CREATE SCHEMA ${schema}`);
    schemaCreated=true;
    pool=new Pool({connectionString,max:4,options:`-c search_path=${schema}`});
    const active=pool;
    const db={pool:active,query:async<T extends QueryResultRow=QueryResultRow>(query:string,args?:unknown[])=>(await active.query<T>(query,args)).rows,
      one:async<T extends QueryResultRow=QueryResultRow>(query:string,args?:unknown[]):Promise<T|null>=>(await active.query<T>(query,args)).rows[0]??null};
    await db.query(`
      CREATE TABLE users(id uuid PRIMARY KEY,ai_default_model text,ai_default_effort text);
      CREATE TABLE ai_projects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid,name text,local_path text,is_internal_orbit boolean,
        ai_default_model text,ai_default_effort text,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),UNIQUE(owner_id,local_path));
      CREATE TABLE boards(id uuid PRIMARY KEY,ai_default_project_id uuid REFERENCES ai_projects,ai_default_model text,ai_default_effort text,closed_at timestamptz);
      CREATE TABLE board_members(board_id uuid,user_id uuid,role text);
      CREATE TABLE lists(id uuid PRIMARY KEY,board_id uuid,archived_at timestamptz);
      CREATE TABLE cards(id uuid PRIMARY KEY,list_id uuid,ai_project_id uuid REFERENCES ai_projects,ai_model text,ai_effort text,
        ai_execution_mode text DEFAULT 'planning',archived_at timestamptz,updated_at timestamptz DEFAULT now());
      CREATE TABLE labels(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),board_id uuid,name text,color text);
      CREATE TABLE card_labels(card_id uuid,label_id uuid,PRIMARY KEY(card_id,label_id));`);
    const [owner,other,board,list,card,second]=Array.from({length:6},()=>randomUUID());
    await db.query('INSERT INTO users(id) VALUES($1),($2)',[owner,other]);
    await db.query('INSERT INTO boards(id) VALUES($1)',[board]);
    await db.query("INSERT INTO board_members VALUES($1,$2,'owner'),($1,$3,'member')",[board,owner,other]);
    await db.query('INSERT INTO lists(id,board_id) VALUES($1,$2)',[list,board]);
    await db.query('INSERT INTO cards(id,list_id) VALUES($1,$3),($2,$3)',[card,second,list]);
    const configs=new CardPromptConfiguration(db,reject);
    const project=await configs.createProject(owner,{name:'Projeto',localPath:'/fixture/project',internal:false});
    const foreign=await configs.createProject(other,{name:'Outro',localPath:'/fixture/foreign',internal:false});
    assert.equal((await configs.createProject(owner,projectInput(),true)).id,project.id);
    function projectInput(){return {name:'Projeto',localPath:'/fixture/project',internal:false};}
    await Promise.all([configs.updateGlobal(owner,{ai_default_model:'model'}),configs.updateGlobal(owner,{ai_default_effort:'high'})]);
    assert.deepEqual(await configs.globalSettings(owner),{ai_default_model:'model',ai_default_effort:'high'});
    await configs.updateGlobal(owner,{ai_default_model:''});
    assert.deepEqual(await configs.globalSettings(owner),{ai_default_model:null,ai_default_effort:'high'});

    await assert.rejects(configs.updateBoard(board,other,{ai_default_project_id:foreign.id}),status(403));
    await assert.rejects(configs.updateBoard(board,owner,{ai_default_project_id:foreign.id}),status(404));
    await configs.updateBoard(board,owner,{ai_default_project_id:project.id});
    await Promise.all([configs.updateCard(card,board,owner,{ai_model:'card-model'}),configs.updateCard(card,board,owner,{ai_effort:'low'})]);
    const patched=await db.one('SELECT ai_model,ai_effort FROM cards WHERE id=$1',[card]);
    assert.deepEqual(patched,{ai_model:'card-model',ai_effort:'low'});
    assert.deepEqual(await db.one('SELECT count(*)::int AS n FROM labels WHERE board_id=$1',[board]),{n:1});
    assert.deepEqual(await db.one('SELECT count(*)::int AS n FROM card_labels'),{n:2});
    await assert.rejects(configs.updateCard(card,board,owner,{ai_project_id:foreign.id}),status(404));
    await assert.rejects(configs.updateCard(card,randomUUID(),owner,{ai_model:'foreign-board'}),status(404));
    await assert.rejects(configs.updateCard(card,board,owner,{ai_execution_mode:'unsupported'}),status(400));
    await configs.updateBoard(board,owner,{ai_default_project_id:null});
    assert.deepEqual(await db.one('SELECT count(*)::int AS n FROM card_labels'),{n:0});

    const pin=await configs.createProject(owner,{name:'workspace DEV · abcdef123456',localPath:'/fixture/repository-context/workspace/'+'abcdef123456'.padEnd(40,'0'),internal:true});
    await configs.updateBoard(board,owner,{ai_default_project_id:pin.id});
    await configs.updateCard(card,board,owner,{ai_project_id:pin.id});
    assert.deepEqual(await db.one('SELECT ai_project_id FROM cards WHERE id=$1',[card]),{ai_project_id:pin.id});
    assert.deepEqual(await db.one('SELECT count(*)::int AS n FROM labels WHERE board_id=$1',[board]),{n:1});
    assert.deepEqual(await db.one('SELECT count(*)::int AS n FROM card_labels'),{n:0});
    await configs.updateCard(card,board,owner,{ai_project_id:null});
    await configs.updateBoard(board,owner,{ai_default_project_id:null});
    await configs.deleteProject(owner,pin.id);

    const policy={isRoot:async()=>false,localPath:async(value:unknown)=>String(value)};
    await assert.rejects(configs.updateProject(owner,project.id,{is_internal_orbit:true},policy),status(403));
    const sibling=await configs.createProject(owner,{name:'Vizinho',localPath:'/fixture/neighbour',internal:false});
    await assert.rejects(configs.updateProject(owner,project.id,{local_path:sibling.local_path},policy),status(409));
    await assert.rejects(configs.deleteProject(owner,project.id,async()=>reject('Projeto protegido.',409)),status(409));
    assert.equal((await configs.projects(owner,[],false)).length,2);
    await configs.deleteProject(owner,project.id);
    assert.equal((await configs.projects(owner,[],false)).length,1);
  }finally{
    await pool?.end();
    try{if(schemaCreated)await admin.query(`DROP SCHEMA ${schema} CASCADE`);}
    finally{await admin.end();}
  }
});
