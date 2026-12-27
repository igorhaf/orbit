// Projection for a test stage. Production text, user IDs, tokens, timestamps,
// settings, clinical records and file bodies never enter the result set.
import {createHash} from 'node:crypto';
import {check} from './stage-layout.mjs';

const limit=10000;
export const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function localId(scope,kind,id){
  const hex=digest([scope,kind,id]);
  return [hex.slice(0,8),hex.slice(8,12),'8'+hex.slice(13,16),'a'+hex.slice(17,20),hex.slice(20,32)].join('-');
}
const visible='NOT b.is_inbox AND NOT b.is_collection AND b.closed_at IS NULL';
export async function readSample(source,slot,scope,projects){
  check((await source.query('SHOW transaction_read_only')).rows[0].transaction_read_only==='on','source-not-read-only');
  const workspace=slot.startsWith('workspace-');
  async function rows(sql){
    const result=await source.query(sql+' LIMIT '+(limit+1));
    check(result.rowCount<=limit,'sample-too-large');
    return result.rows;
  }
  const boards=await rows(`SELECT b.id,${workspace?'b.project_environment_id':'NULL'} AS project
    FROM public.boards b WHERE ${visible} ORDER BY b.id`);
  const lists=await rows(`SELECT l.id,l.board_id,l.parent_list_id,l.position,l.is_completion_list,l.archived_at IS NOT NULL AS archived
    FROM public.lists l JOIN public.boards b ON b.id=l.board_id WHERE ${visible} ORDER BY l.id`);
  const cards=await rows(`SELECT c.id,c.list_id,c.position,c.completed,c.archived_at IS NOT NULL AS archived
    FROM public.cards c JOIN public.lists l ON l.id=c.list_id JOIN public.boards b ON b.id=l.board_id
    WHERE ${visible} ORDER BY c.id`);
  const id=(kind,key)=>localId(scope,kind,key);
  const listBoards=new Map(lists.map(l=>[l.id,l.board_id]));
  return {
    boards:boards.map(b=>{
      const key=id('board',b.id);
      check(!workspace||projects.has(b.project),'unknown-source-project');
      return {key,project:b.project,title:'Base de teste · '+(projects.get(b.project)??slot)+' · '+key.slice(0,8)};
    }),
    lists:lists.map(l=>{
      check(Number.isFinite(l.position)&&(!l.parent_list_id||listBoards.get(l.parent_list_id)===l.board_id),'invalid-source-list');
      const key=id('list',l.id);
      return {id:key,title:'Lista '+key.slice(0,8),board:id('board',l.board_id),
        parent_list_id:l.parent_list_id?id('list',l.parent_list_id):null,position:l.position,
        is_completion_list:l.is_completion_list,archived:l.archived};
    }),
    cards:cards.map(c=>{
      check(Number.isFinite(c.position)&&listBoards.has(c.list_id),'invalid-source-card');
      const key=id('card',c.id);
      return {id:key,title:'Cartão de teste '+key.slice(0,8),list_id:id('list',c.list_id),
        position:c.position,completed:c.completed,archived:c.archived};
    })
  };
}

const specs={
  lists:{columns:'board_id uuid,parent_list_id uuid,is_completion_list boolean'},
  cards:{columns:'list_id uuid,completed boolean'}
};
async function compare(db,table,wanted,tracked){
  const extra=table==='lists'?'board_id,parent_list_id,is_completion_list':'list_id,completed';
  const {rows}=await db.query(`SELECT id,title,position,archived_at IS NOT NULL AS archived,${extra}
    FROM public.${table} WHERE id=ANY($1::uuid[]) ORDER BY id`,[wanted.map(row=>row.id)]);
  const current=new Map(rows.map(row=>[row.id,row]));
  const fingerprint=row=>digest(Object.keys(row).sort().map(k=>[k,row[k]]));
  const insert=[],update=[];
  let conflicts=0;
  for(const row of wanted){
    const saved=tracked.get(table+row.id),local=current.get(row.id);
    const hash=fingerprint(row);
    if(!saved&&!local)insert.push({...row,hash});
    else if(!saved||!local||saved!==fingerprint(local))conflicts++;
    else if(saved!==hash)update.push({...row,hash});
  }
  return {insert,update,conflicts};
}

