import {Body,Controller,Get,HttpException,Inject,Injectable,Optional,Param,Patch,Post,Query,Req} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {Db} from '../../db';
import {AccessService,type AccessRequest} from '../../access/access';
import {PluginRegistry} from '../../execution/registries';
import {ProjectRegistry} from '../../execution/project-registry';
import {assertAiCodeDevelopmentAllowed} from '../../execution/runtime-code-policy';
import {orbitContextRuntime} from '../../orbit-architecture';
import {callForgeCodex} from './forge-gateway.client';
import {CardExecutionService} from '../../execution/execution.service';

type Payload = Record<string,unknown>;
type Session = {id:string;projectId:string;title:string;createdAt:string;environmentId:string;boardId:string};
type ReconciliationHistoryEntry={role:'user';text:string}|{role:'assistant';summary:string;cards:Array<{id:string;title:string;state:string;version?:{from:number|null;to:number|null}}>};
const reconciliationStopWords=new Set(['para','por','com','sem','uma','umas','uns','dos','das','que','como','mais','menos','sobre','entre','pela','pelo','pelas','pelos','esta','esse','essa','isso','aqui','ali','onde','quando','deve','devem','deveria','ser','ter','tem','têm','fazer','feito','fazer','inclua','incluindo','usar','usando','quero','precisa','precisam','sistema','ambiente','projeto','demanda','card','cards']);

function reconciliationSearchQuery(prompt:string){
  const terms=[...new Set(prompt.normalize('NFC').toLocaleLowerCase('pt-BR').match(/[\p{L}\p{N}]{3,}/gu)||[])].filter(term=>!reconciliationStopWords.has(term)).slice(0,20);
  return terms.length?terms.join(' | '):null;
}

@Injectable()
export class CodexIdeService {
  constructor(
    @Inject(Db) private db:Db,
    @Inject(AccessService) private access:AccessService,
    @Inject(PluginRegistry) private plugins:PluginRegistry,
    @Inject(ProjectRegistry) private projects:ProjectRegistry,
    @Optional() @Inject(CardExecutionService) private executions?:CardExecutionService,
  ){}

  async authorize(user:string,write=false){
    assertAiCodeDevelopmentAllowed(orbitContextRuntime);
    if(!user)throw new HttpException('Autenticação necessária.',401);
    if(!this.plugins.isEnabled('codex-ide'))throw new HttpException('O painel Codex está desativado.',409);
    await this.access.require(user,write?'codex.ide.write':'codex.ide.read');
    if(write)await this.access.require(user,'ai.write');
  }

  async autorunPreference(user:string){
    const row=await this.db.one<{enabled:boolean}>('SELECT enabled FROM codex_autorun_preferences WHERE user_id=$1',[user]);
    return {available:false,enabled:row?.enabled===true};
  }

  async setAutorunPreference(user:string,body:Payload){
    if(!body||Object.keys(body).length!==1||typeof body.enabled!=='boolean')throw new HttpException('Informe apenas a preferência de autorun.',400);
    await this.db.query('INSERT INTO codex_autorun_preferences(user_id,enabled) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()',[user,body.enabled]);
    return {available:false,enabled:body.enabled};
  }

  async authorizeWorkspaceRun(payload:Payload){
    const actorId=payload.actorId;
    if(typeof actorId!=='string')throw new HttpException('Identidade de execução inválida.',400);
    assertAiCodeDevelopmentAllowed(orbitContextRuntime);
    await this.access.account(actorId);await this.access.require(actorId,'ai.write');await this.access.require(actorId,'projects.read');
    if(!this.executions)throw new HttpException('Validador de execução do Workspace indisponível.',503);
    return this.executions.authorizeForgeRun(payload);
  }

  private async storedSessions(user:string){
    const row=await this.db.one<{sessions:Record<string,Session>}>(
      "SELECT preferences->'forgePlanningSessions' AS sessions FROM users WHERE id=$1",[user]);
    return Object.values(row?.sessions||{});
  }

