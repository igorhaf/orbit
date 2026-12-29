import type {PoolClient} from 'pg';
import type {DatabasePort} from '../../database-port';
import type {CardPromptEffort} from './card-prompt-identity';

type Payload=Record<string,unknown>;
type Reject=(message:string,status?:number)=>never;
type Defaults={ai_default_model:string|null;ai_default_effort:CardPromptEffort|null};
type BoardDefaults=Defaults&{ai_default_project_id:string|null;closed_at:Date|null};
type ExecutionMode='planning'|'bypass'|'question';
type CardDefaults={ai_project_id:string|null;ai_model:string|null;ai_effort:CardPromptEffort|null;ai_execution_mode:ExecutionMode};
type CardSettings=CardDefaults&Pick<BoardDefaults,'ai_default_project_id'|'ai_default_model'|'ai_default_effort'>&{
  project_ai_default_model:string|null;project_ai_default_effort:CardPromptEffort|null;
  user_ai_default_model:string|null;user_ai_default_effort:CardPromptEffort|null;
};
type Project=Defaults&{id:string;name:string;local_path:string;is_internal_orbit:boolean;created_at:Date;updated_at:Date};
const projectFields='id,name,local_path,ai_default_model,ai_default_effort,created_at,updated_at,is_internal_orbit';
const userDefaultsSql='SELECT ai_default_model,ai_default_effort FROM users WHERE id=$1';
const has=(body:Payload,key:string)=>Object.hasOwn(body,key);

export function promptUuid(value:unknown,label:string,reject:Reject):string{
  if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))return reject(`${label} inválido.`);
  return value;
}
function model(value:unknown,reject:Reject):string{
  if(typeof value!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(value))return reject('Modelo inválido.');
  return value;
}
function effort(value:unknown,reject:Reject):CardPromptEffort{
  if(value!=='low'&&value!=='medium'&&value!=='high'&&value!=='xhigh')return reject('Esforço inválido.');
  return value;
}
function selected<T>(body:Payload,key:string,current:T|null,parse:(value:unknown)=>T):T|null{
  if(!has(body,key))return current;
  const value=body[key];
  return value===null||value===''?null:parse(value);
}

export function promptProjectName(value:unknown,reject:Reject){
  if(typeof value!=='string'||!value.trim()||value.trim().length>120)return reject('Nome inválido.');
  return value.trim();
}

export function effectiveCardPromptSettings(card:CardSettings){
  return {
    projectId:card.ai_project_id||card.ai_default_project_id||null,
    model:card.ai_model||card.ai_default_model||card.project_ai_default_model||card.user_ai_default_model||null,
    effort:card.ai_effort||card.ai_default_effort||card.project_ai_default_effort||card.user_ai_default_effort||null,
  };
}

export function requireCommentPromptSettings(settings:ReturnType<typeof effectiveCardPromptSettings>,reject:Reject){
  const {projectId,model,effort}=settings;
  if(!projectId)return reject('Selecione o projeto do cartão ou configure o projeto padrão do quadro antes de comentar.',409);
  if(!model)return reject('Selecione o modelo do cartão ou configure o modelo padrão do quadro antes de comentar.',409);
  if(!effort)return reject('Selecione o esforço no cartão, quadro, projeto ou configuração global antes de comentar.',409);
  return {projectId,model,effort};
}

/** Prompt configuration persistence. The host owns product policy, access, filesystem and audit. */
// Control pins the approved repository context to a commit. This is not a card label.
export function projectUsesLabel(project:{name:string;local_path:string}){
  const context=project.local_path.match(/\/repository-context\/([^/]+)\/([a-f0-9]{40})$/);
  return !context||project.name!==context[1]+' DEV · '+context[2].slice(0,12);
}

export class CardPromptConfiguration {
  constructor(private readonly db:Pick<DatabasePort,'one'|'query'|'pool'>,private readonly reject:Reject){}

  private async transaction<T>(work:(client:PoolClient)=>Promise<T>):Promise<T>{
    const client=await this.db.pool.connect();
    let discard=false;
    try{
      await client.query('BEGIN');
      const result=await work(client);
      await client.query('COMMIT');
      return result;
    }catch(error){
      try{await client.query('ROLLBACK');}catch{discard=true;}
      throw error;
    }finally{client.release(discard);}
  }

  private defaults(body:Payload,current:Defaults){
    return {
      model:selected(body,'ai_default_model',current.ai_default_model,value=>model(value,this.reject)),
      effort:selected(body,'ai_default_effort',current.ai_default_effort,value=>effort(value,this.reject)),
    };
  }

  globalSettings(userId:string){return this.db.one<Defaults>(userDefaultsSql,[userId]);}

