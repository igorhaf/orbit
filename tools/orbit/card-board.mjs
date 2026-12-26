import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';

// Install the Workspace identity allocator on the disposable board's existing cards.
export async function boardColumns(lab,userId){
  const {pool,scope,listId,state,host}=lab;
  const migration=readFileSync(new URL('../../workspace/app/apps/api/sql/migrations/347_workspace_identity.sql',import.meta.url),'utf8');
  await pool.query(`
    CREATE TABLE project_environments(id text PRIMARY KEY);
    CREATE TABLE git_repositories(id uuid PRIMARY KEY,relative_path text);
    CREATE TABLE git_card_commits(card_id uuid,repository_id uuid,sha text,branch text);
    CREATE TABLE git_pipeline_runs(id uuid PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS operational_agents(owner_id uuid,namespace text,agent_key text);
    CREATE TABLE IF NOT EXISTS operational_agent_runs(id uuid PRIMARY KEY);
    CREATE TABLE card_assignees(card_id uuid REFERENCES cards(id),user_id uuid REFERENCES users(id),PRIMARY KEY(card_id,user_id));
    CREATE TABLE labels(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),board_id uuid,name varchar(100));
    CREATE TABLE card_labels(card_id uuid REFERENCES cards(id),label_id uuid REFERENCES labels(id),PRIMARY KEY(card_id,label_id));
    ${migration}`);
  const columns=new Map([[listId,'Entrada'],[randomUUID(),'Em andamento'],[randomUUID(),'Revisão']]);
  const allowed=[...columns.keys()];
  state.lists=allowed;
  state.assignee=userId;
  const authorize=(card,operation='read-card')=>host.authorize({operation,context:{board:scope.boardId,card},actor:lab.actor});
  async function listing(){
    if(!authorize(null,'list'))throw Error('board-forbidden');
    const {rows}=await pool.query(`SELECT c.id,c.title,c.list_id,c.completed,i.code,i.serial_no,
      EXISTS(SELECT FROM card_assignees a WHERE a.card_id=c.id AND a.user_id=$4) AS assigned,
      (SELECT l.name FROM labels l JOIN card_labels m ON m.label_id=l.id
        WHERE m.card_id=c.id AND l.board_id=$3 AND l.name IN ('Urgente','Alta')
        ORDER BY l.name DESC LIMIT 1) AS priority,
      EXISTS(SELECT FROM card_dependencies d LEFT JOIN cards other ON other.id=d.depends_on_card_id
        AND other.list_id=ANY($1::uuid[]) AND other.ai_project_id=$2 AND other.archived_at IS NULL
        WHERE d.card_id=c.id AND d.kind IN ('execution','mandatory')
        AND (other.id IS NULL OR other.card_revision<>d.captured_revision)) AS blocked
      FROM cards c JOIN workspace_identities i ON i.entity_key=c.id::text AND i.kind='CARD'
      WHERE c.list_id=ANY($1::uuid[]) AND c.ai_project_id=$2 AND c.kind='normal' AND c.archived_at IS NULL
      ORDER BY c.position,i.serial_no`,[allowed,scope.projectId,scope.boardId,userId]);
    if(!authorize(null,'list'))throw Error('board-forbidden');
    const projected=rows.filter(row=>authorize(row.id));
    let running=null;
    if(state.sent.length&&lab.selection.members.every(key=>projected.some(card=>card.id===key))){
      const plan=await preview();
      if(plan?.stable)running=Object.keys(plan.runs).find(id=>plan.runs[id].state==='active');
    }
    return projected.filter(row=>authorize(row.id)).map(({id,title,list_id,completed,code,serial_no,assigned,priority,blocked})=>
      ({id,title,list:list_id,completed,code,number:serial_no,owner:assigned?lab.actor:null,priority,blocked,running:id===running}));
  }
  async function identity(db,card){
    const {rows:[entry]}=await db.query("SELECT code,serial_no FROM workspace_identities WHERE kind='CARD' AND entity_key=$1",[card]);
    if(!entry)throw Error('missing-card-identity');
    return {code:entry.code,number:entry.serial_no};
  }
  async function preview(){
    try{
      const plan=await lab.service.preview(lab.selection);
      if(plan.cards.every(item=>authorize(item.id)))return plan;
      throw Error('board-forbidden');
    }catch(error){
      // A draft is browsable before a human has bound the team. Dispatch keeps the normal eligibility gate.
      if(!['missing-team','stale-team','ineligible-agent'].includes(error.message))throw error;
      return null;
    }
  }
  async function journey(id){
    const {selection}=lab;
    if(!selection.members.includes(id)||!selection.members.every(key=>authorize(key)))return null;
    const plan=await preview();
    if(!plan){
      const cards=new Map((await listing()).map(item=>[item.id,item]));
      if(!selection.members.every(member=>cards.has(member)))return null;
      return {title:cards.get(selection.primary).title,goal:null,version:0,progress:0,status:'draft',delivery:null,
        related:selection.members.map(key=>({id:key,title:cards.get(key).title,primary:key===selection.primary}))};
    }
    const cards=new Map(plan.cards.map(item=>[item.id,item]));
    if(!plan.cards.every(card=>authorize(card.id)))return null;
    const related=selection.members.map(key=>({id:key,title:cards.get(key).title,primary:key===selection.primary}));
    const delivery=plan.stable&&plan.goal&&host.statusForCards&&authorize(id,'read-card-release')?await host.statusForCards():null;
    if(!plan.cards.every(card=>authorize(card.id)))throw Error('board-forbidden');
    return {title:cards.get(selection.primary).title,feature:selection.feature,goal:plan.goal,version:plan.version,
      order:plan.order,related,status:plan.status,progress:plan.recovered.length,delivery:delivery&&delivery.goal===plan.goal&&
        delivery.version===plan.version?{branch:delivery.branch,tag:delivery.tag,status:delivery.status,
          published:delivery.published,candidate:delivery.candidate}:null};
  }
  return {listing,columns,identity,journey,preview,allowed};
}