  async catalog(user:string){
    const environments=await this.reconciliationTargets(user);
    const planning=await Promise.all(environments.map(async({id,name,board_id,board_title,ai_default_project_id})=>{
      if(!ai_default_project_id)return {id,name,boardId:board_id,boardTitle:board_title,planningAvailable:false};
      try{
        const project=await this.projects.get(ai_default_project_id,user);
        return {id,name,boardId:board_id,boardTitle:board_title,planningAvailable:true,projectName:project.name};
      }catch{return {id,name,boardId:board_id,boardTitle:board_title,planningAvailable:false};}
    }));
    return {environments:planning};
  }

  async reconciliationTargets(user:string){
    await this.authorize(user,false);await this.access.require(user,'projects.read');
    const rows=await this.db.query<{id:string;name:string;board_id:string;board_title:string;ai_default_project_id:string|null}>(`SELECT pe.id,pe.name,b.id AS board_id,b.title AS board_title,b.ai_default_project_id
      FROM project_environments pe JOIN boards b ON b.project_environment_id=pe.id
      WHERE NOT b.is_inbox AND NOT b.is_collection AND b.closed_at IS NULL
      ORDER BY pe.name,pe.id`);
    const targets=[];
    for(const row of rows)if(await this.access.boardPermission(row.board_id,user,'boards.write'))targets.push(row);
    return targets;
  }