  updateGlobal(userId:string,body:Payload){
    return this.transaction(async client=>{
      const current=(await client.query<Defaults>(userDefaultsSql+' FOR UPDATE',[userId])).rows[0];
      if(!current)return this.reject('Conta não encontrada.',404);
      const {model,effort}=this.defaults(body,current);
      return (await client.query<Defaults>('UPDATE users SET ai_default_model=$2,ai_default_effort=$3 WHERE id=$1 RETURNING ai_default_model,ai_default_effort',[userId,model,effort])).rows[0];
    });
  }

  projects(userId:string,shared:readonly string[],root:boolean){
    return this.db.query<Project>(`SELECT ${projectFields} FROM ai_projects WHERE (owner_id=$1 OR id=ANY($2::uuid[]) OR $3) ORDER BY is_internal_orbit DESC,name`,[userId,shared,root]);
  }

  async createProject(userId:string,project:{name:string;localPath:string;internal:boolean},replayByName=false){
    const {name,localPath,internal}=project;
    const created=await this.db.one<Project>(`INSERT INTO ai_projects(owner_id,name,local_path,is_internal_orbit)
      VALUES($1,$2,$3,$4) ON CONFLICT(owner_id,local_path) DO NOTHING RETURNING ${projectFields}`,[userId,name,localPath,internal]);
    if(created)return created;
    if(replayByName){
      const existing=await this.db.one<Project>(`SELECT ${projectFields} FROM ai_projects WHERE owner_id=$1 AND local_path=$2`,[userId,localPath]);
      if(existing?.name===name)return existing;
    }
    return this.reject('Esta pasta já está cadastrada como projeto.',409);
  }

  async updateProject(userId:string,id:string,body:Payload,policy:{
    localPath(value:unknown,current:string):Promise<string>;
    isRoot():Promise<boolean>;
  }){
    const projectId=promptUuid(id,'Projeto',this.reject);
    try{
      const canClassify=!has(body,'is_internal_orbit')||await policy.isRoot();
      return await this.transaction(async client=>{
        const current=(await client.query<Project>(`SELECT ${projectFields} FROM ai_projects WHERE id=$1 AND owner_id=$2 FOR UPDATE`,[projectId,userId])).rows[0];
        if(!current)return this.reject('Projeto não encontrado.',404);
        const name=body.name===undefined?current.name:promptProjectName(body.name,this.reject);
        const localPath=body.local_path===undefined?current.local_path:await policy.localPath(body.local_path,current.local_path);
        if(!canClassify)return this.reject('Somente o usuário root pode classificar um projeto como Orbita interno.',403);
        const internal=has(body,'is_internal_orbit')?body.is_internal_orbit===true:current.is_internal_orbit;
        const {model,effort}=this.defaults(body,current);
        return (await client.query<Project>(`UPDATE ai_projects SET name=$3,local_path=$4,ai_default_model=$5,ai_default_effort=$6,
          is_internal_orbit=$7,updated_at=now() WHERE id=$1 AND owner_id=$2 RETURNING ${projectFields}`,[projectId,userId,name,localPath,model,effort,internal])).rows[0];
      });
    }catch(error){
      const pg=error as {code?:string;constraint?:string}|null;
      if(pg?.code==='23505'&&pg.constraint==='ai_projects_owner_id_local_path_key')return this.reject('Esta pasta já está cadastrada como projeto.',409);
      throw error;
    }
  }

  deleteProject(userId:string,id:string,checkPath?:(path:string)=>Promise<void>){
    const projectId=promptUuid(id,'Projeto',this.reject);
    return this.transaction(async client=>{
      if(checkPath){
        const current=(await client.query<{local_path:string}>('SELECT local_path FROM ai_projects WHERE id=$1 AND owner_id=$2 FOR UPDATE',[projectId,userId])).rows[0];
        if(!current)return this.reject('Projeto não encontrado.',404);
        await checkPath(current.local_path);
      }
      const result=await client.query('DELETE FROM ai_projects WHERE id=$1 AND owner_id=$2 RETURNING id',[projectId,userId]);
      if(!result.rowCount)return this.reject('Projeto não encontrado.',404);
      return {ok:true as const};
    });
  }

  private async board(client:PoolClient,boardId:string){
    const row=(await client.query<BoardDefaults>('SELECT ai_default_project_id,ai_default_model,ai_default_effort,closed_at FROM boards WHERE id=$1 FOR UPDATE',[boardId])).rows[0];
    if(!row)return this.reject('Quadro não encontrado.',404);
    if(row.closed_at)return this.reject('Este quadro está fechado. Reabra-o para editar.',409);
    return row;
  }

  private projectId(value:unknown,current:string|null){
    return value===undefined?current:value===null||value===''?null:promptUuid(value,'Projeto',this.reject);
  }

  private async ownedProject(client:PoolClient,projectId:string|null,userId:string){
    if(projectId&&!(await client.query('SELECT id FROM ai_projects WHERE id=$1 AND owner_id=$2 FOR KEY SHARE',[projectId,userId])).rowCount)
      this.reject('Projeto não encontrado.',404);
  }

