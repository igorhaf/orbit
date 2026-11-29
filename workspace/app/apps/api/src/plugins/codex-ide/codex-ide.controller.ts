import {Body,Controller,Get,HttpException,Inject,Injectable,Optional,Param,Patch,Post,Query,Req} from '@nestjs/common';
import {Db} from '../../db';
import {AccessService,type AccessRequest} from '../../access/access';
import {PluginRegistry} from '../../execution/registries';
import {ProjectRegistry} from '../../execution/project-registry';
import {assertAiCodeDevelopmentAllowed} from '../../execution/runtime-code-policy';
import {orbitContextRuntime} from '../../orbit-architecture';
import {callForgeCodex} from './forge-gateway.client';
import {CardExecutionService} from '../../execution/execution.service';

type Payload = Record<string,unknown>;
type Session = {id:string;projectId:string;title:string;createdAt:string};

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
    const projects=await this.projects.list(user);
    return {models:{data:[]},projects:projects.map(({id,name})=>({id,name}))};
  }

  async sessions(user:string){
    const projects=new Set((await this.projects.list(user)).map(project=>project.id));
    return (await this.storedSessions(user)).filter(session=>projects.has(session.projectId))
      .sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  }

  async owner(user:string,id:string){
    const session=(await this.storedSessions(user)).find(candidate=>candidate.id===id);
    if(!session)throw new HttpException('Conversa não encontrada.',404);
    await this.projects.get(session.projectId,user);
    return session;
  }

  async create(user:string,body:Payload){
    if(typeof body.projectId!=='string'||Object.keys(body).length!==1)throw new HttpException('Projeto inválido.',400);
    await this.access.require(user,'projects.read');
    const project=await this.projects.get(body.projectId,user);
    const session=await callForgeCodex({actorId:user,projectId:project.id,operation:'create'}) as Session;
    if(typeof session?.id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(session.id)||session.projectId!==project.id||
      typeof session.title!=='string'||typeof session.createdAt!=='string'){
      throw new HttpException('Resposta inválida do Forge.',502);
    }
    await this.db.query(
      "UPDATE users SET preferences=jsonb_set(COALESCE(preferences,'{}'::jsonb),'{forgePlanningSessions}',COALESCE(preferences->'forgePlanningSessions','{}'::jsonb)||$2::jsonb) WHERE id=$1",
      [user,JSON.stringify({[session.id]:session})]);
    return session;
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
  @Get('autorun') async autorun(@Req() req:AccessRequest){await this.user(req);return {available:false,enabled:false};}
  @Patch('autorun') async setAutorun(@Req() req:AccessRequest){
    await this.user(req,true);
    throw new HttpException('O autorun ainda está indisponível no Workspace.',503);
  }
  @Get('card-autorun-queue') async cardAutorunQueue(@Req() req:AccessRequest){await this.user(req);return {available:false,items:[]};}
  @Get('sessions') async sessions(@Req() req:AccessRequest){return this.service.sessions(await this.user(req));}
  @Post('sessions') async create(@Req() req:AccessRequest,@Body() body:Payload){return this.service.create(await this.user(req,true),body||{});}
  @Get('sessions/:id') async read(@Req() req:AccessRequest,@Param('id') id:string,@Query('after') after:string){
    return this.service.conversation(await this.user(req),id,'read',{after:Number(after)||0});
  }
  @Post('sessions/:id/turn') async turn(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:Payload){
    const user=await this.user(req,true);
    if(!body||Object.keys(body).length!==1||typeof body.text!=='string'||!body.text.trim()||body.text.length>40_000){
      throw new HttpException('Envie apenas o texto da solicitação de planejamento.',400);
    }
    return this.service.conversation(user,id,'turn',{text:body.text});
  }
  @Post('sessions/:id/action') async action(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:Payload){
    const user=await this.user(req,true);
    if(!body||Object.keys(body).length!==1||body.action!=='interrupt')throw new HttpException('Ação indisponível no planejamento.',403);
    return this.service.conversation(user,id,'interrupt');
  }
}