  async reconcileCards(user:string,body:Payload){
    await this.authorize(user,true);await this.access.require(user,'projects.read');
    if(!body||Object.keys(body).some(key=>!['environmentId','prompt','history'].includes(key))||
      typeof body.environmentId!=='string'||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(body.environmentId)||
      typeof body.prompt!=='string'||!body.prompt.trim()||body.prompt.length>20_000)throw new HttpException('Informe um ambiente e uma solicitação de até 20 mil caracteres.',400);
    const rawHistory=body.history===undefined?[]:body.history;
    if(!Array.isArray(rawHistory)||rawHistory.length>8)throw new HttpException('Memória recente da conversa inválida.',400);
    const history:ReconciliationHistoryEntry[]=rawHistory.map((item:unknown)=>{
      if(!item||typeof item!=='object'||Array.isArray(item))throw new HttpException('Memória recente inválida.',400);
      const turn=item as Payload;
      if(turn.role==='user'&&Object.keys(turn).every(key=>['role','text'].includes(key))&&typeof turn.text==='string'&&turn.text.length<=1200)return {role:'user',text:turn.text};
      if(turn.role==='assistant'&&Object.keys(turn).every(key=>['role','summary','cards'].includes(key))&&typeof turn.summary==='string'&&turn.summary.length<=800&&Array.isArray(turn.cards)&&turn.cards.length<=8){
        const cards=turn.cards.map((raw:unknown)=>{
          if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new HttpException('Referência de memória inválida.',400);
          const card=raw as Payload;
          if(Object.keys(card).some(key=>!['id','title','state','version'].includes(key))||typeof card.id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(card.id)||typeof card.title!=='string'||card.title.length>300||!['changed','created','reconciled','archived','kept','failed'].includes(String(card.state)))throw new HttpException('Referência de memória inválida.',400);
          let version:Payload|undefined;
          if(card.version!==undefined){if(!card.version||typeof card.version!=='object'||Array.isArray(card.version))throw new HttpException('Revisão de memória inválida.',400);const value=card.version as Payload;if(Object.keys(value).some(key=>!['from','to'].includes(key))||![value.from,value.to].every(item=>item===null||Number.isSafeInteger(item)&&Number(item)>0))throw new HttpException('Revisão de memória inválida.',400);version={from:value.from,to:value.to}}
          return {id:card.id,title:card.title,state:String(card.state),...(version?{version:{from:version.from as number|null,to:version.to as number|null}}:{})};
        });
        return {role:'assistant',summary:turn.summary,cards};
      }
      throw new HttpException('Formato de memória recente inválido.',400);
    });
    const board=await this.db.one<{id:string;title:string;project_environment_id:string;project_environment_name:string;closed_at:Date|null}>(`SELECT b.id,b.title,b.project_environment_id,pe.name AS project_environment_name,b.closed_at
      FROM boards b JOIN project_environments pe ON pe.id=b.project_environment_id
      WHERE pe.id=$1 AND NOT b.is_inbox AND NOT b.is_collection`,[body.environmentId]);
    if(!board)throw new HttpException('Este ambiente ainda não possui quadro de desenvolvimento.',404);
    if(board.closed_at)throw new HttpException('O quadro deste ambiente está fechado.',409);
    if(!await this.access.boardPermission(board.id,user,'boards.write'))throw new HttpException('Você não pode alterar as demandas deste quadro.',403);
    const searchQuery=reconciliationSearchQuery(body.prompt);
    const historyCardIds=[...new Set(history.flatMap(turn=>turn.role==='assistant'?turn.cards.map(card=>card.id):[]))].slice(-32);
    if(!searchQuery&&historyCardIds.length===0)throw new HttpException('A solicitação não contém termos suficientes para localizar demandas relacionadas. Detalhe os componentes ou funcionalidades envolvidos.',409);
    const rows=await this.db.query<{id:string;revision:number;title:string;description:string;list:string;archived:boolean;has_successful_run:boolean;rank:number}>(`WITH RECURSIVE eligible AS MATERIALIZED (
      SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts cpl ON cpl.card_id=c.id AND cpl.card_type_id='software-development'
      WHERE l.board_id=$1 AND l.archived_at IS NULL AND c.kind IN ('normal','template')
        AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
    ), edges AS (
      SELECT card_id AS source,parent_card_id AS target FROM structured_view_parents
      UNION SELECT parent_card_id,card_id FROM structured_view_parents
      UNION SELECT card_id,context_card_id FROM card_contexts
      UNION SELECT context_card_id,card_id FROM card_contexts
    ), related(id) AS (
      SELECT c.id FROM cards c JOIN eligible e ON e.id=c.id
      WHERE (SELECT count(*) FROM eligible)<=40 OR ($2::text IS NOT NULL AND to_tsvector('simple',concat_ws(' ',c.title,c.description)) @@ to_tsquery('simple',$2)) OR c.id=ANY($3::uuid[])
      UNION SELECT edges.target FROM related JOIN edges ON edges.source=related.id JOIN eligible e ON e.id=edges.target
    ) SELECT c.id,c.card_revision AS revision,c.title,c.description,l.title AS list,
        (c.archived_at IS NOT NULL) AS archived,
        EXISTS(SELECT 1 FROM card_runs r WHERE r.card_id=c.id AND r.status='success') AS has_successful_run,
        COALESCE(ts_rank_cd(to_tsvector('simple',concat_ws(' ',c.title,c.description)),to_tsquery('simple',$2)),0) AS rank
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts cpl ON cpl.card_id=c.id AND cpl.card_type_id='software-development'
      JOIN related ON related.id=c.id
      ORDER BY (c.id=ANY($3::uuid[])) DESC,rank DESC,c.updated_at DESC,c.id LIMIT 41`,[board.id,searchQuery,historyCardIds]);
    if(rows.length===0){
      const existing=await this.db.one<{present:boolean}>(`SELECT EXISTS(SELECT 1 FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts cpl ON cpl.card_id=c.id AND cpl.card_type_id='software-development' WHERE l.board_id=$1 AND l.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)) AS present`,[board.id]);
      if(existing?.present)throw new HttpException('A busca não encontrou cards relacionados neste quadro. Reformule a solicitação para que as demandas existentes possam ser verificadas antes de criar outras.',409);
    }
    const candidateOverflow=rows.length>40;
    if(rows.some(row=>String(row.description||'').length>4000))throw new HttpException('Um card relacionado excede o limite de contexto da reconciliação. Nenhuma alteração foi aplicada; revise o card antes de continuar.',409);
    let candidates=rows.slice(0,40).map(row=>({id:row.id,revision:Number(row.revision),title:String(row.title).slice(0,300),description:String(row.description||''),list:String(row.list).slice(0,160),archived:row.archived,executionState:row.has_successful_run?'executed':'not_executed'}));
    const targetList=await this.db.one<{id:string}>('SELECT id FROM lists WHERE board_id=$1 AND archived_at IS NULL ORDER BY CASE WHEN lower(trim(title))=\'backlog\' THEN 0 ELSE 1 END,position,created_at LIMIT 1',[board.id]);
    if(!targetList)throw new HttpException('O quadro precisa ter uma lista ativa para criar novos cards.',409);
    const relevantHistory=history.map(turn=>turn.role==='user'?turn:{...turn,cards:turn.cards.filter(card=>candidates.some(candidate=>candidate.id===card.id))}).filter(turn=>turn.role==='user'||turn.cards.length>0);
    let plan=await callForgeCodex({actorId:user,operation:'reconcile_cards',environmentId:board.project_environment_id,boardTitle:board.title,request:body.prompt,history:relevantHistory,cards:candidates},220_000) as Record<string,unknown>;
    const risky=()=>Array.isArray(plan.changes)&&((plan.changes as Payload[]).some(change=>['create','archive'].includes(String(change.type)))||(plan.changes as Payload[]).length>=8||candidateOverflow);
    let reviewed=false,reviewedCandidates=0,reviewIndexFingerprint='';
    if(risky()){
      const indexRows=await this.db.query<{id:string;revision:number;title:string;description:string;list:string;archived:boolean}>(`WITH eligible AS MATERIALIZED (
        SELECT c.id,c.list_id FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts cpl ON cpl.card_id=c.id AND cpl.card_type_id='software-development' WHERE l.board_id=$1 AND l.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
      ), edges AS (
        SELECT card_id AS source,parent_card_id AS target FROM structured_view_parents UNION SELECT parent_card_id,card_id FROM structured_view_parents
        UNION SELECT card_id,context_card_id FROM card_contexts UNION SELECT context_card_id,card_id FROM card_contexts
      ), seed_lists AS (SELECT DISTINCT e.list_id FROM eligible e WHERE e.id=ANY($3::uuid[])), review_ids AS (
        SELECT e.id FROM eligible e JOIN cards c ON c.id=e.id JOIN lists l ON l.id=c.list_id
        WHERE ($2::text IS NOT NULL AND to_tsvector('simple',c.title) @@ to_tsquery('simple',$2)) OR e.list_id IN (SELECT list_id FROM seed_lists) OR e.id IN (SELECT target FROM edges WHERE source=ANY($3::uuid[]))
      ) SELECT c.id,c.card_revision AS revision,c.title,left(coalesce(c.description,''),800) AS description,l.title AS list,(c.archived_at IS NOT NULL) AS archived
        FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts cpl ON cpl.card_id=c.id AND cpl.card_type_id='software-development' JOIN review_ids r ON r.id=c.id ORDER BY (c.id=ANY($3::uuid[])) DESC,c.updated_at DESC,c.id LIMIT 121`,[board.id,searchQuery,candidates.map(card=>card.id)]);
      if(indexRows.length>120)throw new HttpException('A revisão encontrou um conjunto amplo demais para verificar com segurança. Nenhuma alteração foi aplicada; divida a demanda em partes menores.',409);
      const candidateIndex=indexRows.map(row=>({id:row.id,revision:Number(row.revision),title:String(row.title).slice(0,300),description:String(row.description||''),list:String(row.list).slice(0,160),archived:row.archived}));
      reviewedCandidates=candidateIndex.length;
      reviewIndexFingerprint=createHash('sha256').update(JSON.stringify(candidateIndex.map(card=>[card.id,card.revision]))).digest('hex');
      let review=await callForgeCodex({actorId:user,operation:'review_reconciliation',environmentId:board.project_environment_id,request:body.prompt,cards:candidates,candidateIndex,proposal:plan},150_000) as Payload;
      const missing=Array.isArray(review.missingCardIds)?[...new Set(review.missingCardIds.filter((id):id is string=>typeof id==='string'))]:[];
      if(missing.length){
        const additions=await this.db.query<{id:string;revision:number;title:string;description:string;list:string;archived:boolean;has_successful_run:boolean}>(`SELECT c.id,c.card_revision AS revision,c.title,c.description,l.title AS list,(c.archived_at IS NOT NULL) AS archived,EXISTS(SELECT 1 FROM card_runs r WHERE r.card_id=c.id AND r.status='success') AS has_successful_run FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_plugin_layouts cpl ON cpl.card_id=c.id AND cpl.card_type_id='software-development' WHERE c.id=ANY($1::uuid[]) AND l.board_id=$2 AND l.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[missing,board.id]);
        if(additions.length!==missing.length||candidates.length+additions.length>80)throw new HttpException('A revisão apontou cards adicionais que não puderam ser carregados integralmente. Nenhuma alteração foi aplicada.',409);
        candidates=[...candidates,...additions.map(row=>({id:row.id,revision:Number(row.revision),title:String(row.title).slice(0,300),description:String(row.description||''),list:String(row.list).slice(0,160),archived:row.archived,executionState:row.has_successful_run?'executed' as const:'not_executed' as const}))];
        plan=await callForgeCodex({actorId:user,operation:'reconcile_cards',environmentId:board.project_environment_id,boardTitle:board.title,request:body.prompt,history:relevantHistory,cards:candidates},220_000) as Record<string,unknown>;
        review=await callForgeCodex({actorId:user,operation:'review_reconciliation',environmentId:board.project_environment_id,request:body.prompt,cards:candidates,candidateIndex,proposal:plan},150_000) as Payload;
      }
      if(review.approved!==true||Array.isArray(review.missingCardIds)&&review.missingCardIds.length)throw new HttpException('A revisão automática não confirmou cobertura suficiente. Nenhuma alteração foi aplicada.',409);
      reviewed=true;
    }
    const context={algorithm:'lexical-relational-review/1',candidateCount:candidates.length,indexedCount:reviewedCandidates,expanded:candidates.length>Math.min(rows.length,40),reviewed,manifestHash:createHash('sha256').update(JSON.stringify({policy:'lexical-relational-review/1',actor:user,environmentId:board.project_environment_id,boardId:board.id,requestHash:createHash('sha256').update(body.prompt).digest('hex'),cards:candidates.map(card=>[card.id,card.revision]),reviewIndexFingerprint,candidateOverflow})).digest('hex')};
    return {environment:{id:board.project_environment_id,name:board.project_environment_name},boardId:board.id,boardTitle:board.title,targetListId:targetList.id,candidates,truncated:false,context,plan};
  }

  private async planningTarget(user:string,environmentId:string){
    const board=await this.db.one<{id:string;environment_id:string;project_id:string|null}>(`SELECT b.id,pe.id AS environment_id,b.ai_default_project_id AS project_id
      FROM project_environments pe JOIN boards b ON b.project_environment_id=pe.id
      WHERE pe.id=$1 AND NOT b.is_inbox AND NOT b.is_collection AND b.closed_at IS NULL`,[environmentId]);
    if(!board)throw new HttpException('Este ambiente não possui quadro de desenvolvimento disponível.',404);
    if(!board.project_id)throw new HttpException('Configure um projeto de IA no quadro antes de iniciar uma conversa Codex.',409);
    if(!await this.access.boardPermission(board.id,user,'boards.read'))throw new HttpException('Você não tem acesso a este quadro.',403);
    await this.projects.get(board.project_id,user);
    return {boardId:board.id,environmentId:board.environment_id,projectId:board.project_id};
  }

  async sessions(user:string,environmentId?:string){
    const projects=new Set((await this.projects.list(user)).map(project=>project.id));
    let sessions=(await this.storedSessions(user)).filter(session=>projects.has(session.projectId));
    if(environmentId){
      const target=await this.planningTarget(user,environmentId);
      if(!await this.access.boardPermission(target.boardId,user,'boards.read'))throw new HttpException('Você não tem acesso a este quadro.',403);
      sessions=sessions.filter(session=>session.environmentId===environmentId&&session.boardId===target.boardId&&session.projectId===target.projectId);
    }
    return sessions
      .sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  }

  async owner(user:string,id:string){
    const session=(await this.storedSessions(user)).find(candidate=>candidate.id===id);
    if(!session)throw new HttpException('Conversa não encontrada.',404);
    await this.projects.get(session.projectId,user);
    if(!session.environmentId||!session.boardId)throw new HttpException('Conversa antiga sem vínculo seguro a ambiente; inicie uma nova conversa.',409);
    const target=await this.planningTarget(user,session.environmentId);
    if(target.boardId!==session.boardId||target.projectId!==session.projectId)throw new HttpException('O vínculo do ambiente mudou. Inicie uma nova conversa.',409);
    return session;
  }

  async create(user:string,body:Payload){
    if(typeof body.environmentId!=='string'||Object.keys(body).length!==1)throw new HttpException('Selecione um ambiente válido.',400);
    await this.access.require(user,'projects.read');
    const target=await this.planningTarget(user,body.environmentId);
    const session=await callForgeCodex({actorId:user,projectId:target.projectId,operation:'create'}) as Omit<Session,'environmentId'|'boardId'>;
    if(typeof session?.id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(session.id)||session.projectId!==target.projectId||
      typeof session.title!=='string'||typeof session.createdAt!=='string'){
      throw new HttpException('Resposta inválida do Forge.',502);
    }
    const scopedSession:Session={...session,...target};
    await this.db.query(
      "UPDATE users SET preferences=jsonb_set(COALESCE(preferences,'{}'::jsonb),'{forgePlanningSessions}',COALESCE(preferences->'forgePlanningSessions','{}'::jsonb)||$2::jsonb) WHERE id=$1",
      [user,JSON.stringify({[session.id]:scopedSession})]);
    return scopedSession;
  }

  async conversation(user:string,id:string,operation:'read'|'turn'|'interrupt',parameters:Payload={}){
    await this.access.require(user,'projects.read');
    const {projectId}=await this.owner(user,id);
    return callForgeCodex({...parameters,actorId:user,projectId,sessionId:id,operation});
  }

  async activity(user:string){
    const entries=await this.db.query<{
      id:string; kind:string; title:string; status:string; cardId:string|null; boardId:string|null;
      projectId:string|null; updatedAt:string;
    }>(`WITH operations AS (
      SELECT 'run:'||id AS id,'development' AS kind,'Execução de desenvolvimento' AS title,status,user_id AS actor,card_id,project_id,COALESCE(finished_at,started_at,created_at) AS changed FROM card_runs
      UNION ALL SELECT 'card:'||id,'card','Assistência no cartão',status,user_id,card_id,project_id,COALESCE(finished_at,started_at,created_at) FROM card_ai_runs
      UNION ALL SELECT 'comment:'||comment_id,'comment','Assistência em comentário',status,user_id,card_id,project_id,COALESCE(finished_at,started_at,created_at) FROM card_ai_comment_jobs
      UNION ALL SELECT 'context:'||id,'context','Contexto compilado','captured',actor_id,card_id,project_id,created_at FROM context_run_manifests
      UNION ALL SELECT 'rag:'||event_sequence,'rag','Consulta de contexto',phase,actor_id,card_id,project_id,recorded_at FROM context_bridge_events
      UNION ALL SELECT 'ai:'||id,kind,'Atividade de IA',status,actor_id,card_id,project_id,updated_at FROM ai_activity_events
    )
    SELECT o.id,o.kind,o.title,o.status,o.card_id AS "cardId",l.board_id AS "boardId",o.project_id AS "projectId",o.changed AS "updatedAt"
    FROM operations o LEFT JOIN cards c ON c.id=o.card_id LEFT JOIN lists l ON l.id=c.list_id
    WHERE o.actor=$1 AND o.changed>now()-interval '7 days' ORDER BY o.changed DESC,o.id LIMIT 100`,[user]);
    const authorized=await Promise.all(entries.map(async entry=>{
      if(entry.cardId&&(!entry.boardId||!await this.access.boardPermission(entry.boardId,user,'boards.read')))return null;
      if(entry.projectId){
        try{await this.projects.get(entry.projectId,user);}catch{return null;}
      }
      return {id:entry.id,kind:entry.kind,title:entry.title,status:entry.status,updatedAt:entry.updatedAt,detail:null,card:null,project:null};
    }));
    return authorized.filter(entry=>entry!==null);
  }
}

@Controller('codex-ide')
export class CodexIdeController {
  constructor(@Inject(CodexIdeService) private service:CodexIdeService){}

  private async user(req:AccessRequest,write=false){
    if(req.headers['x-orbit-profile-simulation']!==undefined||req.headers['x-orbit-act-as']!==undefined){
      throw new HttpException('A operação exige a identidade real do ator.',403);
    }
    const user=req.orbitActor||'';
    await this.service.authorize(user,write);
    return user;
  }

  @Get('catalog') async catalog(@Req() req:AccessRequest){return this.service.catalog(await this.user(req));}
  @Get('activity') async activity(@Req() req:AccessRequest){return this.service.activity(await this.user(req));}
  @Get('autorun') async autorun(@Req() req:AccessRequest){return this.service.autorunPreference(await this.user(req));}
  @Patch('autorun') async setAutorun(@Req() req:AccessRequest,@Body() body:Payload){
    return this.service.setAutorunPreference(await this.user(req,true),body);
  }
  @Get('card-autorun-queue') async cardAutorunQueue(@Req() req:AccessRequest){await this.user(req);return {available:false,items:[]};}
  @Get('sessions') async sessions(@Req() req:AccessRequest,@Query('environmentId') environmentId?:string){
    if(!environmentId||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(environmentId))throw new HttpException('Informe o ambiente da conversa.',400);
    return this.service.sessions(await this.user(req),environmentId);
  }
  @Post('sessions') async create(@Req() req:AccessRequest,@Body() body:Payload){return this.service.create(await this.user(req,true),body);}
  @Get('sessions/:id') async read(@Req() req:AccessRequest,@Param('id') id:string){return this.service.conversation(await this.user(req),id,'read');}
  @Post('sessions/:id/turn') async turn(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:Payload){
    await this.user(req,true);
    if(!body||Object.keys(body).length!==1||typeof body.text!=='string'||!body.text.trim()||body.text.length>40_000)throw new HttpException('Envie apenas o texto da solicitação de planejamento.',400);
    return this.service.conversation(await this.user(req,true),id,'turn',{text:body.text});
  }
  @Post('sessions/:id/action') async action(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:Payload){
    await this.user(req,true);
    if(!body||Object.keys(body).length!==1||body.action!=='interrupt')throw new HttpException('Ação indisponível na reconciliação de demandas.',403);
    return this.service.conversation(await this.user(req,true),id,'interrupt',{action:'interrupt'});
  }
}