  private async projectLabel(client:PoolClient,projectId:string,boardId:string){
    const project=(await client.query<{name:string;local_path:string}>('SELECT name,local_path FROM ai_projects WHERE id=$1',[projectId])).rows[0];
    if(!project)return this.reject('Projeto não encontrado.',404);
    if(!projectUsesLabel(project))return null;
    const existing=(await client.query<{id:string}>('SELECT id FROM labels WHERE board_id=$1 AND name=$2 ORDER BY id LIMIT 1',[boardId,project.name])).rows[0];
    return existing?.id??(await client.query<{id:string}>('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[boardId,project.name,'green_dark'])).rows[0].id;
  }

  updateBoard(boardId:string,userId:string,body:Payload){
    return this.transaction(async client=>{
      const current=await this.board(client,boardId);
      const member=(await client.query<{role:string}>('SELECT role FROM board_members WHERE board_id=$1 AND user_id=$2 FOR SHARE',[boardId,userId])).rows[0];
      if(member?.role!=='owner')return this.reject('Apenas o proprietário pode configurar a IA do quadro.',403);
      const projectId=this.projectId(body.ai_default_project_id,current.ai_default_project_id);
      await this.ownedProject(client,projectId,userId);
      const {model,effort}=this.defaults(body,current);
      const updated=(await client.query<Omit<BoardDefaults,'closed_at'>>('UPDATE boards SET ai_default_project_id=$2,ai_default_model=$3,ai_default_effort=$4 WHERE id=$1 RETURNING ai_default_project_id,ai_default_model,ai_default_effort',[boardId,projectId,model,effort])).rows[0];
      await client.query(`DELETE FROM card_labels cl USING cards c,lists l,labels label
        WHERE cl.card_id=c.id AND c.list_id=l.id AND cl.label_id=label.id AND l.board_id=$1 AND c.ai_project_id IS NULL
          AND EXISTS(SELECT 1 FROM ai_projects project WHERE project.owner_id=$2 AND project.name=label.name)`,[boardId,userId]);
      if(projectId){
        const labelId=await this.projectLabel(client,projectId,boardId);
        if(labelId)await client.query('INSERT INTO card_labels(card_id,label_id) SELECT c.id,$2 FROM cards c JOIN lists l ON l.id=c.list_id WHERE l.board_id=$1 AND c.ai_project_id IS NULL AND c.archived_at IS NULL ON CONFLICT DO NOTHING',[boardId,labelId]);
      }
      return updated;
    });
  }

  updateCard(cardId:string,boardId:string,userId:string,body:Payload){
    return this.transaction(async client=>{
      // Use the same lock order as board configuration to serialize inherited labels.
      const board=await this.board(client,boardId);
      const current=(await client.query<CardDefaults&{archived_at:Date|null;list_archived_at:Date|null}>(`SELECT c.ai_project_id,c.ai_model,c.ai_effort,c.ai_execution_mode,c.archived_at,l.archived_at AS list_archived_at
        FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1 AND l.board_id=$2 FOR UPDATE OF c`,[cardId,boardId])).rows[0];
      if(!current)return this.reject('Cartão não encontrado.',404);
      if(current.archived_at||current.list_archived_at)return this.reject('Este cartão está arquivado.',409);
      const projectId=this.projectId(body.ai_project_id,current.ai_project_id);
      await this.ownedProject(client,projectId,userId);
      const selectedModel=selected(body,'ai_model',current.ai_model,value=>model(value,this.reject));
      const selectedEffort=selected(body,'ai_effort',current.ai_effort,value=>effort(value,this.reject));
      const mode=body.ai_execution_mode===undefined?current.ai_execution_mode:body.ai_execution_mode;
      if(mode!=='planning'&&mode!=='bypass'&&mode!=='question')return this.reject('Modo de execução da IA inválido.');
      const updated=(await client.query<CardDefaults>('UPDATE cards SET ai_project_id=$2,ai_model=$3,ai_effort=$4,ai_execution_mode=$5,updated_at=now() WHERE id=$1 RETURNING ai_project_id,ai_model,ai_effort,ai_execution_mode',[cardId,projectId,selectedModel,selectedEffort,mode])).rows[0];
      await client.query(`DELETE FROM card_labels cl USING labels label WHERE cl.card_id=$1 AND cl.label_id=label.id
        AND EXISTS(SELECT 1 FROM ai_projects project WHERE project.owner_id=$2 AND project.name=label.name)`,[cardId,userId]);
      const effective=projectId||board.ai_default_project_id;
      if(effective){
        const labelId=await this.projectLabel(client,effective,boardId);
        if(labelId)await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[cardId,labelId]);
      }
      return updated;
    });
  }
}