export async function planSample(db,context,sample){
  const {slot,scope}=context;
  const workspace=slot.startsWith('workspace-');
  const owners=(await db.query(`SELECT id FROM public.users WHERE is_root AND NOT disabled AND email_verified ORDER BY id LIMIT 2`)).rows;
  check(owners.length===1,'stage-owner-required');
  const owner=owners[0].id;
  const group=(await db.query('SELECT id FROM public.workspaces WHERE owner_id=$1 ORDER BY created_at,id LIMIT 1',[owner])).rows[0]?.id;
  check(group,'stage-group-required');
  const existing=(await db.query(`SELECT b.id,b.title,b.workspace_id,${workspace?'b.project_environment_id':'NULL'} AS project,
    b.owner_id,(${visible}) AS visible FROM public.boards b WHERE b.title=ANY($1::text[]) OR b.id=ANY($2::uuid[]) ORDER BY b.id`,
    [sample.boards.map(b=>b.title),sample.boards.map(b=>b.key)])).rows;
  const boards=new Map(),missing=[];
  for(const b of sample.boards){
    const matches=existing.filter(row=>workspace?row.title===b.title:row.id===b.key);
    const found=matches[0];
    check(matches.length<=1&&(!found||found.visible&&found.owner_id===owner&&found.workspace_id===group&&
      found.title===b.title&&found.project===b.project),'stage-board-conflict');
    if(!found)missing.push(b);
    boards.set(b.key,found?.id??b.key);
  }
  const tracked=new Map();
  if((await db.query("SELECT to_regclass('orbit_stage_sync.rows') AS ledger")).rows[0].ledger){
    const {rows}=await db.query('SELECT kind,id,fingerprint,scope FROM orbit_stage_sync.rows ORDER BY kind,id');
    for(const row of rows){
      check(row.scope===scope,'source-or-target-changed');
      tracked.set(row.kind+row.id,row.fingerprint);
    }
  }
  // Bind the API-assigned board ID as well. A rename or replacement must
  // never cause a second board to be created and the local lists to move.
  const bindings=sample.boards.map(b=>{
    const id=boards.get(b.key);
    const hash=digest([id,b.title,b.project,owner,group]);
    const saved=tracked.get('boards'+b.key);
    check(!saved||(saved===hash&&!missing.includes(b)),'stage-board-conflict');
    return {id:b.key,hash};
  });
  const lists=sample.lists.map(({board,...row})=>({...row,board_id:boards.get(board)}));
  const changes={lists:await compare(db,'lists',lists,tracked),cards:await compare(db,'cards',sample.cards,tracked)};
  const counts={boards:sample.boards.length,missingBoards:missing.length,retained:tracked.size-bindings.filter(b=>tracked.has('boards'+b.id)).length};
  for(const [table,batch] of Object.entries(changes)){
    counts[table]={total:sample[table].length,insert:batch.insert.length,update:batch.update.length,conflicts:batch.conflicts};
    counts.retained-=sample[table].filter(row=>tracked.has(table+row.id)).length;
  }
  const action=counts.lists.conflicts||counts.cards.conflicts?'review':workspace&&missing.length?'prepare':
    missing.length||Object.values(changes).some(c=>c.insert.length+c.update.length)?'apply':'current';
  const pin=digest(['orbit.stage-sample/1',context,owner,group,sample,existing,[...tracked],counts,action]);
  return {summary:{slot,from:'prod',action,counts,pin},changes,missing,bindings,owner,group,scope};
}

export async function applySample(db,plan,pin){
  const {summary,changes,missing,bindings,owner,group,scope}=plan;
  check(summary.action==='apply'&&pin===summary.pin,'sample-plan-changed');
  check(!missing.length||!summary.slot.startsWith('workspace-'),'workspace-api-required');
  await db.query(`CREATE SCHEMA IF NOT EXISTS orbit_stage_sync;
    CREATE TABLE IF NOT EXISTS orbit_stage_sync.rows(kind text,id uuid,scope text NOT NULL,fingerprint text NOT NULL,PRIMARY KEY(kind,id));
    CREATE TABLE IF NOT EXISTS orbit_stage_sync.history(pin text,applied_at timestamptz DEFAULT now(),counts jsonb NOT NULL)`);
  for(const {key,title} of missing){
    await db.query('INSERT INTO public.boards(id,title,workspace_id,owner_id) VALUES($1,$2,$3,$4)',[key,title,group,owner]);
    await db.query("INSERT INTO public.board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[key,owner]);
  }
  await db.query(`INSERT INTO orbit_stage_sync.rows(kind,id,scope,fingerprint)
    SELECT 'boards',id,$2,hash FROM jsonb_to_recordset($1::jsonb) AS b(id uuid,hash text)
    ON CONFLICT(kind,id) DO NOTHING`,[JSON.stringify(bindings),scope]);
  for(const [table,{columns}] of Object.entries(specs)){
    const fields=columns.split(',').map(c=>c.split(' ')[0]);
    const input=`jsonb_to_recordset($1::jsonb) AS s(id uuid,title text,position float8,archived boolean,hash text,${columns})`;
    const archived='CASE WHEN s.archived THEN now() ELSE NULL END';
    for(const mode of ['insert','update']){
      const rows=changes[table][mode];
      if(!rows.length)continue;
      const sql=mode==='insert'?
        `INSERT INTO public.${table}(id,title,position,archived_at,${fields.join(',')})
          SELECT id,title,position,${archived},${fields.join(',')} FROM ${input}`:
        `UPDATE public.${table} t SET position=s.position,archived_at=CASE WHEN s.archived THEN coalesce(t.archived_at,now()) END,
          ${fields.map(f=>f+'=s.'+f).join(',')} FROM ${input} WHERE t.id=s.id`;
      const payload=JSON.stringify(rows);
      check((await db.query(sql,[payload])).rowCount===rows.length,'stage-write-drift');
      await db.query(`INSERT INTO orbit_stage_sync.rows(kind,id,scope,fingerprint) SELECT $2,id,$3,hash FROM ${input}
        ON CONFLICT(kind,id) DO UPDATE SET fingerprint=excluded.fingerprint`,[payload,table,scope]);
    }
  }
  await db.query('INSERT INTO orbit_stage_sync.history(pin,counts) VALUES($1,$2)',[pin,summary.counts]);
}
