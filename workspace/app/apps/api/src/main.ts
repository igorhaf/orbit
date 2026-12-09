import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {environmentUpdateStep} from './plugins/environment-management/delivery-adapter';
import {environmentManagementPlugin} from './plugins/environment-management/environment-management.plugin';
import {platformOperationsPlugin} from './plugins/environment-management/ai-economy.plugin';
import {EnvironmentOperations,EnvironmentManagementController,SpiderOperationsProxyController,CoreCompatibilityReport} from './plugins/environment-management/environment-management';
import {PlatformHealthService} from './plugins/environment-management/runtime/host-monitor';
import {ReleaseOperationsService} from './plugins/environment-management/runtime/release-operations';
import {RagMonitoringService} from './plugins/environment-management/runtime/rag-monitoring';
import {EnvironmentProvisioningService} from './plugins/environment-management/runtime/provisioning';
import {SpiderOperationsService} from './plugins/environment-management/runtime/spider-operations';
import {VaultService} from './plugins/vault/vault.service';
import {VaultController} from './plugins/vault/vault.controller';
import {vaultPlugin,installVaultAccess,vaultFeatureAccess} from './plugins/vault/vault.plugin';
import {recordCardsPlugin,RecordCardsService,RecordCardsController} from './plugins/record-cards/record-cards.plugin';
import { projectBoardsPlugin, projectBoardCreationAccess } from './plugins/project-boards/project-boards.plugin';
import { BoardMembershipService } from './boards/board-membership';
import { setCardArchived } from './cards/card-archive';
import { collectionsPlugin, installCollectionsAccess } from './plugins/collections/collections.plugin';
import { processBoardPlugin } from './plugins/process-board/process-board.plugin';
import {genericPlugins} from './plugins/records/catalog';
import {ExtensionRecords} from './plugins/records/records.service';
import {ExtensionRecordsController} from './plugins/records/records.controller';
import {DocumentScanner} from './plugins/records/documents';
import {auditHistoryPlugin,AuditHistoryController} from './plugins/records/audit';
import {visualBoardPlugin,structuredViewPlugin} from './plugins/board-views/board-view.plugins';
import {BoardViewsService,BoardViewsController} from './plugins/board-views/board-views';
import {hasBoardViewAfterChange,REQUIRED_BOARD_VIEW_PLUGIN_IDS} from './plugins/board-views/required-views';
import {QueueManagement} from './plugins/ai/queue-management';
import {AccessManagement,AccessManagementController} from './access/management';
import {AuthLifecycle,SmtpAuthMailer} from './access/auth-lifecycle';
import {MfaService} from './access/mfa';
import {SocialLoginService} from './access/social-login';
import {resolveLoginFactors} from './access/login-factors';
import {LoginAccount,LoginAttemptLimiter,authenticateLoginAccount} from './access/login-attempts';
import {recordSuccessfulLogin} from './access/login-history';
import {configuredRequestLimit,RequestRateLimiter} from './access/request-rate-limits';
import {AccessService,AccessGuard,AccessController} from './access/access';
import type {AccessRequest} from './access/access';
import {WorkspacesService,WorkspacesController,workspacesPlugin} from './workspaces/workspaces.plugin';
import {WorkspaceBrandingService,WorkspaceBrandingController,PublicWorkspaceBrandingController,workspaceBrandingPlugin} from './workspaces/workspace-branding';
import {AiPluginModule,aiPluginDefinition} from './plugins/ai/ai.plugin';
import {OrbitKnowledgeRetentionService} from './plugins/ai/knowledge-retention';
import {WebhooksController,WebhooksService,webhooksPlugin} from './plugins/webhooks';
import {codexIdePlugin} from './plugins/codex-ide/codex-ide.plugin';
import {CodexIdeService,CodexIdeController,validateReconciliationChanges,reconcileCompletedRun,assertRealReconciliationActor,readReconciliationRun,authorizeReconciliationRun} from './plugins/codex-ide/codex-ide.controller';
import {forgeRunGatewayHandler,forgeRunGatewayPath} from './plugins/codex-ide/forge-run-gateway';
import {callForgeCodex} from './plugins/codex-ide/forge-gateway.client';
import {softwareDevelopmentPlugin} from './plugins/software-development/software-development.plugin';
import {CardLayoutsService,CardLayoutsController,CardImpactController} from './plugins/card-layouts';
import {labelsPlugin} from './plugins/labels/labels.plugin';
import {LabelsManagerService,LabelsManagerController} from './plugins/labels/labels.manager';
import {CardTypesService,CardTypesController} from './plugins/card-types';
import 'reflect-metadata';
import { enforceCodexQuota } from './codex-limits';
import 'dotenv/config';
import { Module, Injectable, Controller, Get, Post, Patch, Delete, Body, Param, Query, Req, Res, HttpException, Inject, Optional } from '@nestjs/common';
import {AlexaOrbitService,ORBIT_VOICE_OPERATIONS} from './alexa-orbit/alexa-orbit.service';
import {MetaWhatsAppAssistantService,MetaWhatsAppAssistantController,metaWhatsAppAssistantPlugin,META_WHATSAPP_OPERATIONS} from './plugins/meta-whatsapp-assistant/meta-whatsapp-assistant.plugin';
import {AlexaSecurity} from './alexa-orbit/security';
import {alexaOrbitBodyParser} from './alexa-orbit/body-parser';
import {AlexaOrbitController,alexaOrbitPluginDefinition} from './alexa-orbit/alexa-orbit.plugin';
import { MonitoringController, MonitoringService } from './monitoring';
import { NestFactory } from '@nestjs/core';
import { NextFunction, Request, Response, json, urlencoded } from 'express';
import * as jwt from 'jsonwebtoken';
import {containsSecretText,redact} from './execution/security';
import {loadVaultEnvironment} from './credential-store';
import { join, resolve } from 'node:path';
import { PoolClient } from 'pg';
import { Db } from './db';
import {insertCommentBundle, type PreparedCommentAttachment} from './comments/comment-bundle';
import {ORBIT_AI_CARD,AiCardOperations} from './plugins/ai-port';
import {aiCardProviders} from './plugins/ai/card-service';
import { assertOrbitFields, orbitArchitecture, orbitContextRuntime } from './orbit-architecture';
import { assertAiCodeDevelopmentPluginCanBeEnabled } from './execution/runtime-code-policy';
import { ProjectRegistry } from './execution/project-registry';
import { CardExecutionService } from './execution/execution.service';
import { CardExecutionController } from './execution/execution.controller';
import { FeaturesController, FeaturesService, SINGLE_EMAIL } from './features';
import { cardKindFromTitle, descriptionAfterTitleEdit, dueDateFromTitle, recurrenceOptions, reminderOptions } from './card-rules';
import { CardExtensionsController, CardExtensionsService } from './card-extensions';
import { CodexAiService } from './codex-ai';
import { Server } from 'socket.io';
import { OrbitEvents } from './orbit-events';
import { PromptSessionsService } from './prompt-sessions';
import { PluginRegistry } from './execution/registries';
import { notebooksPlugin } from './plugins/notebooks';
import { PluginNotifications, cardNotificationPlugin } from './plugins/notifications';
import { CalendarController, CalendarService } from './calendar/calendar.service';
import { CalendarSourceRegistry } from './calendar/source-registry';
import { OrbitCardCalendarSource } from './calendar/orbit-card-provider';
import { GoogleCalendarController, GoogleCalendarPlugin, googleCalendarPluginDefinition } from './calendar/google-calendar.plugin';
import { SecretVault } from './secrets';
import { GmailProvider } from './mail/gmail.plugin';
import { OutlookMailProvider } from './mail/outlook-mail.plugin';
import { MailProviderRegistry } from './mail/provider-registry';
import { MailConnectionClient } from './mail/connection-client';
import { MailController, MailService, mailPluginDefinition } from './mail/mail.service';
import { GitHubClient } from './github/github.client';
import { GitHubController, GitHubPlugin, githubPluginDefinition } from './github/github.plugin';
import { GitController, GitPlugin, gitPluginDefinition } from './git/git.plugin';
import {CloudflareTunnelPlugin,CloudflareTunnelController,cloudflareTunnelPluginDefinition} from './cloudflare-tunnel/cloudflare-tunnel.plugin';
import { DropboxClient } from './dropbox/dropbox.client';
import { DropboxController, DropboxPlugin, dropboxPluginDefinition } from './dropbox/dropbox.plugin';
import { MicrosoftGraphClient } from './calendar/microsoft-graph';
import { MicrosoftGraphSubscriptionManager } from './calendar/microsoft-subscriptions';
import { OutlookCalendarController, OutlookCalendarPlugin, outlookCalendarPluginDefinition } from './calendar/outlook-calendar.plugin';
import { MicrosoftTeamsPlugin, microsoftTeamsPluginDefinition } from './calendar/microsoft-teams.plugin';
import { notebookHtmlToMarkdown } from './notebook-markdown';
import { sanitizeNotebookHtml } from './notebook-sanitizer';
import { PlannerController, PlannerPlugin, plannerPluginDefinition } from './planner/planner.plugin';
import { EnvironmentSettingsController } from './env-settings';
import { restoreDatabaseBackup } from './database-backup';
import {BackupDestinationRegistry} from './backup-destinations';
import {BackupService} from './backup-service';
import {GoogleCredentials} from './google/credentials';
import {GoogleDriveBackupController,GoogleDriveBackupPlugin,googleDriveBackupPluginDefinition} from './google/drive-backup.plugin';
import {CommandExecutorRegistry,DeliveryCredentialService,LocalCommandExecutor,SshCommandExecutor} from './delivery/executors';
import {DeliveryGitService} from './delivery/git-service';
import {DeliveryHandlers,DeploymentStrategyRegistry,PromotionStrategyRegistry} from './delivery/handlers';
import {StepHandlerRegistry} from './delivery/contracts';
import {DeliveryManagement} from './delivery/management';
import {DeliveryRunner} from './delivery/runner';
import {DeliveryController,deliveryPluginDefinition,sshPluginDefinition} from './delivery/controller';

type Payload = Record<string, unknown>;
function reconciliationExcerpt(before:string,after:string){
  let prefix=0;while(prefix<before.length&&prefix<after.length&&before[prefix]===after[prefix])prefix++;
  let suffix=0;while(suffix<before.length-prefix&&suffix<after.length-prefix&&before[before.length-1-suffix]===after[after.length-1-suffix])suffix++;
  const excerpt=(value:string,end:number)=>{const start=Math.max(0,prefix-100);return `${start>0?'…':''}${value.slice(start,Math.min(end,prefix+260))}${end<value.length-suffix?'…':''}`};
  return {before:excerpt(before,before.length-suffix),after:excerpt(after,after.length-suffix)};
}
function shortExcerpt(value:string){return value.trim().slice(0,360)}
const fail = (message: string, code = 400): never => { throw new HttpException({ message }, code); };
const value = (v: unknown, name: string, max = 300) => {
  if (typeof v !== 'string' || !v.trim() || v.trim().length > max) fail(`${name} inválido.`);
  return (v as string).trim();
};
const optionalText = (v: unknown, max = 10000) => {
  if (typeof v !== 'string' || v.length > max) fail('Texto inválido.');
  return v as string;
};
const optionalDate = (v: unknown): Date | null => {
  if (v === null || v === '') return null;
  if (typeof v !== 'string') return fail('Data inválida.');
  const date = new Date(v);
  if (Number.isNaN(date.getTime())) return fail('Data inválida.');
  return date;
};
const uuid = (v: string) => { if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) fail('ID inválido.'); return v; };

const positionIndex = (v: unknown, length: number) => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > length) fail('Posição inválida.');
  return v as number;
};
const listColors = new Set(['blue','green','yellow','orange','red','purple','pink','teal']);

@Injectable()
class Service {
  constructor(@Inject(Db) private db: Db, @Inject(FeaturesService) private features: FeaturesService, @Optional() @Inject(ORBIT_AI_CARD) private ai:AiCardOperations|undefined,@Inject(PromptSessionsService) private prompts:PromptSessionsService,@Inject(OrbitEvents) private events:OrbitEvents,@Inject(DeliveryRunner) private delivery:DeliveryRunner,@Inject(CardTypesService) private cardTypes:CardTypesService,@Inject(CardLayoutsService) private cardLayouts:CardLayoutsService,@Inject(MfaService) private mfa:MfaService,@Optional() @Inject(BackupService) private backups?:BackupService) {}
  private async classifyTitle(title:string,userId:string){
    const result=cardKindFromTitle(title,process.env.WEB_ORIGIN||'http://localhost:3000');
    if(result.targetBoardId)await this.member(result.targetBoardId,userId);
    return result;
  }
  private async copyCardContent(client:PoolClient,sourceCard:string,targetCard:string,parts:{checklists:boolean}={checklists:true}) {
    await client.query(`INSERT INTO card_plugin_layouts(card_id,plugin_ids,data,card_type_id) SELECT $1,plugin_ids,data,card_type_id FROM card_plugin_layouts WHERE card_id=$2
      ON CONFLICT(card_id) DO UPDATE SET plugin_ids=ARRAY(SELECT DISTINCT unnest(card_plugin_layouts.plugin_ids||EXCLUDED.plugin_ids)),data=card_plugin_layouts.data||EXCLUDED.data,card_type_id=COALESCE(card_plugin_layouts.card_type_id,EXCLUDED.card_type_id)`,[targetCard,sourceCard]);
    if(parts.checklists){
      const groups=(await client.query('SELECT id,title,position FROM checklists WHERE card_id=$1 ORDER BY position',[sourceCard])).rows;
      if(groups.length){
        const copy=(await client.query("INSERT INTO checklists(card_id,title,position) VALUES($1,'Checklist',0) RETURNING id",[targetCard])).rows[0];
        await client.query(`INSERT INTO checklist_items(card_id,checklist_id,text,completed,position,due_date)
          SELECT $1,$2,ci.text,ci.completed,row_number() OVER (ORDER BY cl.position,ci.position,ci.id)-1,ci.due_date
          FROM checklist_items ci JOIN checklists cl ON cl.id=ci.checklist_id
          WHERE cl.card_id=$3 ORDER BY cl.position,ci.position,ci.id`,[targetCard,copy.id,sourceCard]);
      }
    }
  }
  user(req: Request) { return this.features.user(req); }
  private assertCardTextSafe(text:string){if(containsSecretText(text))fail('Credenciais não podem ser armazenadas em cartões ou comentários. Use uma referência de credencial.');}
  private safeCardText(text:string){this.assertCardTextSafe(text);return text;}
  async notebooks(userId:string) {
    const shared=await this.features.access?.sharedResources(userId,'notebooks')||[],root=this.features.access?await this.features.access.isRootBypass(userId):Boolean((await this.db.one('SELECT is_root FROM users WHERE id=$1',[userId]))?.is_root);return this.db.query('SELECT id,title,content_html,created_at,updated_at FROM notebooks WHERE owner_id=$1 OR id=ANY($2::uuid[]) OR $3 ORDER BY updated_at DESC',[userId,shared,root]);
  }
  async createNotebook(userId:string,body:Payload) {
    const title=body.title===undefined?'Nova anotação':value(body.title,'Título',160);
    return this.db.one('INSERT INTO notebooks(owner_id,title) VALUES($1,$2) RETURNING id,title,content_html,created_at,updated_at',[userId,title]);
  }
  async updateNotebook(id:string,userId:string,body:Payload) {
    uuid(id);
    if(body.title===undefined&&body.content_html===undefined) fail('Nada para atualizar.');
    const title=body.title===undefined?null:value(body.title,'Título',160);
    const content=body.content_html===undefined?null:sanitizeNotebookHtml(body.content_html);
    const row=await this.db.one('UPDATE notebooks SET title=COALESCE($3,title),content_html=COALESCE($4,content_html),updated_at=now() WHERE id=$1 AND owner_id=$2 RETURNING id,title,content_html,created_at,updated_at',[id,userId,title,content]);
    if(!row) fail('Anotação não encontrada.',404);
    return row;
  }
  async deleteNotebook(id:string,userId:string) {
    uuid(id); const row=await this.db.one('DELETE FROM notebooks WHERE id=$1 AND owner_id=$2 RETURNING id',[id,userId]);
    if(!row) fail('Anotação não encontrada.',404); return {ok:true};
  }
  async copyNotebookToCard(id:string,userId:string,body:Payload) {
    uuid(id);
    const listId=uuid(value(body.list_id,'Lista',36));
    const boardId=await this.listBoard(listId,userId);
    const notebook=await this.db.one<{title:string;content_html:string}>('SELECT title,content_html FROM notebooks WHERE id=$1 AND owner_id=$2',[id,userId]);
    if(!notebook)fail('Caderno não encontrado.',404);
    const source=notebook as {title:string;content_html:string};
    const description=notebookHtmlToMarkdown(source.content_html);
    const card=await this.db.one<{id:string;url_token:string}>(`INSERT INTO cards(list_id,title,description,position,kind)
      VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM cards WHERE list_id=$1 AND archived_at IS NULL),0),'normal')
      RETURNING id,url_token`,[listId,source.title,description]);
    return {card_id:card!.id,board_id:boardId,url_token:card!.url_token};
  }
  async member(boardId: string, userId: string, allowClosed = false) {
    uuid(boardId);
    if(this.features.access&&!await this.features.access.boardPermission(boardId,userId))fail('Quadro não encontrado.',404);
    let row = await this.db.one('SELECT bm.role,b.closed_at FROM authorized_board_members bm JOIN boards b ON b.id=bm.board_id WHERE bm.board_id=$1 AND bm.user_id=$2', [boardId, userId]);
    if (!row && this.features.access&&await this.features.access.boardPermission(boardId,userId))row=await this.db.one("SELECT closed_at,'member' AS role FROM boards WHERE id=$1",[boardId]);
    if (!row) return fail('Quadro não encontrado.', 404);
    if (row.closed_at && !allowClosed) fail('Este quadro está fechado. Reabra-o para editar.', 409);
    return row;
  }
  async listBoard(listId: string, userId: string, allowArchived = false) {
    uuid(listId);
    const row = await this.db.one('SELECT board_id,archived_at FROM lists WHERE id=$1', [listId]);
    if (!row) return fail('Lista não encontrada.', 404);
    await this.member(row.board_id, userId);
    if (row.archived_at && !allowArchived) fail('Esta lista está arquivada.',409);
    return row.board_id as string;
  }
  async cardBoard(cardId: string, userId: string, allowClosed = false) {
    uuid(cardId);
    const row = await this.db.one('SELECT l.board_id,l.archived_at AS list_archived,c.archived_at AS card_archived,EXISTS(SELECT 1 FROM vault_items WHERE card_id=c.id) AS in_vault FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1', [cardId]);
    if (!row) return fail('Cartão não encontrado.', 404);
    if (row.in_vault) fail('Este cartão está no cofre.',409);
    await this.member(row.board_id, userId, allowClosed);
    if ((row.list_archived || row.card_archived) && !allowClosed) fail('Este cartão está arquivado.',409);
    return row.board_id as string;
  }
  private async contentCard(cardId:string,userId:string){
    const boardId=await this.cardBoard(cardId,userId);
    const row=await this.db.one('SELECT kind FROM cards WHERE id=$1 AND NOT EXISTS(SELECT 1 FROM vault_items WHERE card_id=$1)',[cardId]);
    if(!row||!['normal','template'].includes(row.kind))fail('Este tipo de cartão não possui detalhes editáveis.',409);
    return boardId;
  }
  pluginsChanged(id:string){this.events.pluginsChanged(id)}
  featuresAccessRevoke(user:string){this.features.access?.revoke(user)}
  async register() { return fail('Cadastro desativado. Contas são criadas pela administração de acessos.', 403); }
  async login(body: Payload,origin='unknown',userAgent?:string) {
    const email = value(body.email, 'E-mail', 255).toLowerCase();
    const attempts=new LoginAttemptLimiter(this.db);
    const rootAccount=await this.db.one<{is_root:boolean}>('SELECT is_root FROM users WHERE email=$1',[email]);
    if(!rootAccount?.is_root&&!await attempts.tryStartAttempt(email,origin))throw new HttpException({message:'Muitas tentativas de acesso. Aguarde antes de tentar novamente.',retry_after_seconds:await attempts.retryAfterSeconds(email,origin)},429);
    const resolution=await resolveLoginFactors(email,body.mfa_challenge_id,body.mfa_code,()=>authenticateLoginAccount(this.db,email,value(body.password,'Senha',200)),this.mfa,()=>attempts.recordSuccess(email,origin));
    if(resolution.kind==='challenge')return {mfa_required:true,...resolution.challenge,email:resolution.email};
    return this.issueSession(resolution.account,userAgent);
  }
  async socialSession(row:LoginAccount,userAgent?:string):Promise<{user:{id:string;name:string;email:string;avatar_url:string|null;preferences:unknown;is_root:boolean};token:string}|{mfa_required:true;challenge_id:string;email_hint:string;email:string}>{if(row.mfa_enabled)return {mfa_required:true,...await this.mfa.requestLogin(row.id),email:row.email};return this.issueSession(row,userAgent)}
  private async issueSession(row:LoginAccount,userAgent?:string){await recordSuccessfulLogin(this.db,row.id,userAgent);return {user:{id:row.id,name:row.name,email:row.email,avatar_url:row.avatar_url,preferences:row.preferences,is_root:row.is_root},token:jwt.sign({sub:row.id,email:row.email,version:row.session_version},process.env.JWT_SECRET!,{expiresIn:'14d'})}}
  async inboxEmail(body:Payload, token?:string) {
    if(!process.env.EMAIL_INGEST_TOKEN||token!==process.env.EMAIL_INGEST_TOKEN) fail('Entrada de e-mail não autorizada.',401);
    const subject=value(body.subject||body.title,'Assunto',300); const text=optionalText(body.body||'',10000);
    const user=await this.db.one('SELECT id FROM users WHERE email=$1',[SINGLE_EMAIL]);
    const inbox=await this.db.one('SELECT l.id FROM lists l JOIN boards b ON b.id=l.board_id WHERE b.owner_id=$1 AND b.is_inbox AND l.archived_at IS NULL LIMIT 1',[user!.id]);
    return this.createCard(inbox!.id,user!.id,{title:subject,description:text,card_type_id:'business-management'});
  }
  async me(userId: string) { return this.features.account(userId); }
  private aiOperations(){if(!this.ai)fail('O plugin de IA não está instalado.',409);return this.ai!;}
  aiCard(card:string,user:string,body:Payload){return this.aiOperations().aiCard(card,user,body)}
  aiComment(card:string,user:string,body:Payload){return this.aiOperations().aiComment(card,user,body)}
  aiMerge(user:string,body:Payload){return this.aiOperations().aiMerge(user,body)}
  aiEmailSummary(user:string,body:Payload,project?:string|null){return this.aiOperations().aiEmailSummary(user,{...body,email:typeof body.email==='string'?redact(body.email):body.email},project)}
  async createEmailCard(userId:string,body:Payload){
    const email=redact(optionalText(body.email,20_000));const sender=body.sender===undefined?null:redact(optionalText(body.sender,255));const subject=body.subject===undefined?null:redact(optionalText(body.subject,500));let listId:string|undefined;
    if(body.list_id!==undefined)listId=uuid(value(body.list_id,'Lista',36));else {const inbox=await this.db.one(`SELECT l.id FROM lists l JOIN boards b ON b.id=l.board_id WHERE b.owner_id=$1 AND b.is_inbox AND l.archived_at IS NULL ORDER BY l.position LIMIT 1`,[userId]);listId=typeof inbox?.id==='string'?inbox.id:undefined}if(!listId)fail('Inbox não encontrada.',404);const targetListId=listId as string;await this.listBoard(targetListId,userId);
    const target=await this.db.one<{ai_default_project_id:string|null}>(`SELECT b.ai_default_project_id FROM lists l JOIN boards b ON b.id=l.board_id WHERE l.id=$1 AND b.owner_id=$2`,[targetListId,userId]);
    const proposal=await this.aiEmailSummary(userId,{email},target?.ai_default_project_id||null);this.assertCardTextSafe(proposal.title);this.assertCardTextSafe(proposal.summary);for(const item of proposal.items)this.assertCardTextSafe(item);const created=await this.createCards(targetListId,userId,[proposal.title],undefined,'business-management');const cardId=created[0].id;await this.db.query('UPDATE cards SET description=$2,due_date=$3,updated_at=now() WHERE id=$1',[cardId,proposal.summary,proposal.due_date]);const group=await this.db.one(`INSERT INTO checklists(card_id,title,position) VALUES($1,'Checklist do e-mail',0) RETURNING id`,[cardId]);for(let index=0;index<proposal.items.length;index++)await this.db.query('INSERT INTO checklist_items(card_id,checklist_id,text,position) VALUES($1,$2,$3,$4)',[cardId,group!.id,proposal.items[index],index]);await this.db.query('INSERT INTO email_sources(card_id,sender,subject,body) VALUES($1,$2,$3,$4)',[cardId,sender,subject,email]);return {card_id:cardId,...proposal};
  }
  async inboundEmailCard(body:Payload,token:string|undefined){if(!process.env.EMAIL_INGEST_TOKEN||token!==process.env.EMAIL_INGEST_TOKEN)fail('Canal de e-mail não autorizado.',401);const account=await this.db.one('SELECT id FROM users WHERE email=$1',[SINGLE_EMAIL]);if(!account)fail('Conta não encontrada.',404);return this.createEmailCard(String((account as Payload).id),{email:body.body,sender:body.sender,subject:body.subject,list_id:body.list_id})}
  async boards(userId: string, status: string) {
    if (status !== 'active' && status !== 'closed') fail('Filtro inválido.');
    const rows = await this.db.query<{id:string;is_collection:boolean}>(`SELECT b.id,b.title,b.background,b.starred,b.owner_id,b.created_at,b.workspace_id,b.project_environment_id,pe.name AS project_environment_name,b.favorite_position,b.description,b.closed_at,b.is_inbox,b.is_collection,
      (SELECT 'data:'||m.mime_type||';base64,'||replace(encode(m.data,'base64'), E'\n', '') FROM board_media m WHERE m.board_id=b.id) AS background_image,
      w.name AS workspace_name,v.visited_at,
      (SELECT count(*)::int FROM authorized_board_members bm2 WHERE bm2.board_id=b.id) AS member_count,
      COALESCE(card_stats.card_count,0)::int AS card_count,
      0::int AS completed_card_count
      FROM boards b LEFT JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
      LEFT JOIN workspaces w ON w.id=b.workspace_id
      LEFT JOIN project_environments pe ON pe.id=b.project_environment_id
      LEFT JOIN board_visits v ON v.board_id=b.id AND v.user_id=$1
      LEFT JOIN LATERAL (
        SELECT count(*) AS card_count
        FROM lists l JOIN cards c ON c.list_id=l.id
        WHERE l.board_id=b.id AND l.archived_at IS NULL AND c.archived_at IS NULL AND c.kind<>'separator'
      ) card_stats ON true
      WHERE bm.user_id=$1 AND (b.closed_at IS NOT NULL)=($2='closed') ORDER BY b.starred DESC,b.favorite_position ASC NULLS LAST,v.visited_at DESC NULLS LAST,b.created_at DESC`, [userId,status]);
    if(!this.features.access)return rows;
    const base=await this.features.access.availableBoards(rows,userId);const provided=await this.features.access.additionalBoards(userId,status);
    return [...base,...provided.filter(board=>!base.some(existing=>existing.id===board.id))];
  }
  async projectEnvironments(userId: string) {
    if (!this.features.access || !await this.features.access.has(userId,'projects.read') && !await this.features.access.has(userId,'projects.write')) fail('Acesso aos projetos não permitido.',403);
    return this.db.query(`SELECT pe.id,pe.name,
      (SELECT b.id FROM boards b WHERE b.project_environment_id=pe.id AND NOT b.is_inbox AND NOT b.is_collection LIMIT 1) AS board_id,
      NOT EXISTS (SELECT 1 FROM boards b WHERE b.project_environment_id=pe.id AND NOT b.is_inbox AND NOT b.is_collection) AS available
      FROM project_environments pe ORDER BY pe.name,pe.id`);
  }
  private async canManageEnvironmentCatalog(userId:string) {
    return Boolean(this.features.access && await this.features.access.has(userId,'environments.manage'));
  }
  async createBoard(userId: string, body: Payload) {
    assertOrbitFields(body,orbitArchitecture.boardCreate);
    const title = value(body.title, 'Título', 160);
    const background = typeof body.background === 'string' && /^[a-z0-9-]{1,32}$/.test(body.background) ? body.background : 'blue';
    if (body.project_environment_id === undefined) fail('Selecione o projeto deste quadro.');
    const projectEnvironmentId = value(body.project_environment_id, 'Projeto do quadro', 48);
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(projectEnvironmentId)) fail('Ambiente do projeto inválido.');
    const projectEnvironmentName = value(body.project_environment_name, 'Nome do projeto', 100);
    if (!this.features.access || !await this.features.access.has(userId,'projects.write')) fail('Criar um quadro de projeto exige projects.write.',403);
    const canManageCatalog = await this.canManageEnvironmentCatalog(userId);
    let workspaceId: string;
    if (body.workspace_id) {
      workspaceId=uuid(value(body.workspace_id, 'Área de trabalho', 36));
      if (!(this.features.access&&await this.features.access.has(userId,'boards.write','workspace',workspaceId))&&!await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND owner_id=$2',[workspaceId,userId])) fail('Área de trabalho não encontrada.',404);
    } else {
      const workspace=await this.db.one('SELECT id FROM workspaces WHERE owner_id=$1 ORDER BY created_at LIMIT 1',[userId]);
      if (!workspace) return fail('Área de trabalho não encontrada.',404);
      workspaceId=workspace.id;
    }
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const occupied = await client.query('SELECT id FROM boards WHERE project_environment_id=$1 AND NOT is_inbox AND NOT is_collection LIMIT 1 FOR UPDATE',[projectEnvironmentId]);
      if (occupied.rowCount) fail('Este projeto já possui um quadro. Abra o quadro existente em vez de criar outro.',409);
      const existingProject = await client.query<{name:string}>('SELECT name FROM project_environments WHERE id=$1 FOR UPDATE',[projectEnvironmentId]);
      if (!existingProject.rowCount && !canManageCatalog) fail('Somente o Workspace pode cadastrar um ambiente novo.',403);
      if (existingProject.rowCount && existingProject.rows[0].name!==projectEnvironmentName && !canManageCatalog) fail('O nome do projeto deve corresponder ao catálogo do Workspace.',409);
      if (!existingProject.rowCount) await client.query('INSERT INTO project_environments(id,name) VALUES($1,$2)',[projectEnvironmentId,projectEnvironmentName]);
      else if (existingProject.rows[0].name!==projectEnvironmentName) await client.query('UPDATE project_environments SET name=$2,updated_at=now() WHERE id=$1',[projectEnvironmentId,projectEnvironmentName]);
      const { rows: [board] } = await client.query('INSERT INTO boards(title,background,owner_id,workspace_id,project_environment_id) VALUES($1,$2,$3,$4,$5) RETURNING *', [title,background,userId,workspaceId,projectEnvironmentId]);
      await client.query('INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,$3)', [board.id,userId,'owner']);
      await client.query(`INSERT INTO board_architecture_contracts(board_id,reference_board_id)
        SELECT $1,b.id FROM boards b JOIN ai_projects p ON p.id=b.ai_default_project_id
        WHERE b.owner_id=$2 AND p.is_internal_orbit AND b.closed_at IS NULL AND b.id<>$1
        ORDER BY b.created_at LIMIT 1`,[board.id,userId]);
      await client.query('COMMIT');
      await this.features.record(userId,board.id,null,'board_created',`criou o quadro ${title}`);
      return board;
    } catch (e) {
      await client.query('ROLLBACK');
      if ((e as {code?:string;constraint?:string}).code==='23505' && (e as {constraint?:string}).constraint==='boards_project_environment_one_board_idx') fail('Este projeto já possui um quadro. Abra o quadro existente em vez de criar outro.',409);
      throw e;
    } finally { client.release(); }
  }
  async board(boardId: string, userId: string) {
    await this.member(boardId,userId,true);
    await this.features.visit(boardId,userId);
    const board = await this.db.one(`SELECT b.id,b.title,b.background,b.description,b.closed_at,b.starred,b.owner_id,b.created_at,b.workspace_id,b.project_environment_id,pe.name AS project_environment_name,b.favorite_position,b.is_inbox,b.is_collection,b.ai_default_project_id,b.ai_default_model,b.ai_default_effort,u.ai_default_model AS ai_global_model,u.ai_default_effort AS ai_global_effort,
      (SELECT 'data:'||m.mime_type||';base64,'||replace(encode(m.data,'base64'), E'\n', '') FROM board_media m WHERE m.board_id=b.id) AS background_image FROM boards b JOIN users u ON u.id=$2 LEFT JOIN project_environments pe ON pe.id=b.project_environment_id WHERE b.id=$1`, [boardId,userId]);
    const lists = await this.db.query(`SELECT l.id,l.board_id,l.title,l.position,l.parent_list_id,l.color,l.collapsed
      FROM lists l WHERE l.board_id=$1 AND l.archived_at IS NULL ORDER BY l.parent_list_id NULLS FIRST,l.position,l.created_at`, [boardId]);
    const cards = await this.db.query(`SELECT slot.id,slot.list_id,slot.position,slot.kind,slot.target_board_id,slot.link_url,
      slot.mirror_source_id AS source_card_id,slot.mirror_expanded,c.kind AS source_kind,
      source_board.id AS source_board_id,source_board.title AS source_board_title,
      (SELECT title FROM boards WHERE id=slot.target_board_id) AS target_board_title,
      c.card_revision,c.title,c.description,slot.url_token,c.start_date,c.due_date,c.reminder_minutes,c.recurrence,false AS completed,c.ai_project_id,c.ai_model,c.ai_effort,c.ai_execution_mode,p.ai_default_model AS ai_project_default_model,p.ai_default_effort AS ai_project_default_effort,u.ai_default_model AS ai_global_model,u.ai_default_effort AS ai_global_effort,c.created_at,c.updated_at,
      c.schedule_start_at,c.schedule_end_at,c.schedule_all_day,c.schedule_time_zone,
      CASE WHEN c.schedule_start_at IS NULL THEN NULL ELSE json_build_object('startAt',c.schedule_start_at,'endAt',c.schedule_end_at,'allDay',c.schedule_all_day,'timeZone',c.schedule_time_zone) END AS schedule,
      (SELECT json_build_object('enabled',e.enabled,'project_id',e.project_id,'agent',e.agent,'executor',e.executor) FROM card_execution_configs e WHERE e.card_id=c.id AND e.enabled) AS execution,
      (SELECT json_build_object('status',CASE WHEN EXISTS(SELECT 1 FROM notifications failed WHERE failed.user_id=$2 AND failed.card_id=c.id
          AND failed.kind='card_execution' AND failed.title='Falha na execução' AND failed.read_at IS NULL) THEN 'failed' ELSE r.status END,
        'unread',EXISTS(SELECT 1 FROM notifications n WHERE n.user_id=$2 AND n.card_id=c.id AND n.kind='card_execution' AND n.read_at IS NULL))
        FROM card_runs r WHERE r.card_id=c.id ORDER BY r.created_at DESC LIMIT 1) AS result,
      (SELECT json_build_object('status',COALESCE(
        (SELECT active.status FROM card_ai_runs active WHERE active.card_id=c.id AND active.status IN ('queued','running','waiting_answer') ORDER BY CASE active.status WHEN 'waiting_answer' THEN 0 WHEN 'running' THEN 1 ELSE 2 END,active.created_at DESC,active.id DESC LIMIT 1),
        (SELECT CASE WHEN bool_or(jobs.status='running') THEN 'running' WHEN count(*) > 0 THEN 'queued' END FROM card_ai_comment_jobs jobs WHERE jobs.card_id=c.id AND jobs.status IN ('queued','running')),
        (SELECT 'error' WHERE EXISTS(SELECT 1 FROM notifications failed WHERE failed.user_id=$2 AND failed.card_id=c.id
          AND failed.kind='prompt_execution' AND failed.title='Falha no prompt' AND failed.read_at IS NULL)),
        (SELECT latest.status FROM card_ai_runs latest WHERE latest.card_id=c.id ORDER BY latest.started_at DESC,latest.id DESC LIMIT 1)),
        'finished_at',NULLIF(GREATEST(
          COALESCE((SELECT latest.finished_at FROM card_ai_runs latest WHERE latest.card_id=c.id ORDER BY latest.started_at DESC,latest.id DESC LIMIT 1),'-infinity'::timestamptz),
          COALESCE((SELECT max(n.created_at) FROM notifications n WHERE n.user_id=$2 AND n.card_id=c.id AND n.kind IN ('prompt_execution','card_execution')),'-infinity'::timestamptz)),
          '-infinity'::timestamptz),
        'unread',EXISTS(SELECT 1 FROM notifications n WHERE n.user_id=$2 AND n.card_id=c.id
          AND n.kind='prompt_execution' AND n.title<>'Prompt na fila' AND n.read_at IS NULL))) AS prompt,
      (c.due_date IS NOT NULL AND c.due_date<now()) AS overdue,
      COALESCE((SELECT json_agg(json_build_object('id',label.id,'name',label.name,'color',label.color) ORDER BY label.name,label.id) FROM card_labels cl JOIN labels label ON label.id=cl.label_id WHERE cl.card_id=c.id),'[]'::json) AS labels,
      (SELECT count(*)::int FROM comments cm WHERE cm.card_id=c.id) AS comment_count,
      (SELECT count(*)::int FROM card_contexts ref JOIN cards reference ON reference.id=ref.context_card_id
        JOIN lists reference_list ON reference_list.id=reference.list_id
        WHERE ref.card_id=c.id AND reference_list.board_id=source_list.board_id
          AND reference.archived_at IS NULL AND reference_list.archived_at IS NULL) AS context_count,
      (SELECT count(*)::int FROM checklist_items ci WHERE ci.card_id=c.id) AS checklist_total,
      (SELECT count(*)::int FROM checklist_items ci WHERE ci.card_id=c.id AND ci.completed) AS checklist_done,
      EXISTS(SELECT 1 FROM card_assignees ca WHERE ca.card_id=c.id AND ca.user_id=$2) AS assigned_to_me,
      COALESCE((SELECT json_agg(json_build_object('id',u.id,'name',u.name,'email',u.email,'avatar_url',u.avatar_url)) FROM card_assignees ca JOIN users u ON u.id=ca.user_id WHERE ca.card_id=c.id),'[]'::json) AS assignees,
      COALESCE((SELECT json_agg(json_build_object('field_id',v.field_id,'value',v.value,'type',f.type) ORDER BY f.position,f.id)
        FROM card_custom_values v JOIN custom_fields f ON f.id=v.field_id
        WHERE v.card_id=c.id AND f.board_id=source_board.id AND f.show_on_card),'[]'::json) AS custom_values
      FROM cards slot JOIN lists li ON li.id=slot.list_id
      JOIN cards c ON c.id=COALESCE(slot.mirror_source_id,slot.id)
      JOIN lists source_list ON source_list.id=c.list_id JOIN boards source_board ON source_board.id=source_list.board_id
      LEFT JOIN ai_projects p ON p.id=COALESCE(c.ai_project_id,(SELECT ai_default_project_id FROM boards WHERE id=source_board.id)) JOIN users u ON u.id=$2
      WHERE li.board_id=$1 AND li.archived_at IS NULL AND slot.archived_at IS NULL AND c.archived_at IS NULL
        AND NOT EXISTS(SELECT 1 FROM vault_items vaulted WHERE vaulted.card_id=c.id)
      ORDER BY slot.position,slot.created_at`, [boardId,userId]);
    const labels = await this.db.query('SELECT id,board_id,name,color FROM labels WHERE board_id=$1 ORDER BY name', [boardId]);
    const custom_fields = await this.db.query('SELECT * FROM custom_fields WHERE board_id=$1 ORDER BY position,id', [boardId]);
    const members = await this.features.access?.boardMembers(boardId,userId)??await this.db.query('SELECT u.id,u.name,u.email,u.avatar_url,bm.role,EXISTS(SELECT 1 FROM board_members board_share WHERE board_share.board_id=bm.board_id AND board_share.user_id=bm.user_id) AS direct_board_share FROM authorized_board_members bm JOIN users u ON u.id=bm.user_id WHERE bm.board_id=$1 ORDER BY bm.role DESC,u.name', [boardId]);
    const recordCard=await this.db.one<{card_id:string}>('SELECT card_id FROM record_card_links WHERE board_id=$1',[boardId]);
    const decorated=(await this.cardLayouts.decorateCards(cards)).map((card):Record<string,unknown>=>({...card,managed_record:recordCard?.card_id===card.id}));
    const record_scope=await this.features.access?.boardScope(boardId,userId);
    return { ...board, record_scope, lists: lists.map(list => ({...list, cards: decorated.filter(card => card.list_id === list.id)})), labels, members, custom_fields };
  }
  async updateBoard(boardId: string,userId: string,body: Payload) {
    await this.member(boardId,userId);
    const title = body.title === undefined ? null : value(body.title,'Título',160);
    const background = body.background === undefined ? null : value(body.background,'Cor',32);
    if (background && !/^[a-z0-9-]+$/.test(background)) fail('Cor inválida.');
    const starred = typeof body.starred === 'boolean' ? body.starred : null;
    const description = body.description === undefined ? undefined : optionalText(body.description);
    const rawFavoritePosition = body.favorite_position;
    if (rawFavoritePosition !== undefined && (typeof rawFavoritePosition !== 'number' || !Number.isInteger(rawFavoritePosition) || rawFavoritePosition < 0)) fail('Ordem de favorito inválida.');
    const requestedFavoritePosition = typeof rawFavoritePosition === 'number' ? rawFavoritePosition : undefined;
    let workspaceId: string | null = null;
    if (body.workspace_id !== undefined) {
      workspaceId=uuid(value(body.workspace_id, 'Área de trabalho', 36));
      if (!(this.features.access&&await this.features.access.has(userId,'boards.write','workspace',workspaceId))&&!await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND owner_id=$2',[workspaceId,userId])) fail('Área de trabalho não encontrada.',404);
    }
    const before=await this.db.one('SELECT starred,favorite_position FROM boards WHERE id=$1',[boardId]);
    let favoritePosition: number | null | undefined;
    if (starred===true && !before?.starred) {
      const row=await this.db.one('SELECT COALESCE(max(favorite_position)+1,0) AS next FROM boards WHERE owner_id=$1 AND starred',[userId]);
      favoritePosition=Number(row?.next||0);
    } else if (starred===false) favoritePosition=null;
    if (starred!==false && requestedFavoritePosition!==undefined) favoritePosition=requestedFavoritePosition;
    if (requestedFavoritePosition!==undefined && starred!==false && !before?.starred && starred!==true) fail('O quadro precisa ser favorito para alterar sua ordem.');
    const updated=await this.db.one(`UPDATE boards SET title=COALESCE($2,title),background=COALESCE($3,background),
      starred=COALESCE($4,starred),workspace_id=COALESCE($5,workspace_id),
      favorite_position=CASE WHEN $6::boolean THEN $7::double precision ELSE favorite_position END,
      description=CASE WHEN $8::boolean THEN $9::text ELSE description END
      WHERE id=$1 RETURNING *`,[boardId,title,background,starred,workspaceId,favoritePosition!==undefined,favoritePosition??null,description!==undefined,description??null]);
    if (title) await this.features.record(userId,boardId,null,'board_renamed',`renomeou o quadro para ${title}`);
    if (description!==undefined) await this.features.record(userId,boardId,null,'board_description','atualizou a descrição do quadro');
    if (background) await this.features.record(userId,boardId,null,'board_background','alterou a cor de fundo do quadro');
    return updated;
  }
  async deleteBoard(boardId: string,userId: string) {
    const member = await this.member(boardId,userId,true);
    if (!member || member.role !== 'owner') return fail('Apenas o proprietário pode excluir o quadro.',403);
    await this.db.query('DELETE FROM boards WHERE id=$1',[boardId]);
    return { ok: true };
  }
  async closeBoard(boardId: string,userId: string) {
    const member=await this.member(boardId,userId);
    if (!member || member.role!=='owner') fail('Apenas o proprietário pode fechar o quadro.',403);
    await this.db.query('UPDATE boards SET closed_at=now() WHERE id=$1',[boardId]);
    await this.features.record(userId,boardId,null,'board_closed','fechou o quadro');
    return {ok:true};
  }
  async reopenBoard(boardId: string,userId: string) {
    const member=await this.member(boardId,userId,true);
    if (!member || member.role!=='owner') fail('Apenas o proprietário pode reabrir o quadro.',403);
    await this.db.query('UPDATE boards SET closed_at=NULL WHERE id=$1',[boardId]);
    await this.features.record(userId,boardId,null,'board_reopened','reabriu o quadro');
    return {ok:true};
  }
  async boardActivity(boardId: string,userId: string,commentsOnly: string) {
    await this.member(boardId,userId,true);
    return this.db.query(`SELECT a.id,a.kind,a.body,a.created_at,a.card_id,a.board_id,
      b.title AS board_title,c.title AS card_title,c.url_token AS card_url_token,u.name AS actor_name FROM activities a
      JOIN users u ON u.id=a.actor_id LEFT JOIN boards b ON b.id=a.board_id
      LEFT JOIN cards c ON c.id=a.card_id WHERE a.board_id=$1 AND ($2::boolean=false OR a.kind='comment')
      ORDER BY a.created_at DESC LIMIT 100`,[boardId,commentsOnly==='true']);
  }
  async setBackgroundImage(boardId: string,userId: string,body: Payload) {
    await this.member(boardId,userId);
    const dataUrl=body.data_url;
    if (typeof dataUrl!=='string' || dataUrl.length>2100000) fail('Imagem inválida ou maior que 1,5 MB.');
    const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl as string);
    if (!match) return fail('Use uma imagem PNG, JPEG ou WebP.');
    const data=Buffer.from(match[2],'base64');
    if (!data.length || data.length>1500000 || data.toString('base64')!==match[2]) fail('Imagem inválida ou maior que 1,5 MB.');
    const valid=match[1]==='png' ? data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : match[1]==='jpeg' ? data[0]===255 && data[1]===216 && data[2]===255
      : data.toString('ascii',0,4)==='RIFF' && data.toString('ascii',8,12)==='WEBP';
    if (!valid) fail('O arquivo não corresponde ao formato informado.');
    await this.db.query(`INSERT INTO board_media(board_id,mime_type,data) VALUES($1,$2,$3)
      ON CONFLICT(board_id) DO UPDATE SET mime_type=excluded.mime_type,data=excluded.data,created_at=now()`,[boardId,`image/${match[1]}`,data]);
    await this.features.record(userId,boardId,null,'board_background','alterou a imagem de fundo do quadro');
    return {ok:true};
  }
  async removeBackgroundImage(boardId: string,userId: string) {
    await this.member(boardId,userId);
    await this.db.query('DELETE FROM board_media WHERE board_id=$1',[boardId]);
    await this.features.record(userId,boardId,null,'board_background','removeu a imagem de fundo do quadro');
    return {ok:true};
  }
  async copyBoard(boardId: string,userId: string,body: Payload) {
    await this.member(boardId,userId,true);
    const source=await this.db.one('SELECT * FROM boards WHERE id=$1',[boardId]);
    if (!source) return fail('Quadro não encontrado.',404);
    assertOrbitFields(body,orbitArchitecture.boardCreate);
    if (!this.features.access || !await this.features.access.has(userId,'projects.write')) fail('Copiar um quadro de projeto exige projects.write.',403);
    const projectEnvironmentId=source.project_environment_id;
    if (!projectEnvironmentId) fail('O quadro precisa estar vinculado a um projeto antes da cópia.',409);
    fail('Uma cópia herda o mesmo projeto, que já possui seu quadro canônico. A duplicação foi bloqueada para preservar um quadro por projeto.',409);
  }
  private boardMemberships() {
    return new BoardMembershipService({
      db:this.db,
      canManage:async(board,actor,allowClosed)=>{await this.member(board,actor,allowClosed);return Boolean(this.features.access&&await this.features.access.boardPermission(board,actor,'boards.write'))},
      canReadBoard:async(target)=>Boolean(this.features.access&&await this.features.access.has(target,'boards.read')),
      record:async(actor,board,kind)=>{const body=kind==='member_added'?'adicionou uma pessoa ao quadro':'removeu o acesso direto de uma pessoa ao quadro';await this.features.record(actor,board,null,kind,body)},
    });
  }
  async invite(boardId: string,userId: string,body:Payload) {
    if(!body||Object.keys(body).some(key=>key!=='email'))return fail('Solicitação inválida.');
    const result=await this.boardMemberships().inviteExistingAccount(boardId,userId,body.email);
    if(!result.ok)return fail(result.message,result.status);
    return result;
  }
  async removeBoardMember(boardId:string,userId:string,targetId:string) {
    uuid(boardId);uuid(targetId);
    const result=await this.boardMemberships().removeDirectMember(boardId,userId,targetId);
    if(!result.ok)return fail(result.message,result.status);
    return result;
  }
  async createList(boardId: string,userId: string,body: Payload) {
    assertOrbitFields(body,orbitArchitecture.listCreate);
    await this.member(boardId,userId);
    const title = value(body.title,'Título',160);
    const parentId=body.parent_list_id===undefined||body.parent_list_id===null||body.parent_list_id===''?null:uuid(value(body.parent_list_id,'Categoria pai',36));
    if(parentId){const parent=await this.db.one('SELECT id FROM lists WHERE id=$1 AND board_id=$2 AND archived_at IS NULL',[parentId,boardId]);if(!parent)fail('Categoria pai inválida.',400)}
    const client=await this.db.pool.connect();
    let list;
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE',[boardId]);
      const existing=(await client.query('SELECT id FROM lists WHERE board_id=$1 AND parent_list_id IS NOT DISTINCT FROM $2 AND archived_at IS NULL ORDER BY position,created_at',[boardId,parentId])).rows.map(row=>row.id as string);
      const index=body.position===undefined ? existing.length : positionIndex(body.position,existing.length);
      list=(await client.query('INSERT INTO lists(board_id,title,position,parent_list_id) VALUES($1,$2,$3,$4) RETURNING *',[boardId,title,index,parentId])).rows[0];
      existing.splice(index,0,list.id);
      for (let i=0;i<existing.length;i++) await client.query('UPDATE lists SET position=$2 WHERE id=$1',[existing[i],i]);
      await client.query('COMMIT');
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
    await this.features.record(userId,boardId,null,'list_created',`criou a lista ${title}`);
    return list;
  }
  async updateList(id: string,userId: string,body: Payload) {
    const boardId=await this.listBoard(id,userId);
    const title=body.title===undefined ? null : value(body.title,'Título',160);
    const parentRequested=body.parent_list_id!==undefined;
    const parentId=parentRequested&&(body.parent_list_id===null||body.parent_list_id==='')?null:parentRequested?uuid(value(body.parent_list_id,'Categoria pai',36)):undefined;
    if(parentId){const parent=await this.db.one('SELECT id FROM lists WHERE id=$1 AND board_id=$2 AND archived_at IS NULL',[parentId,boardId]);if(!parent||parentId===id)fail('Categoria pai inválida.',400)}
    const color=body.color===undefined ? undefined : body.color===null ? null : value(body.color,'Cor',32);
    if (color && !listColors.has(color)) fail('Cor inválida.');
    if (body.collapsed!==undefined && typeof body.collapsed!=='boolean') fail('Estado inválido.');
    const client=await this.db.pool.connect();
    let list;
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE',[boardId]);
      if (body.position!==undefined || parentRequested) {
        const current=(await client.query('SELECT parent_list_id FROM lists WHERE id=$1',[id])).rows[0];
        const nextParent=parentRequested?parentId:current.parent_list_id;
        const order=(await client.query('SELECT id FROM lists WHERE board_id=$1 AND parent_list_id IS NOT DISTINCT FROM $2 AND archived_at IS NULL AND id<>$3 ORDER BY position,created_at',[boardId,nextParent,id])).rows.map(row=>row.id as string);
        const requested=body.position===undefined?order.length:positionIndex(body.position,order.length);
        order.splice(requested,0,id);
        for (let i=0;i<order.length;i++) await client.query('UPDATE lists SET position=$2 WHERE id=$1',[order[i],i]);
      }
      list=(await client.query('UPDATE lists SET title=COALESCE($2,title),parent_list_id=CASE WHEN $3::boolean THEN $4::uuid ELSE parent_list_id END,color=CASE WHEN $5::boolean THEN $6::varchar ELSE color END,collapsed=COALESCE($7,collapsed) WHERE id=$1 RETURNING *',[id,title,parentRequested,parentId,color!==undefined,color??null,body.collapsed??null])).rows[0];
      await client.query('COMMIT');
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
    if (title) await this.features.record(userId,boardId,null,'list_renamed',`renomeou a lista para ${title}`);
    return list;
  }
  async archivedLists(boardId: string,userId: string) {
    await this.member(boardId,userId);
    return this.db.query('SELECT l.id,l.title,l.color,l.archived_at,count(c.id)::int AS card_count FROM lists l LEFT JOIN cards c ON c.list_id=l.id WHERE l.board_id=$1 AND l.archived_at IS NOT NULL GROUP BY l.id ORDER BY l.archived_at DESC',[boardId]);
  }
  async archiveList(id: string,userId: string) {
    const boardId=await this.listBoard(id,userId);
    await this.db.query('UPDATE lists SET archived_at=now() WHERE id=$1',[id]);
    await this.features.record(userId,boardId,null,'list_archived','arquivou uma lista');
    return {ok:true};
  }
  async restoreList(id: string,userId: string) {
    const boardId=await this.listBoard(id,userId,true);
    const list=await this.db.one('UPDATE lists SET archived_at=NULL,position=COALESCE((SELECT max(position)+1 FROM lists WHERE board_id=$2 AND archived_at IS NULL),0) WHERE id=$1 AND archived_at IS NOT NULL RETURNING *',[id,boardId]);
    if (!list) fail('A lista não está arquivada.',409);
    await this.features.record(userId,boardId,null,'list_restored','restaurou uma lista');
    return list;
  }
  async deleteList(id: string,userId: string) {
    await this.listBoard(id,userId,true);
    const deleted=await this.db.one('DELETE FROM lists WHERE id=$1 AND archived_at IS NOT NULL RETURNING id',[id]);
    if (!deleted) fail('Arquive a lista antes de excluí-la.',409);
    return {ok:true};
  }
  async moveList(id: string,userId: string,body: Payload) {
    const sourceBoard=await this.listBoard(id,userId);
    const targetBoard=uuid(value(body.board_id,'Quadro',36));
    if (sourceBoard===targetBoard) fail('Escolha outro quadro.');
    await this.member(targetBoard,userId);
    const client=await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM boards WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[sourceBoard,targetBoard]]);
      const source=(await client.query('SELECT title FROM lists WHERE id=$1 AND archived_at IS NULL',[id])).rows[0];
      if (!source) fail('Lista não encontrada.',404);
      const position=Number((await client.query('SELECT COALESCE(max(position)+1,0) AS next FROM lists WHERE board_id=$1 AND archived_at IS NULL',[targetBoard])).rows[0].next);
      const cards=(await client.query('SELECT id FROM cards WHERE list_id=$1',[id])).rows;
      for (const card of cards) {
        const labels=(await client.query('SELECT l.name,l.color FROM card_labels cl JOIN labels l ON l.id=cl.label_id WHERE cl.card_id=$1',[card.id])).rows;
        await client.query('DELETE FROM card_labels WHERE card_id=$1',[card.id]);
        for (const label of labels) {
          let target=(await client.query('SELECT id FROM labels WHERE board_id=$1 AND name=$2 AND color=$3 LIMIT 1',[targetBoard,label.name,label.color])).rows[0];
          if (!target) target=(await client.query('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[targetBoard,label.name,label.color])).rows[0];
          await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[card.id,target.id]);
        }
      }
      await client.query('UPDATE lists SET board_id=$2,position=$3 WHERE id=$1',[id,targetBoard,position]);
      await client.query('UPDATE notifications SET board_id=$2 WHERE card_id IN (SELECT id FROM cards WHERE list_id=$1)',[id,targetBoard]);
      await client.query('COMMIT');
      await this.features.record(userId,sourceBoard,null,'list_moved',`moveu a lista ${source.title} para outro quadro`);
      await this.features.record(userId,targetBoard,null,'list_moved',`recebeu a lista ${source.title}`);
      return {ok:true,board_id:targetBoard};
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }
  async copyList(id: string,userId: string,body: Payload) {
    const sourceBoard=await this.listBoard(id,userId);
    const targetBoard=body.board_id===undefined ? sourceBoard : uuid(value(body.board_id,'Quadro',36));
    await this.member(targetBoard,userId);
    const client=await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE',[targetBoard]);
      const source=(await client.query('SELECT * FROM lists WHERE id=$1 AND archived_at IS NULL',[id])).rows[0];
      if (!source) fail('Lista não encontrada.',404);
      const title=body.title===undefined ? `${source.title.slice(0,152)} (cópia)` : value(body.title,'Título',160);
      const count=Number((await client.query('SELECT count(*)::int AS count FROM lists WHERE board_id=$1 AND archived_at IS NULL',[targetBoard])).rows[0].count);
      const position=body.position===undefined ? count : positionIndex(body.position,count);
      const copy=(await client.query('INSERT INTO lists(board_id,title,position,color,collapsed) VALUES($1,$2,$3,$4,$5) RETURNING *',[targetBoard,title,position,source.color,source.collapsed])).rows[0];
      const cards=(await client.query('SELECT * FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[id])).rows;
      const cardMap=new Map<string,string>();
      for (const card of cards) {
        const newCard=(await client.query('INSERT INTO cards(list_id,title,description,position,start_date,due_date,reminder_minutes,recurrence,completed,kind,target_board_id,link_url,mirror_source_id,mirror_expanded) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id',[copy.id,card.title,card.description,card.position,card.start_date,card.due_date,card.reminder_minutes,card.recurrence,false,card.kind,card.target_board_id,card.link_url,card.mirror_source_id,card.mirror_expanded])).rows[0];
        cardMap.set(card.id,newCard.id);
        await this.copyCardContent(client,card.id,newCard.id);
        await client.query('INSERT INTO card_assignees(card_id,user_id) SELECT $1,user_id FROM card_assignees WHERE card_id=$2',[newCard.id,card.id]);
        const labels=(await client.query('SELECT l.name,l.color FROM card_labels cl JOIN labels l ON l.id=cl.label_id WHERE cl.card_id=$1',[card.id])).rows;
        for (const label of labels) {
          let target=(await client.query('SELECT id FROM labels WHERE board_id=$1 AND name=$2 AND color=$3 LIMIT 1',[targetBoard,label.name,label.color])).rows[0];
          if (!target) target=(await client.query('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[targetBoard,label.name,label.color])).rows[0];
          await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2)',[newCard.id,target.id]);
        }
      }
      for(const card of cards){if(card.mirror_source_id&&cardMap.has(card.mirror_source_id))await client.query('UPDATE cards SET mirror_source_id=$2 WHERE id=$1',[cardMap.get(card.id),cardMap.get(card.mirror_source_id)])}
      if (position<count) {
        const order=(await client.query('SELECT id FROM lists WHERE board_id=$1 AND archived_at IS NULL AND id<>$2 ORDER BY position,created_at',[targetBoard,copy.id])).rows.map(row=>row.id as string);
        order.splice(position,0,copy.id);
        for (let i=0;i<order.length;i++) await client.query('UPDATE lists SET position=$2 WHERE id=$1',[order[i],i]);
      }
      await client.query('COMMIT');
      await this.features.record(userId,targetBoard,null,'list_copied',`copiou a lista ${source.title}`);
      return copy;
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }
  async moveAllCards(id: string,userId: string,body: Payload) {
    const boardId=await this.listBoard(id,userId);
    const targetId=uuid(value(body.list_id,'Lista',36));
    if (targetId===id || await this.listBoard(targetId,userId)!==boardId) fail('Escolha outra lista do mesmo quadro.');
    const client=await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE',[boardId]);
      const start=Number((await client.query('SELECT COALESCE(max(position)+1,0) AS next FROM cards WHERE list_id=$1 AND archived_at IS NULL',[targetId])).rows[0].next);
      const result=await client.query(`WITH ordered AS (SELECT id,row_number() OVER (ORDER BY position,created_at)-1 AS offset FROM cards WHERE list_id=$1 AND archived_at IS NULL)
        UPDATE cards c SET list_id=$2,position=$3+ordered.offset,updated_at=now() FROM ordered WHERE c.id=ordered.id`,[id,targetId,start]);
      await client.query('COMMIT');
      await this.features.record(userId,boardId,null,'cards_moved','moveu todos os cartões de uma lista');
      return {ok:true,count:result.rowCount};
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }
  async archiveAllCards(id: string,userId: string) {
    const boardId=await this.listBoard(id,userId);
    const result=await this.db.pool.query('UPDATE cards SET archived_at=now() WHERE list_id=$1 AND archived_at IS NULL',[id]);
    await this.features.record(userId,boardId,null,'cards_archived','arquivou todos os cartões de uma lista');
    return {ok:true,count:result.rowCount};
  }
  async archivedCards(id: string,userId: string) {
    await this.listBoard(id,userId);
    return this.db.query('SELECT id,title,archived_at FROM cards WHERE list_id=$1 AND archived_at IS NOT NULL ORDER BY archived_at DESC',[id]);
  }
  async restoreCard(id: string,userId: string,expectedRevision?:number) {
    uuid(id);
    const row=await this.db.one('SELECT l.board_id,l.archived_at AS list_archived,c.archived_at FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1',[id]);
    if (!row) return fail('Cartão não encontrado.',404);
    await this.member(row.board_id,userId);
    if (row.list_archived) fail('Restaure a lista primeiro.',409);
    if (!row.archived_at) fail('O cartão não está arquivado.',409);
    const restored=await setCardArchived(this.db,id,false,expectedRevision);
    if(!restored)fail('O cartão mudou durante a reconciliação. Atualize o contexto antes de reativá-lo.',409);
    return {ok:true};
  }
  async archiveCard(id:string,userId:string,expectedRevision?:number){
    const boardId=await this.cardBoard(id,userId);
    const result=await setCardArchived(this.db,id,true,expectedRevision);
    if(!result)fail('O cartão mudou. Atualize o contexto antes de arquivá-lo.',409);
    await this.features.record(userId,boardId,id,'card_archived','arquivou um cartão');
    return {ok:true};
  }
  async templateCard(id:string,userId:string,body:Payload){
    await this.cardBoard(id,userId);
    if(typeof body.template!=='boolean')fail('Estado do modelo inválido.');
    const card=await this.db.one('SELECT kind FROM cards WHERE id=$1',[id]);
    if(!['normal','template'].includes(card?.kind))fail('Este tipo de cartão não pode ser modelo.',409);
    return this.db.one('UPDATE cards SET kind=$2,updated_at=now() WHERE id=$1 RETURNING *',[id,body.template?'template':'normal']);
  }
  async mirrorCard(id:string,userId:string,body:Payload){
    await this.cardBoard(id,userId);
    const source=await this.db.one('SELECT id,title,kind,mirror_source_id FROM cards WHERE id=$1',[id]);
    const sourceId=source?.mirror_source_id||id;
    if(sourceId!==id)await this.cardBoard(sourceId,userId);
    const original=sourceId===id?source:await this.db.one('SELECT id,title,kind FROM cards WHERE id=$1',[sourceId]);
    if(!original||!['normal','template'].includes(original.kind))fail('Este tipo de cartão não pode ser espelhado.',409);
    const listId=uuid(value(body.list_id,'Lista',36));
    await this.listBoard(listId,userId);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      await client.query('SELECT id FROM lists WHERE id=$1 FOR UPDATE',[listId]);
      const order=(await client.query('SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[listId])).rows.map(row=>row.id as string);
      const position=body.position===undefined?order.length:positionIndex(body.position,order.length);
      const row=(await client.query('INSERT INTO cards(list_id,title,position,kind,mirror_source_id) VALUES($1,$2,$3,$4,$5) RETURNING *',[listId,original!.title,order.length,'mirror',sourceId])).rows[0];
      order.splice(position,0,row.id);
      for(let i=0;i<order.length;i++)await client.query('UPDATE cards SET position=$2 WHERE id=$1',[order[i],i]);
      await client.query('COMMIT');return row;
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  private selectedIds(body:Payload,min=1){
    if(!Array.isArray(body.card_ids)||body.card_ids.length<min||body.card_ids.length>20||body.card_ids.some(id=>typeof id!=='string'))fail(`Selecione de ${min} a 20 cartões.`);
    const ids=[...new Set(body.card_ids as string[])].map(uuid);
    if(ids.length<min)fail('Selecione cartões diferentes.');
    return ids;
  }
  private async targetList(body:Payload,userId:string){
    if(body.inbox===true){
      const row=await this.db.one('SELECT l.id,l.board_id FROM lists l JOIN boards b ON b.id=l.board_id WHERE b.owner_id=$1 AND b.is_inbox AND l.archived_at IS NULL LIMIT 1',[userId]);
      if(!row)fail('Inbox indisponível.',404);
      return row!;
    }
    const id=uuid(value(body.list_id,'Lista',36));
    const boardId=await this.listBoard(id,userId);
    return {id,board_id:boardId};
  }
  private async copyLabels(client:PoolClient,sourceId:string,targetId:string,targetBoard:string){
    const labels=(await client.query('SELECT l.name,l.color FROM card_labels cl JOIN labels l ON l.id=cl.label_id WHERE cl.card_id=$1',[sourceId])).rows;
    for(const label of labels){
      let target=(await client.query('SELECT id FROM labels WHERE board_id=$1 AND name=$2 AND color=$3 LIMIT 1',[targetBoard,label.name,label.color])).rows[0];
      if(!target)target=(await client.query('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[targetBoard,label.name,label.color])).rows[0];
      await client.query('INSERT INTO card_labels(card_id,label_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[targetId,target.id]);
    }
  }
  async copyCards(userId:string,body:Payload){
    const ids=this.selectedIds(body),target=await this.targetList(body,userId);
    const include=typeof body.include==='object'&&body.include!==null?body.include as Payload:{};
    const enabled=(key:string)=>include[key]!==false;
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      await client.query('SELECT id FROM lists WHERE id=$1 FOR UPDATE',[target.id]);
      const current=(await client.query('SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[target.id])).rows.map(row=>row.id as string);
      const position=body.position===undefined?current.length:positionIndex(body.position,current.length);
      const copied:string[]=[];
      for(const id of ids){
        const source=(await client.query('SELECT c.*,l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1 AND c.archived_at IS NULL',[id])).rows[0];
        if(!source)fail('Cartão não encontrado ou arquivado.',404);
        await this.listBoard(source.list_id,userId);
        const card=source.kind==='mirror'?(await client.query('SELECT c.*,l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1 AND c.archived_at IS NULL',[source.mirror_source_id])).rows[0]:source;
        if(!card)fail('Origem do espelho indisponível.',409);
        await this.listBoard(card.list_id,userId);
        const kind=card.kind==='template'?'normal':card.kind;
        const next=(await client.query(`INSERT INTO cards(list_id,title,description,position,start_date,due_date,reminder_minutes,recurrence,completed,kind,target_board_id,link_url)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,[target.id,card.title,enabled('description')?card.description:'',current.length+copied.length,enabled('dates')?card.start_date:null,enabled('dates')?card.due_date:null,enabled('dates')?card.reminder_minutes:null,enabled('dates')?card.recurrence:null,false,kind,card.target_board_id,card.link_url])).rows[0];
        copied.push(next.id);
        await this.copyCardContent(client,card.id,next.id,{checklists:enabled('checklists')});
        if(enabled('labels'))await this.copyLabels(client,card.id,next.id,target.board_id);
        if(enabled('members'))await client.query('INSERT INTO card_assignees(card_id,user_id) SELECT $1,ca.user_id FROM card_assignees ca JOIN authorized_board_members bm ON bm.user_id=ca.user_id AND bm.board_id=$3 WHERE ca.card_id=$2',[next.id,card.id,target.board_id]);
        if(include.comments===true)await client.query('INSERT INTO comments(card_id,author_id,author_label,body,created_at) SELECT $1,author_id,author_label,body,created_at FROM comments WHERE card_id=$2',[next.id,card.id]);
      }
      current.splice(position,0,...copied);
      for(let i=0;i<current.length;i++)await client.query('UPDATE cards SET position=$2 WHERE id=$1',[current[i],i]);
      await client.query('COMMIT');
      return {ids:copied,board_id:target.board_id};
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async moveCards(userId:string,body:Payload){
    const ids=this.selectedIds(body),target=await this.targetList(body,userId);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const rows=(await client.query('SELECT c.id,c.list_id,c.kind,l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=ANY($1::uuid[]) AND c.archived_at IS NULL',[ids])).rows;
      if(rows.length!==ids.length)fail('Algum cartão não está disponível.',404);
      for(const listId of new Set(rows.map(row=>row.list_id as string)))await this.listBoard(listId,userId);
      const dest=(await client.query('SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL AND id<>ALL($2::uuid[]) ORDER BY position,created_at',[target.id,ids])).rows.map(row=>row.id as string);
      const position=body.position===undefined?dest.length:positionIndex(body.position,dest.length);
      for(const id of ids){
        const row=rows.find(item=>item.id===id)!;
        if(row.board_id!==target.board_id&&row.kind!=='mirror'){
          await this.copyLabels(client,id,id,target.board_id);
          await client.query('DELETE FROM card_labels cl USING labels l WHERE cl.card_id=$1 AND cl.label_id=l.id AND l.board_id<>$2',[id,target.board_id]);
          await client.query('DELETE FROM card_assignees ca WHERE ca.card_id=$1 AND NOT EXISTS(SELECT 1 FROM authorized_board_members bm WHERE bm.board_id=$2 AND bm.user_id=ca.user_id)',[id,target.board_id]);
          await client.query('UPDATE notifications SET board_id=$2 WHERE card_id=$1',[id,target.board_id]);
        }
        await client.query('UPDATE cards SET list_id=$2,updated_at=now() WHERE id=$1',[id,target.id]);
      }
      dest.splice(position,0,...ids);
      for(let i=0;i<dest.length;i++)await client.query('UPDATE cards SET position=$2 WHERE id=$1',[dest[i],i]);
      for(const source of new Set(rows.map(row=>row.list_id as string))){if(source===target.id)continue;const remaining=(await client.query('SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[source])).rows;for(let i=0;i<remaining.length;i++)await client.query('UPDATE cards SET position=$2 WHERE id=$1',[remaining[i].id,i])}
      await client.query('COMMIT');
      return {ids,board_id:target.board_id};
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async mergeCards(userId:string,body:Payload){
    const ids=this.selectedIds(body,2),target=await this.targetList(body,userId);
    const sources:Payload[]=[];
    for(const id of ids){const boardId=await this.cardBoard(id,userId);if(boardId!==target.board_id)fail('Mescle cartões do mesmo quadro.',409);const source=await this.db.one('SELECT * FROM cards WHERE id=$1',[id]);if(!source||!['normal','template'].includes(source.kind))fail('Este cartão não pode ser mesclado.',409);sources.push(source!)}
    const title=body.title===undefined?sources.map(row=>String(row.title)).join(' + ').slice(0,300):value(body.title,'Título',300);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const merged=(await client.query(`INSERT INTO cards(list_id,title,description,position) VALUES($1,$2,$3,(SELECT COALESCE(max(position)+1,0) FROM cards WHERE list_id=$1 AND archived_at IS NULL)) RETURNING id`,[target.id,title,sources.map(row=>`## ${row.title}\n${row.description||''}`).join('\n\n')])).rows[0];
      for(const source of sources){await this.copyCardContent(client,String(source.id),merged.id);await this.copyLabels(client,String(source.id),merged.id,target.board_id);await client.query('INSERT INTO card_assignees(card_id,user_id) SELECT $1,user_id FROM card_assignees WHERE card_id=$2 ON CONFLICT DO NOTHING',[merged.id,source.id]);await client.query('UPDATE cards SET archived_at=now() WHERE id=$1',[source.id])}
      const merge=(await client.query('INSERT INTO card_merges(user_id,merged_card_id,source_ids) VALUES($1,$2,$3) RETURNING id',[userId,merged.id,ids])).rows[0];
      await client.query('COMMIT');
      return {id:merge.id,card_id:merged.id};
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async undoMerge(id:string,userId:string){
    uuid(id);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const merge=(await client.query('SELECT * FROM card_merges WHERE id=$1 AND user_id=$2 FOR UPDATE',[id,userId])).rows[0];
      if(!merge||merge.undone_at||Date.now()-new Date(merge.created_at).getTime()>5*60*1000)fail('O prazo para desfazer a mesclagem terminou.',409);
      await client.query('UPDATE cards SET archived_at=NULL WHERE id=ANY($1::uuid[])',[merge.source_ids]);
      await client.query('DELETE FROM cards WHERE id=$1',[merge.merged_card_id]);
      await client.query('UPDATE card_merges SET undone_at=now() WHERE id=$1',[id]);
      await client.query('COMMIT');return {ok:true};
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async sortCards(id: string,userId: string,body: Payload) {
    await this.listBoard(id,userId);
    const sorts: Record<string,string>={title:'title COLLATE "C" ASC',due:'due_date ASC NULLS LAST',newest:'created_at DESC',oldest:'created_at ASC'};
    const mode=value(body.by,'Critério',20);
    if (!sorts[mode]) fail('Critério inválido.');
    const client=await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const cards=(await client.query(`SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY ${sorts[mode]},id`,[id])).rows;
      for (let i=0;i<cards.length;i++) await client.query('UPDATE cards SET position=$2 WHERE id=$1',[cards[i].id,i]);
      await client.query('COMMIT');
      return {ok:true};
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }
  async createCard(listId: string,userId: string,body: Payload,initialDescription?:string,options:{enqueueAutorun?:boolean}={}) {
    assertOrbitFields(body,orbitArchitecture.cardCreate);
    const title=value(body.title,'Título',300);
    if(initialDescription!==undefined){if(typeof initialDescription!=='string'||!initialDescription.trim()||initialDescription.length>20_000)fail('Descrição inicial inválida.',400);this.assertCardTextSafe(initialDescription)}
    const boardId=await this.listBoard(listId,userId);const kind=await this.classifyTitle(title,userId);const cardTypeId=kind.kind==='normal'?await this.cardTypes.resolveForCreate(boardId,userId,body.card_type_id):null;
    return (await this.createCards(listId,userId,[title],body.position,cardTypeId||undefined,initialDescription,options.enqueueAutorun!==false))[0];
  }
  private async createCards(listId: string,userId: string,titles: string[],requestedPosition: unknown,cardTypeId?:string,initialDescription?:string,enqueueAutorun=true) {
    for(const title of titles)this.assertCardTextSafe(title);
    const boardId=await this.listBoard(listId,userId);
    const kinds=await Promise.all(titles.map(title=>this.classifyTitle(title,userId)));
    const client=await this.db.pool.connect();
    const created: Array<{id:string;title:string;card_revision:number}> = [];
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM lists WHERE id=$1 FOR UPDATE',[listId]);
      const order=(await client.query('SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at',[listId])).rows.map(row=>row.id as string);
      // The UI may submit a stale end index if another action changes the
      // column between rendering it and creating this card. Keep that intent
      // as an append; malformed and negative positions still fail validation.
      const index=requestedPosition===undefined?order.length:
        typeof requestedPosition==='number'&&Number.isInteger(requestedPosition)&&requestedPosition>=0
          ?Math.min(requestedPosition,order.length)
          :positionIndex(requestedPosition,order.length);
      for (let titleIndex=0;titleIndex<titles.length;titleIndex++) {
        const title=titles[titleIndex],kind=kinds[titleIndex];
        const dueDate=kind.kind==='normal'?dueDateFromTitle(title):null;
        const description=titleIndex===0&&initialDescription!==undefined?initialDescription:title;
        const card: {id:string;title:string;card_revision:number}=(await client.query('INSERT INTO cards(list_id,title,description,position,due_date,kind,target_board_id,link_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[listId,title,description,order.length+created.length,dueDate,kind.kind,kind.targetBoardId,kind.linkUrl])).rows[0];
        if(cardTypeId&&kind.kind==='normal')await client.query('INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,$2) ON CONFLICT(card_id) DO UPDATE SET card_type_id=EXCLUDED.card_type_id',[card.id,cardTypeId]);
        created.push(card);
      }
      order.splice(index,0,...created.map(card=>card.id as string));
      for (let i=0;i<order.length;i++) await client.query('UPDATE cards SET position=$2 WHERE id=$1',[order[i],i]);
      const project=(await client.query<{name:string}>('SELECT p.name FROM boards b JOIN ai_projects p ON p.id=b.ai_default_project_id WHERE b.id=$1',[boardId])).rows[0];
      if(project){
        const existing=(await client.query<{id:string}>('SELECT id FROM labels WHERE board_id=$1 AND name=$2 LIMIT 1',[boardId,project.name])).rows[0];
        const labelId=existing?.id||(await client.query<{id:string}>('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id',[boardId,project.name,'green_dark'])).rows[0].id;
        await client.query('INSERT INTO card_labels(card_id,label_id) SELECT id,$2 FROM unnest($1::uuid[]) AS cards(id) ON CONFLICT DO NOTHING',[created.map(card=>card.id),labelId]);
      }
      await client.query('COMMIT');
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
    await this.features.record(userId,boardId,null,'card_created',titles.length===1?`criou o cartão ${titles[0]}`:`criou ${titles.length} cartões na lista`);
    if(enqueueAutorun&&String(orbitContextRuntime)==='prod')for(const card of created)await this.prompts.autorunCardRevision(card.id,userId,Number(card.card_revision)).catch(error=>console.error('Não foi possível registrar o autorun do cartão criado.',error));
    return created;
  }
  async cardRevisions(id:string,userId:string){
    await this.cardBoard(id,userId);
    if(await this.db.one('SELECT 1 FROM vault_items WHERE card_id=$1',[id]))fail('Histórico indisponível para cartões no cofre.',409);
    return this.db.query('SELECT card_id,revision,snapshot,content_hash,created_at FROM card_revisions WHERE card_id=$1 ORDER BY revision DESC LIMIT 100',[id]);
  }
  async updateCard(id: string,userId: string,body: Payload,options:{enqueueAutorun?:boolean;restoreArchived?:boolean}={}): Promise<Payload | null> {
    assertOrbitFields(body,orbitArchitecture.cardUpdate);
    const boardId = await this.cardBoard(id,userId);
    const original=await this.db.one('SELECT * FROM cards WHERE id=$1',[id]);
    if (!original) return fail('Cartão não encontrado.',404);
    if(original.kind==='mirror'){
      const placementOnly=Object.keys(body).every(key=>['list_id','position','mirror_expanded'].includes(key));
      if(!placementOnly)return this.updateCard(original.mirror_source_id,userId,body);
      const listId=body.list_id===undefined?original.list_id as string:uuid(value(body.list_id,'Lista',36));
      if(listId!==original.list_id)await this.listBoard(listId,userId);
      const position=body.position===undefined?original.position:Number(body.position);
      if(!Number.isFinite(position)||position<0)fail('Posição inválida.');
      const expanded=body.mirror_expanded===undefined?original.mirror_expanded:body.mirror_expanded;
      if(typeof expanded!=='boolean')fail('Estado do espelho inválido.');
      return this.db.one('UPDATE cards SET list_id=$2,position=$3,mirror_expanded=$4,updated_at=now() WHERE id=$1 RETURNING *',[id,listId,position,expanded]);
    }
    const expectedRevision=body.expected_card_revision;
    if(expectedRevision!==undefined&&(!Number.isInteger(expectedRevision)||Number(expectedRevision)<1||Number(expectedRevision)>2147483647))fail('Revisão esperada inválida.');
    const title=body.title===undefined?original.title as string:value(body.title,'Título',300);
    this.assertCardTextSafe(title);
    const special=body.title===undefined||original.kind==='template'?null:await this.classifyTitle(title,userId);
    const kind=special?.kind||original.kind as string;
    if(['separator','board','link'].includes(kind)&&Object.keys(body).some(key=>!['title','list_id','position'].includes(key)))fail('Este tipo de cartão não possui detalhes editáveis.',409);
    if(['separator','board','link'].includes(kind)&&original.kind!==kind){
      const content=await this.db.one(`SELECT (c.description<>'' OR c.due_date IS NOT NULL OR c.start_date IS NOT NULL OR
        EXISTS(SELECT 1 FROM checklists WHERE card_id=c.id) OR
        EXISTS(SELECT 1 FROM card_labels WHERE card_id=c.id) OR EXISTS(SELECT 1 FROM card_assignees WHERE card_id=c.id) OR
        EXISTS(SELECT 1 FROM comments WHERE card_id=c.id)) AS has_content FROM cards c WHERE c.id=$1`,[id]);
      if(content?.has_content)fail('Crie um novo cartão para usar este tipo especial.',409);
    }
    const description=descriptionAfterTitleEdit(original.title as string,original.description as string,title,
      body.description===undefined?undefined:optionalText(body.description,1_000_000));
    this.assertCardTextSafe(description);
    let scheduleStart=original.schedule_start_at as Date|null;
    let scheduleEnd=original.schedule_end_at as Date|null;
    let scheduleAllDay=original.schedule_all_day as boolean;
    let scheduleTimeZone=original.schedule_time_zone as string|null;
    if(body.schedule!==undefined){
      if(body.schedule===null){scheduleStart=null;scheduleEnd=null;scheduleAllDay=false;scheduleTimeZone=null}
      else{
        if(typeof body.schedule!=='object'||Array.isArray(body.schedule))fail('Agendamento inválido.');
        const schedule=body.schedule as Payload;
        scheduleStart=optionalDate(schedule.startAt);
        if(!scheduleStart)fail('Informe o início do agendamento.');
        const requiredStart=scheduleStart as Date;
        scheduleEnd=optionalDate(schedule.endAt);
        if(scheduleEnd&&scheduleEnd<requiredStart)fail('O fim do agendamento deve ser posterior ao início.');
        if(schedule.allDay!==undefined&&typeof schedule.allDay!=='boolean')fail('Tipo de agendamento inválido.');
        scheduleAllDay=schedule.allDay===true;
        scheduleTimeZone=schedule.timeZone===undefined||schedule.timeZone===null||schedule.timeZone===''?null:value(schedule.timeZone,'Fuso horário',100);
        if(scheduleTimeZone){try{Intl.DateTimeFormat('pt-BR',{timeZone:scheduleTimeZone})}catch{fail('Fuso horário inválido.')}}
      }
    }
    let dueDate: Date | null=body.due_date===undefined?original.due_date as Date | null:optionalDate(body.due_date);
    const startDate: Date | null=body.start_date===undefined?original.start_date as Date | null:optionalDate(body.start_date);
    if(body.schedule_start_at!==undefined)scheduleStart=optionalDate(body.schedule_start_at);
    if(body.schedule_end_at!==undefined)scheduleEnd=optionalDate(body.schedule_end_at);
    if(body.schedule_all_day!==undefined){if(typeof body.schedule_all_day!=='boolean')fail('Configuração all-day inválida.');scheduleAllDay=body.schedule_all_day as boolean}
    if(body.schedule_time_zone!==undefined)scheduleTimeZone=body.schedule_time_zone===null||body.schedule_time_zone===''?null:optionalText(body.schedule_time_zone,100);
    const scheduleAssigned=body.schedule_start_at!==undefined||(body.schedule!==undefined&&body.schedule!==null);
    if(scheduleAssigned&&scheduleStart&&(body.due_date===undefined||body.due_date===null||body.due_date===''))dueDate=new Date(scheduleStart);
    if(scheduleStart&&scheduleEnd&&scheduleEnd<scheduleStart)fail('O fim do agendamento deve ser posterior ao início.');
    if(scheduleTimeZone)try{new Intl.DateTimeFormat('pt-BR',{timeZone:scheduleTimeZone}).format()}catch{fail('Fuso horário inválido.');}
    if (body.title!==undefined && body.due_date===undefined && !dueDate && kind==='normal') dueDate=dueDateFromTitle(title);
    const recurrence=body.recurrence===undefined?original.recurrence as string | null:body.recurrence===null||body.recurrence===''?null:value(body.recurrence,'Recorrência',16);
    if (recurrence && !recurrenceOptions.has(recurrence)) fail('Recorrência inválida.');
    let reminder=body.reminder_minutes===undefined?original.reminder_minutes as number | null:body.reminder_minutes;
    if (reminder!==null && !reminderOptions.has(reminder as number)) fail('Lembrete inválido.');
    if (!dueDate) { reminder=null; if (recurrence) fail('Defina um vencimento para repetir o cartão.'); }
    if (startDate && dueDate && startDate>dueDate) fail('A data inicial deve preceder o vencimento.');
    const listId=body.list_id===undefined?original.list_id as string:uuid(value(body.list_id,'Lista',36));
    if (listId!==original.list_id && (await this.listBoard(listId,userId))!==boardId) fail('A lista pertence a outro quadro.');
    const position=body.position===undefined?original.position as number:Number(body.position);
    if (!Number.isFinite(position) || position<0) fail('Posição inválida.');
    const card=await this.db.one(`UPDATE cards SET title=$2,description=$3,start_date=$4,due_date=$5,reminder_minutes=$6,
      recurrence=$7,completed=false,list_id=$8,position=$9,kind=$10,target_board_id=$11,link_url=$12,
      schedule_start_at=$13,schedule_end_at=$14,schedule_all_day=$15,schedule_time_zone=$16,archived_at=CASE WHEN $18::boolean THEN NULL ELSE archived_at END,updated_at=now()
      WHERE id=$1 AND ($17::integer IS NULL OR card_revision=$17) RETURNING *`,[id,title,description,startDate,dueDate,reminder,recurrence,listId,position,kind,special?special.targetBoardId:original.target_board_id,special?special.linkUrl:original.link_url,scheduleStart,scheduleEnd,scheduleAllDay,scheduleTimeZone,expectedRevision??null,options.restoreArchived===true]);
    if(!card)fail('O cartão mudou. Atualize antes de substituir a descrição.',409);
    const moved=listId!==original.list_id;
    if (body.title!==undefined || body.description!==undefined || body.due_date!==undefined || body.start_date!==undefined || body.schedule!==undefined || body.schedule_start_at!==undefined || body.schedule_end_at!==undefined || moved) {
      const action=moved?'moveu um cartão':body.title!==undefined?`renomeou o cartão para ${title}`:body.due_date!==undefined||scheduleAssigned?'alterou a data de um cartão':'atualizou um cartão';
      await this.features.record(userId,boardId,id,'card_updated',action);
      await this.features.notifyAssignees(userId,boardId,id,'card_updated','Cartão atualizado',action);
    }
    const changedRevision=Number(card?.card_revision);
    if(options.enqueueAutorun!==false&&card&&String(orbitContextRuntime)==='prod'&&(body.title!==undefined||body.description!==undefined)&&changedRevision!==Number(original.card_revision)){
      await this.prompts.autorunCardRevision(id,userId,changedRevision).catch(error=>console.error('Não foi possível registrar o autorun do cartão.',error));
    }
    return card;
  }
  async deleteCard(id: string,userId: string) {
    uuid(id);
    const row=await this.db.one('SELECT c.archived_at,l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1',[id]);
    if(!row)fail('Cartão não encontrado.',404);
    await this.member(row!.board_id,userId);
    if(!row!.archived_at)fail('Arquive o cartão antes de excluí-lo definitivamente.',409);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      // Close any work that has not started yet. A worker that claims a run
      // concurrently will change it to running, which the following check catches.
      await client.query("UPDATE card_runs SET status='cancelled',error='Cartão excluído.',finished_at=now() WHERE card_id=$1 AND status='queued'",[id]);
      await client.query("UPDATE card_ai_runs SET status='cancelled',error='Cartão excluído.',finished_at=now() WHERE card_id=$1 AND status IN ('queued','waiting_answer')",[id]);
      const activeRun=await client.query(`SELECT
        EXISTS(SELECT 1 FROM card_runs WHERE card_id=$1 AND status='running')
        OR EXISTS(SELECT 1 FROM card_ai_runs WHERE card_id=$1 AND status='running') AS active`,[id]);
      if(activeRun.rows[0]?.active){await client.query('ROLLBACK');fail('Não é possível excluir um cartão enquanto houver uma execução ativa.',409);}
      await client.query('DELETE FROM cards WHERE id=$1',[id]);
      await client.query('COMMIT');
      return {ok:true};
    }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error}
    finally{client.release()}
  }
  async cardDetails(id: string,userId: string) {
    await this.cardBoard(id,userId,true);
    const comments = await this.db.query(`SELECT c.id,c.body,c.created_at,c.edited_at,u.id AS author_id,COALESCE(c.author_label,u.name) AS author_name,c.author_label IS NOT NULL AS is_ai,
      jobs.status AS ai_status,jobs.error AS ai_error,
      COALESCE((SELECT json_agg(json_build_object('id',a.id,'kind',a.kind,'name',a.name,'url',a.url,'target_id',a.target_id,'mime_type',a.mime_type,'size_bytes',a.size_bytes)) FROM comment_attachments a WHERE a.comment_id=c.id),'[]'::json) AS attachments
      FROM comments c JOIN users u ON u.id=c.author_id LEFT JOIN card_ai_comment_jobs jobs ON jobs.comment_id=c.id WHERE c.card_id=$1 ORDER BY c.created_at DESC,c.author_label IS NULL,c.id DESC`,[id]);
    const checklist = await this.db.query('SELECT id,text,completed,position,due_date FROM checklist_items WHERE card_id=$1 ORDER BY position',[id]);
    const externalResources=await this.db.query(`SELECT id,plugin_id,connection_id,resource_type,external_id,external_parent_id,url,etag,metadata,created_at,updated_at
      FROM external_resources WHERE owner_id=$2 AND orbit_entity_type='card' AND orbit_entity_id=$1 ORDER BY created_at`,[id,userId]);
    const attachments=await this.db.query('SELECT id,name,mime_type,size_bytes,created_at FROM attachments WHERE card_id=$1 AND kind=$2 ORDER BY position,created_at,id',[id,'file']);
    return { comments, checklist, externalResources, attachments };
  }
  async archivedCardReference(id:string,userId:string){
    uuid(id);
    const card=await this.db.one<{id:string;title:string;description:string;card_revision:number;archived_at:Date;list_id:string;list_title:string;board_id:string;board_title:string;labels:Array<{name:string;color:string}>}>(`SELECT c.id,c.title,c.description,c.card_revision,c.archived_at,l.id AS list_id,l.title AS list_title,b.id AS board_id,b.title AS board_title,
      COALESCE((SELECT json_agg(json_build_object('name',label.name,'color',label.color) ORDER BY label.name) FROM card_labels cl JOIN labels label ON label.id=cl.label_id WHERE cl.card_id=c.id),'[]'::json) AS labels
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id WHERE c.id=$1 AND c.archived_at IS NOT NULL`,[id]);
    if(!card)return fail('Cartão arquivado não encontrado.',404);
    await this.member(card.board_id,userId,true);
    return card;
  }
  async comment(id: string,userId: string,body: Payload) {
    const boardId=await this.contentCard(id,userId);
    const text = value(body.body,'Comentário',5000);
    this.assertCardTextSafe(text);
    const execute = body.execute === true;
    if(body.attachments!==undefined&&(!Array.isArray(body.attachments)||body.attachments.length>10))fail('Anexos inválidos.');
    const promptSettings=execute ? await this.prompts.commentSettings(id,userId) : null;
    const preparedAttachments:PreparedCommentAttachment[]=[];
    for(const attachment of (body.attachments||[]) as unknown[])preparedAttachments.push(await this.prepareCommentAttachment(userId,attachment));
    const {comment,fileAttachmentIds}=await insertCommentBundle(this.db.pool,{cardId:id,userId,body:text,attachments:preparedAttachments});
    for(const attachmentId of fileAttachmentIds)void this.backups?.syncAttachment(userId,'comment',attachmentId).catch(error=>console.warn(`Attachment backup: ${(error as Error).message}`));
    if(promptSettings){await this.prompts.enqueueComment(comment.id as string,id,userId,promptSettings);await this.prompts.startCommentQueue(id,userId);}
    await this.features.record(userId,boardId,id,'comment',`comentou: ${text.slice(0,180)}`);
    await this.features.mention(userId,boardId,id,text);
    await this.features.notifyAssignees(userId,boardId,id,'comment','Novo comentário',text);
    return comment;
  }
  async addCardAttachment(id:string,userId:string,body:Payload){
    const boardId=await this.contentCard(id,userId);
    const name=value(body.name,'Nome',255);
    const mime=(typeof body.mime_type==='string'&&body.mime_type.trim()?value(body.mime_type,'Formato',120):'application/octet-stream').toLowerCase();
    const raw=body.data;
    if(typeof raw!=='string'||raw.length>14_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))fail('Arquivo inválido ou maior que 10 MB.');
    const data=Buffer.from(raw as string,'base64');
    if(!data.length||data.length>10_000_000||data.toString('base64')!==raw)fail('Arquivo inválido ou maior que 10 MB.');
    const attachment=await this.db.one<{id:string}>('INSERT INTO attachments(card_id,kind,name,mime_type,size_bytes,data,position) VALUES($1,$2,$3,$4,$5,$6,COALESCE((SELECT max(position)+1 FROM attachments WHERE card_id=$1),0)) RETURNING id',[id,'file',name,mime,data.length,data]);
    if(attachment)void this.backups?.syncAttachment(userId,'card',attachment.id).catch(error=>console.warn(`Attachment backup: ${(error as Error).message}`));
    await this.features.record(userId,boardId,id,'attachment',`anexou o arquivo ${name}`);
    return {id:attachment!.id,name,mime_type:mime,size_bytes:data.length};
  }
  async cardAttachmentContent(id:string,userId:string,response:Response){
    uuid(id);const row=await this.db.one('SELECT * FROM attachments WHERE id=$1',[id]);
    if(!row)fail('Anexo não encontrado.',404);const attachment=row!;await this.contentCard(attachment.card_id,userId);if(attachment.kind!=='file'||!attachment.data)fail('Arquivo indisponível.',404);
    const inlineImage=/^image\/(?:avif|gif|jpe?g|png|webp)$/.test(attachment.mime_type||'');response.setHeader('Content-Type',attachment.mime_type||'application/octet-stream');response.setHeader('Content-Length',attachment.data.length);response.setHeader('X-Content-Type-Options','nosniff');response.setHeader('Content-Disposition',`${inlineImage?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent(attachment.name)}`);response.send(attachment.data);
  }
  private async prepareCommentAttachment(userId:string,input:unknown):Promise<PreparedCommentAttachment>{
    if(!input||typeof input!=='object')fail('Anexo inválido.');const body=input as Payload;
    const kind=value(body.kind,'Tipo',8);if(!['file','card','board'].includes(kind))fail('Tipo de anexo inválido.');
    const attachmentKind=kind as PreparedCommentAttachment['kind'];
    const name=value(body.name,'Nome',255);let url:string|null=null;let targetId:string|null=null;let mimeType:string|null=null;let data:Buffer|null=null;
    if(attachmentKind==='file'){
      mimeType=value(body.mime_type,'Formato',120).toLowerCase();const raw=body.data;
      if(typeof raw!=='string'||raw.length>14_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))fail('Arquivo inválido ou maior que 10 MB.');
      data=Buffer.from(raw as string,'base64');if(!data.length||data.length>10_000_000||data.toString('base64')!==raw)fail('Arquivo inválido ou maior que 10 MB.');
    }else {targetId=uuid(value(body.target_id,'Referência',36));if(attachmentKind==='board'){await this.member(targetId,userId);url=`/board/${targetId}`;}else{const targetBoard=await this.cardBoard(targetId,userId);url=`/board/${targetBoard}?card=${targetId}`;}}
    return {kind:attachmentKind,name,url,targetId,mimeType,data};
  }
  async updateComment(id:string,userId:string,body:Payload){
    uuid(id);const old=await this.db.one('SELECT c.author_id,c.author_label,c.card_id,l.board_id,jobs.status AS ai_status FROM comments c JOIN cards card ON card.id=c.card_id JOIN lists l ON l.id=card.list_id LEFT JOIN card_ai_comment_jobs jobs ON jobs.comment_id=c.id WHERE c.id=$1',[id]);
    if(!old)fail('Comentário não encontrado.',404);await this.member(old!.board_id,userId);if(old!.author_label)fail('Comentários do GPT não podem ser editados.',403);if(old!.ai_status)fail('Comentários que fazem parte do chat não podem ser editados.',409);if(old!.author_id!==userId)fail('Você só pode editar seus comentários.',403);
    const text=value(body.body,'Comentário',5000);this.assertCardTextSafe(text);const updated=await this.db.one('UPDATE comments SET body=$2,edited_at=now() WHERE id=$1 RETURNING *',[id,text]);
    await this.features.record(userId,old!.board_id,old!.card_id,'comment_updated','editou um comentário');return updated;
  }
  async deleteComment(id: string,userId: string) {
    uuid(id);
    const row = await this.db.one('SELECT cm.author_id,cm.author_label,l.board_id,jobs.status AS ai_status,jobs.answer_comment_id FROM comments cm JOIN cards c ON c.id=cm.card_id JOIN lists l ON l.id=c.list_id LEFT JOIN card_ai_comment_jobs jobs ON jobs.comment_id=cm.id WHERE cm.id=$1',[id]);
    if (!row) return fail('Comentário não encontrado.',404);
    await this.member(row.board_id,userId);
    if(row.author_label)fail('Comentários do GPT não podem ser excluídos.',403);
    if (row.author_id !== userId) fail('Você só pode excluir seus comentários.',403);
    if(row.ai_status)fail('Comentários que fazem parte do chat não podem ser excluídos.',409);
    if(row.answer_comment_id)await this.db.query('DELETE FROM comments WHERE id=$1',[row.answer_comment_id]);
    await this.db.query('DELETE FROM comments WHERE id=$1',[id]); return {ok:true};
  }
  async commentAttachmentContent(id:string,userId:string,response:Response){
    uuid(id);const row=await this.db.one(`SELECT a.*,c.card_id FROM comment_attachments a JOIN comments c ON c.id=a.comment_id WHERE a.id=$1`,[id]);
    if(!row)fail('Anexo não encontrado.',404);await this.contentCard(row!.card_id,userId);if(row!.kind!=='file'||!row!.data)fail('Arquivo indisponível.',404);
    response.setHeader('Content-Type',row!.mime_type||'application/octet-stream');response.setHeader('Content-Length',row!.data.length);response.setHeader('X-Content-Type-Options','nosniff');response.setHeader('Content-Disposition',`attachment; filename*=UTF-8''${encodeURIComponent(row!.name)}`);response.send(row!.data);
  }
  async cardEmail(id:string,userId:string){await this.contentCard(id,userId);const domain=process.env.COMMENT_EMAIL_DOMAIN||'orbit.local';return {address:`card+${id}@${domain}`,enabled:Boolean(process.env.COMMENT_EMAIL_DOMAIN),instructions:'Configure your email provider to forward messages to the Orbita inbound endpoint.'};}
  async inboundComment(body:Payload,token:string|undefined){if(!process.env.EMAIL_INGEST_TOKEN||token!==process.env.EMAIL_INGEST_TOKEN)fail('Canal de e-mail não autorizado.',401);const cardId=uuid(value(body.card_id,'Cartão',36));const row=await this.db.one('SELECT l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1',[cardId]);if(!row)fail('Cartão não encontrado.',404);const account=await this.db.one('SELECT id FROM users WHERE email=$1',[SINGLE_EMAIL]);const text=value(body.body,'Comentário',5000);this.assertCardTextSafe(text);const comment=await this.db.one('INSERT INTO comments(card_id,author_id,body) VALUES($1,$2,$3) RETURNING *',[cardId,account!.id,text]);await this.features.record(account!.id,row!.board_id,cardId,'email_comment','comentou por e-mail');return comment;}
  async createChecklist(id: string,userId: string,body: Payload) {
    const boardId=await this.contentCard(id,userId);
    const text = value(body.text,'Item',300);
    this.assertCardTextSafe(text);
    const dueDate=body.due_date?optionalDate(body.due_date):null;
    if (dueDate && Number.isNaN(dueDate.getTime())) fail('Data inválida.');
    let group=await this.db.one('SELECT id FROM checklists WHERE card_id=$1 ORDER BY position LIMIT 1',[id]);
    if(!group)group=await this.db.one("INSERT INTO checklists(card_id,title,position) VALUES($1,'Checklist',0) RETURNING id",[id]);
    const item=await this.db.one('INSERT INTO checklist_items(card_id,checklist_id,text,position,due_date) VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM checklist_items WHERE checklist_id=$2),0),$4) RETURNING *',[id,group!.id,text,dueDate]);
    await this.features.record(userId,boardId,id,'checklist_created',`adicionou o item ${text}`);
    return item;
  }
  async updateChecklist(id: string,userId: string,body: Payload) {
    uuid(id);
    const row = await this.db.one('SELECT ci.card_id FROM checklist_items ci WHERE ci.id=$1',[id]);
    if (!row) return fail('Item não encontrado.',404);
    const boardId=await this.contentCard(row.card_id,userId);
    const dueDate=body.due_date===undefined?undefined:optionalDate(body.due_date);
    if (dueDate instanceof Date && Number.isNaN(dueDate.getTime())) fail('Data inválida.');
    const item=await this.db.one(`UPDATE checklist_items SET text=COALESCE($2,text),completed=COALESCE($3,completed),
      due_date=CASE WHEN $4::boolean THEN $5::timestamptz ELSE due_date END WHERE id=$1 RETURNING *`,
      [id,body.text===undefined?null:this.safeCardText(value(body.text,'Item',300)),typeof body.completed==='boolean'?body.completed:null,
        dueDate!==undefined,dueDate===undefined?null:dueDate]);
    if (body.completed!==undefined) await this.features.record(userId,boardId,row.card_id,'checklist_updated',body.completed?'concluiu um item de checklist':'reabriu um item de checklist');
    return item;
  }
  async deleteChecklist(id: string,userId: string) {
    uuid(id); const row = await this.db.one('SELECT card_id FROM checklist_items WHERE id=$1',[id]);
    if (!row) return fail('Item não encontrado.',404); await this.contentCard(row.card_id,userId);
    await this.db.query('DELETE FROM checklist_items WHERE id=$1',[id]); return {ok:true};
  }

}

@Controller()
class ApiController {
  constructor(@Inject(Service) private service: Service,@Inject(PromptSessionsService) private prompts:PromptSessionsService,@Inject(PluginRegistry) private plugins:PluginRegistry,@Inject(Db) private db:Db,@Inject(AccessService) private access:AccessService,@Inject(BackupService) private backupService:BackupService,@Inject(QueueManagement) private queues:QueueManagement,@Inject(AuthLifecycle) private auth:AuthLifecycle,@Inject(MfaService) private mfa:MfaService,@Inject(SocialLoginService) private socialLogin:SocialLoginService,@Inject(RequestRateLimiter) private requestLimits:RequestRateLimiter,@Inject(CodexIdeService) private codexIde:CodexIdeService,@Inject(LabelsManagerService) private labels:LabelsManagerService,@Inject(CardExecutionService) private executions:CardExecutionService) {}
  private async checkRequestLimit(operation:string,req:Request,response:Response,identity:string,identityLimit:number,originLimit:number,windowMs:number){
    const origin=req.ip||req.socket.remoteAddress||'unknown';
    const result=await this.requestLimits.consume(operation,[{kind:'identity',value:identity,limit:identityLimit},{kind:'origin',value:origin,limit:originLimit}],windowMs);
    if(!result.allowed){response.setHeader('Retry-After',String(result.retryAfterSeconds));response.setHeader('Cache-Control','no-store');}
    return result;
  }
  @Get('codex/queue') async codexQueue(@Req() req:Request){
    const userId=this.service.user(req);
    await enforceCodexQuota(this.db);
    return {...await this.queues.settings(userId),waitingAnswers:await this.prompts.waitingAnswers(userId)};
  }
  @Post('codex-ide/reconcile-run') async reconcileRun(@Req() req:Request,@Body() body:Payload){
    assertRealReconciliationActor(req.headers);
    const actor=this.service.user(req);
    return authorizeReconciliationRun(actor,this.codexIde,()=>reconcileCompletedRun(actor,body.runId,this.executions,this.db,(request)=>this.reconcileCodexCardsForActor(actor,request)));
  }
  @Get('codex-ide/reconcile-run/:runId') async reconciliationRun(@Req() req:Request,@Param('runId') runId:string){
    assertRealReconciliationActor(req.headers);
    const actor=this.service.user(req);
    await this.codexIde.authorize(actor,false);
    return readReconciliationRun(actor,runId,this.db,this.access,this.executions);
  }
  @Post('codex-ide/reconcile-cards') async reconcileCodexCards(@Req() req:Request,@Body() body:Payload){
    assertRealReconciliationActor(req.headers);
    const actor=this.service.user(req);
    return this.reconcileCodexCardsForActor(actor,body);
  }
  private async reconcileCodexCardsForActor(actor:string,body:Payload){
    await this.codexIde.authorize(actor,true);
    if(!this.plugins.isEnabled('labels'))throw new HttpException('Ative o plugin base de etiquetas para identificar cards reconciliados.',409);
    if(typeof body.requestKey!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.requestKey))throw new HttpException('Identificador da reconciliação inválido.',400);
    if(typeof body.prompt!=='string'||!body.prompt.trim()||body.prompt.length>20_000||body.execute!==undefined&&typeof body.execute!=='boolean')throw new HttpException('Informe uma solicitação válida de até 20 mil caracteres.',400);
    const {requestKey,execute,...reconciliationBody}=body;
    const promptText=redact(body.prompt).trim(),executeRequested=execute===true;
    const promptHash=createHash('sha256').update(body.excludeCardIds===undefined?body.prompt:JSON.stringify({prompt:body.prompt,excludeCardIds:body.excludeCardIds})).digest('hex');
    const target=(await this.codexIde.reconciliationTargets(actor)).find(item=>item.id===body.environmentId);
    if(!target)throw new HttpException('Você não tem acesso de escrita ao quadro deste ambiente.',403);
    const existing=await this.db.one<{environment_id:string;board_id:string;prompt_hash:string;execute_requested:boolean;status:string;result:Record<string,unknown>}>(
      'SELECT environment_id,board_id,prompt_hash,execute_requested,status,result FROM codex_reconciliation_runs WHERE actor_id=$1 AND request_key=$2',[actor,requestKey]);
    const replay=()=>{
      if(!existing||existing.prompt_hash!==promptHash||existing.execute_requested!==executeRequested||existing.environment_id!==target.id||existing.board_id!==target.board_id)throw new HttpException('A chave desta reconciliação já foi usada com outra solicitação.',409);
      if(existing.status==='completed'||existing.status==='partial'&&existing.result.reviewRequired===true)return {...existing.result,replayed:true};
      throw new HttpException(existing.status==='partial'?'Esta reconciliação teve alterações parciais e exige revisão manual antes de continuar.':'Esta reconciliação já foi iniciada e não será repetida automaticamente; consulte seu histórico e revise o quadro.',409);
    };
    if(existing)return replay();
    const reservation=await this.db.one<{id:string}>(`INSERT INTO codex_reconciliation_runs(actor_id,environment_id,board_id,request_key,prompt_hash,prompt_text,execute_requested,status,result)
      VALUES($1,$2,$3,$4,$5,$6,$7,'applying',$8::jsonb) ON CONFLICT(actor_id,request_key) DO NOTHING RETURNING id`,
      [actor,target.id,target.board_id,requestKey,promptHash,promptText,executeRequested,JSON.stringify({environment:{id:target.id,name:target.name},boardId:target.board_id,boardTitle:target.board_title,summary:'Reconciliação em andamento.',cards:[]})]);
    if(!reservation){
      const raced=await this.db.one<{environment_id:string;board_id:string;prompt_hash:string;execute_requested:boolean;status:string;result:Record<string,unknown>}>('SELECT environment_id,board_id,prompt_hash,execute_requested,status,result FROM codex_reconciliation_runs WHERE actor_id=$1 AND request_key=$2',[actor,requestKey]);
      if(!raced||raced.prompt_hash!==promptHash||raced.execute_requested!==executeRequested||raced.environment_id!==target.id||raced.board_id!==target.board_id)throw new HttpException('A chave desta reconciliação já foi usada com outra solicitação.',409);
      if(raced.status==='completed'||raced.status==='partial'&&raced.result.reviewRequired===true)return {...raced.result,replayed:true};
      throw new HttpException('Esta reconciliação já foi iniciada e não será repetida automaticamente; consulte seu histórico e revise o quadro.',409);
    }
    let prepared;
    try{prepared=await this.codexIde.reconcileCards(actor,reconciliationBody)}
    catch(error){await this.db.query("UPDATE codex_reconciliation_runs SET status='failed',updated_at=now() WHERE id=$1 AND actor_id=$2",[reservation.id,actor]);throw error}
    const candidates=new Map(prepared.candidates.map(card=>[card.id,card]));
    const plan=prepared.plan;
    if(!plan||typeof plan.summary!=='string'||plan.summary.length>2000||!Array.isArray(plan.changes)||plan.changes.length>30){await this.db.query("UPDATE codex_reconciliation_runs SET status='failed',updated_at=now() WHERE id=$1 AND actor_id=$2",[reservation.id,actor]);throw new HttpException('O Forge retornou uma reconciliação inválida.',502)}
    if(body.excludeCardIds!==undefined&&(prepared.truncated||!prepared.context.reviewed||prepared.context.indexedCount===0)){
      const reason='A cobertura ou revisão da reconciliação permanece inconclusiva. Nenhuma alteração foi aplicada.';
      const cards=prepared.candidates.map(card=>({id:card.id,title:card.title,state:'kept',reason,href:`/board/${prepared.boardId}?${card.archived?'archivedCard':'card'}=${card.id}`,version:{from:card.revision,to:card.revision}}));
      const result={environment:prepared.environment,boardId:prepared.boardId,boardTitle:prepared.boardTitle,summary:plan.summary,truncated:prepared.truncated,context:prepared.context,cards,reason,state:'review_required',reviewRequired:true,reconciliationStatus:'partial',reconciliationId:reservation.id};
      await this.db.query("UPDATE codex_reconciliation_runs SET status='partial',result=$3::jsonb,updated_at=now() WHERE id=$1 AND actor_id=$2",[reservation.id,actor,JSON.stringify(result)]);
      return result;
    }
    // Validate the complete plan before the first operation. Per-operation revision
    // checks remain necessary because this snapshot does not lock subsequent writes.
    try{
      const ids=validateReconciliationChanges(plan.changes,candidates);
      if(!await this.access.boardPermission(prepared.boardId,actor,'boards.write'))throw new HttpException('Você não pode alterar as demandas deste quadro.',403);
      const current=await this.db.query<{id:string;revision:number;description:string;archived:boolean}>(`SELECT c.id,c.card_revision AS revision,coalesce(c.description,'') AS description,(c.archived_at IS NOT NULL) AS archived FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN card_plugin_layouts cpl ON cpl.card_id=c.id AND cpl.card_type_id='software-development' WHERE c.id=ANY($1::uuid[]) AND b.id=$2 AND b.project_environment_id=$3 AND b.closed_at IS NULL AND l.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[[...ids],prepared.boardId,prepared.environment.id]);
      if(current.length!==ids.size||current.some(row=>{const card=candidates.get(row.id);return !card||Number(row.revision)!==card.revision||row.archived!==card.archived||(!card.descriptionTruncated&&row.description!==card.description)}))throw new HttpException('O quadro ou uma revisão mudou durante a reconciliação. Nenhuma alteração foi aplicada.',409);
    }catch(error){await this.db.query("UPDATE codex_reconciliation_runs SET status='failed',updated_at=now() WHERE id=$1 AND actor_id=$2",[reservation.id,actor]);throw error}
    const results:Array<{id:string;title:string;state:'changed'|'created'|'reconciled'|'archived'|'kept'|'failed';reason:string;href:string;version?:{from:number|null;to:number|null};excerpt?:{before:string|null;after:string|null}}> = [];
    const changed=new Set<string>();
    const persistProgress=async(status:'applying'|'completed'|'partial'|'failed')=>{
      const result={environment:prepared.environment,boardId:prepared.boardId,boardTitle:prepared.boardTitle,summary:plan.summary,truncated:prepared.truncated,context:prepared.context,cards:results,reconciliationStatus:status,reconciliationId:reservation.id};
      await this.db.query('UPDATE codex_reconciliation_runs SET status=$3,result=$4::jsonb,updated_at=now() WHERE id=$1 AND actor_id=$2',[reservation.id,actor,status,JSON.stringify(result)]);
    };
    for(const raw of plan.changes){
      if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new HttpException('O Forge retornou uma mudança inválida.',502);
      const change=raw as Payload;
      if(change.type==='create'){
        if(Object.keys(change).some(key=>!['type','title','description','reason'].includes(key))||typeof change.title!=='string'||!change.title.trim()||change.title.length>300||typeof change.description!=='string'||!change.description.trim()||change.description.length>20_000||typeof change.reason!=='string'||change.reason.length>1000)throw new HttpException('O Forge retornou um novo card inválido.',502);
        try{
          const card=await this.service.createCard(prepared.targetListId,actor,{title:change.title.trim(),card_type_id:'software-development'},change.description,{enqueueAutorun:false});
          await this.labels.setCodexReconciliationState(prepared.boardId,String(card.id),actor,'created');
          changed.add(String(card.id));
          results.push({id:String(card.id),title:String(card.title),state:'created',reason:change.reason,href:`/board/${prepared.boardId}?card=${card.id}`,version:{from:null,to:Number(card.card_revision)||1},excerpt:{before:null,after:shortExcerpt(String(change.description))}});
        }catch(error){results.push({id:`new-${results.length}`,title:change.title.trim(),state:'failed',reason:(error as Error).message,href:`/board/${prepared.boardId}`})}
        await persistProgress('applying');
        if(results.some(result=>result.state==='failed'))break;
        continue;
      }
      const id=change.cardId;
      if(typeof id!=='string'||!candidates.has(id)||changed.has(id))throw new HttpException('O Forge referenciou um card fora do contexto ou repetido.',502);
      const card=candidates.get(id)!;
      if(typeof change.reason!=='string'||change.reason.length>1000)throw new HttpException('O Forge retornou uma justificativa inválida.',502);
      try{
        if(change.type==='update'){
          if(Object.keys(change).some(key=>!['type','cardId','title','description','reason'].includes(key))||change.title===undefined&&change.description===undefined||change.title!==undefined&&(typeof change.title!=='string'||!change.title.trim()||change.title.length>300)||change.description!==undefined&&(typeof change.description!=='string'||change.description.length>20_000))throw new HttpException('Atualização de card inválida.',502);
          const update:Payload={expected_card_revision:card.revision};
          if(change.title!==undefined)update.title=change.title;
          if(change.description!==undefined)update.description=change.description;
          const updated=await this.service.updateCard(id,actor,update,{enqueueAutorun:false,restoreArchived:card.archived===true});
          await this.labels.setCodexReconciliationState(prepared.boardId,id,actor,card.archived?'reconciled':'changed');
          changed.add(id);
          const nextTitle=String(updated?.title||change.title||card.title),nextDescription=String(updated?.description??change.description??card.description??'');
          const titleChanged=nextTitle!==card.title,descriptionChanged=nextDescription!==String(card.description||'');
          const descriptionExcerpt=descriptionChanged?reconciliationExcerpt(String(card.description||''),nextDescription):null;
          const excerpt=titleChanged?{before:`Título: ${card.title}${descriptionExcerpt?`\nDescrição: ${descriptionExcerpt.before}`:''}`,after:`Título: ${nextTitle}${descriptionExcerpt?`\nDescrição: ${descriptionExcerpt.after}`:''}`}:descriptionExcerpt||{before:null,after:null};
          results.push({id,title:nextTitle,state:card.archived?'reconciled':'changed',reason:change.reason,href:`/board/${prepared.boardId}?card=${id}`,version:{from:card.revision,to:Number(updated?.card_revision)||card.revision},excerpt});
        }else if(change.type==='restore'){
          if(Object.keys(change).some(key=>!['type','cardId','reason'].includes(key))||card.archived!==true)throw new HttpException('Reativação de card inválida.',502);
          await this.service.restoreCard(id,actor,card.revision);
          await this.labels.setCodexReconciliationState(prepared.boardId,id,actor,'reconciled');
          changed.add(id);
          results.push({id,title:card.title,state:'reconciled',reason:change.reason,href:`/board/${prepared.boardId}?card=${id}`,version:{from:card.revision,to:card.revision},excerpt:{before:null,after:null}});
        }else if(change.type==='archive'){
          if(Object.keys(change).some(key=>!['type','cardId','reason'].includes(key)))throw new HttpException('Arquivamento de card inválido.',502);
          await this.service.archiveCard(id,actor,card.revision);
          await this.labels.setCodexReconciliationState(prepared.boardId,id,actor,'archived');
          changed.add(id);
          results.push({id,title:card.title,state:'archived',reason:change.reason,href:`/board/${prepared.boardId}?archivedCard=${id}`,version:{from:card.revision,to:card.revision},excerpt:{before:null,after:null}});
        }else throw new HttpException('Tipo de mudança de card inválido.',502);
      }catch(error){
        results.push({id,title:card.title,state:'failed',reason:(error as Error).message,href:`/board/${prepared.boardId}?card=${id}`});
        changed.add(id);
      }
      await persistProgress('applying');
      if(results.some(result=>result.state==='failed'))break;
    }
    for(const card of results.some(result=>result.state==='failed')?[]:prepared.candidates){
      if(changed.has(card.id))continue;
      try{const state=card.archived?'archived':'kept';await this.labels.setCodexReconciliationState(prepared.boardId,card.id,actor,state);results.push({id:card.id,title:card.title,state,reason:card.archived?'Permaneceu arquivado; não foi necessário reativar esta demanda.':'Mantido no contexto atual.',href:card.archived?`/board/${prepared.boardId}?archivedCard=${card.id}`:`/board/${prepared.boardId}?card=${card.id}`,version:{from:card.revision,to:card.revision},excerpt:{before:null,after:null}})}
      catch(error){results.push({id:card.id,title:card.title,state:'failed',reason:(error as Error).message,href:`/board/${prepared.boardId}?card=${card.id}`})}
      await persistProgress('applying');
    }
    const status=results.some(card=>card.state==='failed')?'partial':'completed';
    await persistProgress(status);
    return {environment:prepared.environment,boardId:prepared.boardId,boardTitle:prepared.boardTitle,summary:plan.summary,truncated:prepared.truncated,context:prepared.context,cards:results,reconciliationStatus:status,reconciliationId:reservation.id};
  }
  @Get('codex-ide/reconciliations') async codexReconciliations(@Req() req:Request,@Query('environmentId') environmentId:string|undefined){
    if(req.headers['x-orbit-profile-simulation']!==undefined||req.headers['x-orbit-act-as']!==undefined)throw new HttpException('O histórico exige a identidade real do ator.',403);
    const actor=this.service.user(req);await this.codexIde.authorize(actor,false);await this.access.require(actor,'projects.read');
    if(typeof environmentId!=='string'||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(environmentId))throw new HttpException('Ambiente inválido.',400);
    const rows=await this.db.query<{id:string;request_key:string;board_id:string;status:string;result:Record<string,unknown>;prompt_text:string|null;execute_requested:boolean;updated_at:string}>(`SELECT r.id,r.request_key,r.board_id,r.status,r.result,r.prompt_text,r.execute_requested,r.updated_at
      FROM (SELECT * FROM codex_reconciliation_runs WHERE actor_id=$1 AND environment_id=$2 ORDER BY updated_at DESC LIMIT 20) r JOIN boards b ON b.id=r.board_id
      WHERE NOT b.is_inbox AND NOT b.is_collection ORDER BY r.updated_at ASC`,[actor,environmentId]);
    const authorized=[];
    for(const row of rows){
      if(!await this.access.boardPermission(row.board_id,actor,'boards.read'))continue;
      const cards=Array.isArray(row.result?.cards)?row.result.cards:[];
      const cardIds=cards.flatMap((card:unknown)=>card&&typeof card==='object'&&typeof (card as {id?:unknown}).id==='string'?[(card as {id:string}).id]:[]);
      const runs=row.execute_requested&&cardIds.length?await this.db.query<{runId:string;cardId:string;status:string;stage:string}>(`SELECT id AS "runId",card_id AS "cardId",status,stage FROM card_runs
        WHERE user_id=$1 AND card_id::text=ANY($2::text[]) AND request_key=('codex-console:' || $3::text || ':' || card_id::text) ORDER BY created_at,id`,[actor,cardIds,row.id]):[];
      authorized.push({...row.result,id:row.id,requestKey:row.request_key,prompt:row.prompt_text,status:row.status,executeRequested:row.execute_requested,updatedAt:row.updated_at,runs});
    }
    return {reconciliations:authorized};
  }
  @Patch('codex/queue') setCodexQueue(@Req() req:Request,@Body() body:Payload){return this.queues.update(this.service.user(req),body)}
  @Get('codex/queues') allQueues(@Req() req:Request){return this.queues.list(this.service.user(req)).then(result=>({...result,aiAvailable:this.plugins.isEnabled('ai')}))}
  @Get('architecture') architecture(@Req() req:Request) { this.service.user(req);return orbitArchitecture; }
  @Get('health') health() { return { status: 'ok' }; }
  private hiddenPluginIds(){return new Set((process.env.ORBIT_HIDDEN_PLUGINS||'').split(',').map(id=>id.trim()).filter(Boolean))}
  @Get('plugins') pluginsCatalog(){const hidden=this.hiddenPluginIds();return {plugins:this.plugins.catalog().filter(plugin=>!hidden.has(plugin.id))}}
  @Get('plugin-store/catalog') async pluginStoreCatalog(@Req() req:Request){const actorId=this.service.user(req);return callForgeCodex({actorId,operation:'plugin_catalog'})}
  @Post('plugin-store/demands') async createPluginStoreDemands(@Req() req:Request,@Body() body:Payload){
    const actorId=this.service.user(req);
    if(!body||Object.keys(body).some(key=>key!=='changes')||!Array.isArray(body.changes)||body.changes.length<1||body.changes.length>30)fail('Selecione até 30 demandas e seus projetos de destino.',400);
    const changes=body.changes as Payload[];
    if(changes.some(change=>!change||Object.keys(change).some(key=>!['pluginId','action','boardId'].includes(key))||typeof change.pluginId!=='string'||typeof change.boardId!=='string'||!['install','remove'].includes(String(change.action)))||new Set(changes.map(change=>`${change.boardId}:${change.pluginId}`)).size!==changes.length)fail('Lista de plugins inválida.',400);
    const catalog=await callForgeCodex({actorId,operation:'plugin_catalog'}) as {plugins?:Array<{id:string;name:string;version:string;description?:string;dependencies?:string[];parentPlugin?:string|null}>};
    if(!Array.isArray(catalog?.plugins))return fail('O Forge retornou um catálogo inválido.',502);
    const byId=new Map(catalog.plugins.map(plugin=>[plugin.id,plugin]));
    for(const change of changes)if(!byId.has(change.pluginId as string))fail(`Plugin indisponível no catálogo conciliado do Forge: ${String(change.pluginId)}.`,409);
    const targets=new Map<string,{board:{id:string;title:string;project_environment_id:string;project_environment_name:string|null};listId:string}>();
    for(const change of changes){
      const boardId=change.boardId as string;
      if(targets.has(boardId))continue;
      const board=await this.db.one<{id:string;title:string;project_environment_id:string;project_environment_name:string|null;closed_at:Date|null;is_inbox:boolean;is_collection:boolean}>("SELECT id,title,project_environment_id,project_environment_name,closed_at,is_inbox,is_collection FROM boards WHERE id=$1",[boardId]);
      if(!board||board.closed_at||board.is_inbox||board.is_collection||!board.project_environment_id)return fail('Um dos projetos selecionados não tem um quadro de desenvolvimento ativo.',409);
      if(!await this.access.boardPermission(board.id,actorId,'boards.write'))return fail('Você não pode criar demandas em um dos projetos selecionados.',403);
      const list=await this.db.one<{id:string}>("SELECT id FROM lists WHERE board_id=$1 AND archived_at IS NULL ORDER BY CASE WHEN lower(title) IN ('backlog','a fazer','to do') THEN 0 ELSE 1 END,position,id LIMIT 1",[board.id]);
      if(!list)return fail(`O quadro ${board.title} não tem uma lista ativa para receber demandas.`,409);
      targets.set(boardId,{board,listId:list.id});
    }
    const created:Array<{id:string;title:string;pluginId:string;action:string}> = [];
    for(const change of changes){
      const plugin=byId.get(change.pluginId as string)!;
      const target=targets.get(change.boardId as string)!;
      const {board,listId}=target;
      const action=change.action as 'install'|'remove';
      const verb=action==='install'?'Instalar':'Remover';
      const title=`${verb} plugin ${plugin.name} · ${plugin.id}`;
      const dependencies=(plugin.dependencies||[]).join(', ')||'nenhuma declarada';
      const description=[
        '## Demanda da Loja de Plugins Orbita',
        `- Ação solicitada: ${action==='install'?'instalação física':'remoção física'}`,
        `- Projeto/ambiente: ${board.project_environment_name||board.project_environment_id} (${board.project_environment_id})`,
        `- Plugin: ${plugin.id} · versão conciliada ${plugin.version}`,
        `- Dependências declaradas: ${dependencies}`,
        '',
        'Executar exclusivamente pelo Forge, no projeto associado a este quadro. Resolver o diretório do produto pelo catálogo de ambientes do Forge; não aceitar caminho de filesystem enviado pela interface. Na instalação, copiar os arquivos físicos versionados do Forge para o diretório de plugins do produto, incluindo dependências base necessárias, sem symlink, submodule ou referência remota. Na remoção, retirar pacote, configuração e recursos do plugin juntos; bloquear se outro plugin instalado depender dele. Atualizar o manifesto físico do produto, a configuração de plugins daquele runtime e os metadados usados pela exportação do projeto. Preservar isolamento de banco e dados; não alterar outros produtos nem publicar/deployar automaticamente.',
        '',
        'Conciliar primeiro o conjunto completo de plugins no Forge e executar a validação Core antes de considerar a demanda concluída. Se ainda não existir manifesto do pacote, rastrear no Forge as fontes, imports, recursos e migrações necessários e criar o manifesto versionado antes da cópia; se a completude ou compatibilidade não puder ser provada, bloquear a execução e registrar a lacuna no cartão.'
      ].join('\n');
      const card=await this.service.createCard(listId,actorId,{title,card_type_id:'software-development'},description);
      created.push({id:card.id,title:card.title,pluginId:plugin.id,action});
    }
    return {ok:true,demands:created};
  }
  @Patch('plugins/:id') async setPluginEnabled(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){this.service.user(req);if(!this.plugins.isInstalled(id))return fail('O plugin não está instalado nesta instância.',404);if(typeof body.enabled!=='boolean')fail('Estado do plugin inválido.');const enabled=body.enabled as boolean;assertAiCodeDevelopmentPluginCanBeEnabled(orbitContextRuntime,id,enabled);try{this.plugins.getById(id)}catch(error){return fail((error as Error).message,404)}if((REQUIRED_BOARD_VIEW_PLUGIN_IDS as readonly string[]).includes(id)&&!enabled){const client=await this.db.pool.connect();try{await client.query('BEGIN');await client.query("SELECT pg_advisory_xact_lock(hashtextextended('orbit.required-board-view',0))");const rows=await client.query<{plugin_id:string;enabled:boolean}>('SELECT plugin_id,enabled FROM plugin_settings WHERE plugin_id=ANY($1::text[])',[REQUIRED_BOARD_VIEW_PLUGIN_IDS]);const states=new Map(rows.rows.map(row=>[row.plugin_id,row.enabled]));if(!hasBoardViewAfterChange(states,id,enabled))fail('Mantenha ativo pelo menos um modo de quadro: Quadro visual ou Gestão estruturada.',409);await client.query('INSERT INTO plugin_settings(plugin_id,enabled) VALUES($1,$2) ON CONFLICT(plugin_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()',[id,enabled]);await client.query('COMMIT')}catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}}else await this.db.query('INSERT INTO plugin_settings(plugin_id,enabled) VALUES($1,$2) ON CONFLICT(plugin_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()',[id,enabled]);this.plugins.setEnabled(id,enabled);this.service.pluginsChanged(id);return {id,enabled}}
  @Get('backups') async backups(@Req() req:Request){try{return await this.backupService.list(this.service.user(req))}catch(error){return fail((error as Error).message,409)}}
  @Get('backups/options') async backupOptions(@Req() req:Request){return this.backupService.options(this.service.user(req))}
  @Patch('backups/automatic') async configureAutomaticBackups(@Req() req:Request,@Body() body:Payload){const owner=this.service.user(req);if(typeof body.connectionId!=='string'||typeof body.enabled!=='boolean')fail('Configuração automática inválida.',400);return this.backupService.configureAutomatic(owner,body.connectionId as string,body.enabled as boolean)}
  @Post('backups') async createBackup(@Req() req:Request,@Body() body:Payload){try{return await this.backupService.create(this.service.user(req),body||{})}catch(error){return fail((error as Error).message,409)}}
  @Get('backups/config') async configBackups(@Req() req:Request){return this.backupService.listConfig(this.service.user(req))}
  @Get('backups/attachments') async attachmentBackups(@Req() req:Request){return this.backupService.listAttachments(this.service.user(req))}
  @Post('backups/attachments/sync') async syncAttachmentBackups(@Req() req:Request){try{return await this.backupService.syncAttachments(this.service.user(req),100)}catch(error){return fail((error as Error).message,409)}}
  @Post('backups/attachments/cloud/:copyId/download') async downloadAttachmentBackup(@Req() req:Request,@Param('copyId') copyId:string){try{return await this.backupService.downloadAttachment(this.service.user(req),copyId)}catch(error){return fail((error as Error).message,409)}}
  @Post('backups/attachments/:archive/upload') async uploadAttachmentBackup(@Req() req:Request,@Param('archive') archive:string,@Body() body:Payload){try{return await this.backupService.uploadExistingAttachment(this.service.user(req),archive,body?.connectionId)}catch(error){return fail((error as Error).message,409)}}
  @Post('backups/config') async createConfigBackup(@Req() req:Request){this.service.user(req);try{return await this.backupService.syncConfigs()}catch(error){return fail((error as Error).message,409)}}
  @Post('backups/config/cloud/:copyId/download') async downloadConfigBackup(@Req() req:Request,@Param('copyId') copyId:string){try{return await this.backupService.downloadConfig(this.service.user(req),copyId)}catch(error){return fail((error as Error).message,409)}}
  @Post('backups/config/:archive/upload') async uploadConfigBackup(@Req() req:Request,@Param('archive') archive:string,@Body() body:Payload){try{return await this.backupService.uploadExistingConfig(this.service.user(req),archive,body?.connectionId)}catch(error){return fail((error as Error).message,409)}}
  @Post('backups/cloud/:copyId/download') async downloadBackup(@Req() req:Request,@Param('copyId') copyId:string){try{return await this.backupService.download(this.service.user(req),copyId)}catch(error){return fail((error as Error).message,409)}}
  @Post('backups/:archive/upload') async uploadBackup(@Req() req:Request,@Param('archive') archive:string,@Body() body:Payload){try{return await this.backupService.uploadExisting(this.service.user(req),archive,body?.connectionId)}catch(error){return fail((error as Error).message,409)}}
  @Post('backups/:archive/restore') async restoreBackup(@Req() req:Request,@Param('archive') archive:string){this.service.user(req);if(!/^orbit-\d{4}-\d{2}-\d{2}T[^/]+\.backup\.enc$/.test(archive))fail('Arquivo de backup inválido.');const target=process.env.ORBIT_RESTORE_DATABASE_URL||fail('Configure ORBIT_RESTORE_DATABASE_URL para restaurar em um banco novo e vazio.',409);const root=resolve(process.env.ORBIT_BACKUP_DIR||join(__dirname,'../../../backups'));const path=resolve(root,archive);if(!path.startsWith(`${root}/`))fail('Arquivo de backup inválido.');try{return await restoreDatabaseBackup(path,target)}catch(error){return fail((error as Error).message,409)}}
  @Post('auth/register') register() { return this.service.register(); }
  @Get('auth/social/providers') socialProviders(@Res({passthrough:true}) response:Response){response.setHeader('Cache-Control','no-store');return this.socialLogin.listProviders()}
  @Post('auth/social/:provider/start') async startSocialLogin(@Req() req:Request,@Res({passthrough:true}) response:Response,@Param('provider') provider:string){
    response.setHeader('Cache-Control','no-store');response.setHeader('Referrer-Policy','no-referrer');
    const origin=req.ip||req.socket.remoteAddress||'unknown',limit=await this.checkRequestLimit('auth.social.start',req,response,origin,20,60,15*60*1000);
    if(!limit.allowed)throw new HttpException('Limite de tentativas de autenticação atingido. Tente novamente mais tarde.',429);
    return this.socialLogin.start(provider);
  }
  @Get('auth/social/:provider/callback')
  @Post('auth/social/:provider/callback')
  async finishSocialLogin(@Req() req:Request,@Res() response:Response,@Param('provider') provider:string){
    response.setHeader('Cache-Control','no-store');response.setHeader('Referrer-Policy','no-referrer');
    const webOrigin=process.env.WEB_ORIGIN||'http://localhost:3000';let target:URL;
    try{target=new URL('/auth/social/callback',webOrigin);if(!['http:','https:'].includes(target.protocol)||target.username||target.password)throw new Error('invalid origin')}
    catch{return response.status(503).send('WEB_ORIGIN precisa ser uma URL HTTP(S) válida para concluir o login social.')}
    try{
      const input=req.method==='POST'?req.body:req.query;
      if(input?.error)throw new HttpException('O provedor não concluiu a autenticação.',401);
      const account=await this.socialLogin.finish(provider,input?.state,input?.code);
      const result=await this.service.socialSession(account,req.get('user-agent'));
      if(!('token' in result)){target.hash=new URLSearchParams({mfa_required:'true',challenge_id:result.challenge_id,email:account.email,email_hint:result.email_hint}).toString()}
      else {target.hash=new URLSearchParams({token:result.token,user:JSON.stringify(result.user)}).toString()}
      return response.redirect(303,target.toString());
    }catch{return response.redirect(303,`${target.toString()}#error=oauth`)}
  }
  @Get('account/mfa') accountMfa(@Req() req:Request){return this.mfa.status(this.service.user(req))}
  @Post('account/mfa/challenge') async requestMfaChange(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body:Payload){
    const actor=this.service.user(req),limit=await this.checkRequestLimit('account.mfa.challenge',req,response,actor,5,20,60*60*1000);
    if(!limit.allowed)throw new HttpException('Limite de solicitações atingido. Tente novamente mais tarde.',429);
    return this.mfa.requestChange(actor,body);
  }
  @Post('account/mfa/confirm') async confirmMfaChange(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body:Payload){
    const actor=this.service.user(req),limit=await this.checkRequestLimit('account.mfa.confirm',req,response,actor,10,40,15*60*1000);
    if(!limit.allowed)throw new HttpException('Limite de confirmações atingido. Tente novamente mais tarde.',429);
    return this.mfa.confirmChange(actor,body);
  }
  @Post('auth/login') async login(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body: Payload) {
    const email=typeof body.email==='string'?body.email.trim().toLowerCase():'invalid';
    const limit=await this.checkRequestLimit('auth.login',req,response,email,configuredRequestLimit('ORBIT_RATE_LIMIT_LOGIN_IDENTITY',30),configuredRequestLimit('ORBIT_RATE_LIMIT_LOGIN_ORIGIN',180),15*60*1000);
    if(!limit.allowed)throw new HttpException('Limite de tentativas de autenticação atingido. Tente novamente mais tarde.',429);
    try{return await this.service.login(body,req.ip||req.socket.remoteAddress||'unknown',req.get('user-agent'))}
    catch(error){
      if(error instanceof HttpException&&error.getStatus()===429){const body=error.getResponse();const seconds=body&&typeof body==='object'&&'retry_after_seconds' in body?Number(body.retry_after_seconds):1;response.setHeader('Retry-After',String(Math.max(1,seconds)))}
      throw error;
    }
  }
  @Post('auth/recovery') async recovery(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body:Payload) {
    const email=typeof body.email==='string'?body.email.trim().toLowerCase():'invalid';
    const limit=await this.checkRequestLimit('auth.recovery',req,response,email,configuredRequestLimit('ORBIT_RATE_LIMIT_RECOVERY_IDENTITY',5),configuredRequestLimit('ORBIT_RATE_LIMIT_RECOVERY_ORIGIN',20),60*60*1000);
    if(!limit.allowed)return {ok:true};
    return this.auth.requestRecovery(body.email);
  }
  @Post('auth/complete') async completeAuth(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body:Payload) {
    const token=typeof body.token==='string'?body.token:'invalid';
    const limit=await this.checkRequestLimit('auth.complete',req,response,token,configuredRequestLimit('ORBIT_RATE_LIMIT_COMPLETE_IDENTITY',5),configuredRequestLimit('ORBIT_RATE_LIMIT_COMPLETE_ORIGIN',50),60*60*1000);
    if(!limit.allowed)throw new HttpException('Limite de tentativas atingido. Solicite um novo link e tente novamente.',429);
    return this.auth.complete(body.token,body.password);
  }
  @Post('auth/email-change') async requestEmailChange(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body:Payload) {
    const actor=this.service.user(req),limit=await this.checkRequestLimit('auth.email_change',req,response,actor,configuredRequestLimit('ORBIT_RATE_LIMIT_EMAIL_CHANGE_IDENTITY',5),configuredRequestLimit('ORBIT_RATE_LIMIT_EMAIL_CHANGE_ORIGIN',30),60*60*1000);
    if(!limit.allowed)throw new HttpException('Limite de solicitações atingido. Tente novamente mais tarde.',429);
    return this.auth.requestEmailChange(actor,body);
  }
  @Post('auth/email-change/complete') async completeEmailChange(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body:Payload) {
    const token=typeof body.token==='string'?body.token:'invalid';
    const limit=await this.checkRequestLimit('auth.email_change.complete',req,response,token,configuredRequestLimit('ORBIT_RATE_LIMIT_COMPLETE_IDENTITY',5),configuredRequestLimit('ORBIT_RATE_LIMIT_COMPLETE_ORIGIN',50),60*60*1000);
    if(!limit.allowed)throw new HttpException('Limite de tentativas atingido. Solicite um novo link e tente novamente.',429);
    return this.auth.completeEmailChange(body.token);
  }
  @Post('access/invitations') async inviteUser(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body:Payload) {
    const actor=this.service.user(req),limit=await this.checkRequestLimit('auth.invitation',req,response,actor,configuredRequestLimit('ORBIT_RATE_LIMIT_INVITATION_IDENTITY',20),configuredRequestLimit('ORBIT_RATE_LIMIT_INVITATION_ORIGIN',100),60*60*1000);
    if(!limit.allowed)throw new HttpException('Limite de convites atingido. Tente novamente mais tarde.',429);
    return this.auth.invite(actor,body);
  }
  @Post('access/users/:id/email-change') async requestAdministrativeEmailChange(@Req() req:Request,@Res({passthrough:true}) response:Response,@Param('id') targetUser:string,@Body() body:Payload) {
    if(Object.keys(body).some(key=>key!=='email'))throw new HttpException('Solicitação inválida.',400);
    const actor=this.service.user(req),limit=await this.checkRequestLimit('auth.admin_email_change',req,response,actor,configuredRequestLimit('ORBIT_RATE_LIMIT_EMAIL_CHANGE_IDENTITY',5),configuredRequestLimit('ORBIT_RATE_LIMIT_EMAIL_CHANGE_ORIGIN',30),60*60*1000);
    if(!limit.allowed)throw new HttpException('Limite de solicitações atingido. Tente novamente mais tarde.',429);
    return this.auth.requestAdministrativeEmailChange(actor,targetUser,body.email);
  }
  @Post('email/inbox') inboxEmail(@Req() req:Request,@Body() body:Payload) { return this.service.inboxEmail(body,typeof req.headers['x-orbit-email-token']==='string'?req.headers['x-orbit-email-token']:undefined); }
  @Get('auth/me') me(@Req() req: Request) { return (req as AccessRequest).orbitDemoUser||this.service.me(this.service.user(req)); }
  @Get('notebooks') notebooks(@Req() req:Request){return this.service.notebooks(this.service.user(req));}
  @Post('notebooks') createNotebook(@Req() req:Request,@Body() body:Payload){return this.service.createNotebook(this.service.user(req),body);}
  @Patch('notebooks/:id') updateNotebook(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.service.updateNotebook(id,this.service.user(req),body);}
  @Delete('notebooks/:id') deleteNotebook(@Req() req:Request,@Param('id') id:string){return this.service.deleteNotebook(id,this.service.user(req));}
  @Post('notebooks/:id/copy-to-card') copyNotebookToCard(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.service.copyNotebookToCard(id,this.service.user(req),body);}
  @Post('cards/ai/merge') aiMerge(@Req() req:Request,@Body() body:Payload){return this.service.aiMerge(this.service.user(req),body);}
  @Get('tools/diagnostics') toolDiagnostics(@Req() req:Request){return this.prompts.toolDiagnostics(this.service.user(req));}
  @Post('ai/email-summary') aiEmailSummary(@Req() req:Request,@Body() body:Payload){return this.service.aiEmailSummary(this.service.user(req),body);}
  @Post('email/cards') createEmailCard(@Req() req:Request,@Body() body:Payload){return this.service.createEmailCard(this.service.user(req),body);}
  @Post('email/inbox') inboundEmailCard(@Req() req:Request,@Body() body:Payload){return this.service.inboundEmailCard(body,typeof req.headers['x-orbit-email-token']==='string'?req.headers['x-orbit-email-token']:undefined)}
  @Post('cards/:id/ai') aiCard(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.service.aiCard(id,this.service.user(req),body);}
  @Post('cards/:id/comments/ai') aiComment(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.service.aiComment(id,this.service.user(req),body);}
  @Get('ai/models') aiModels(){return this.prompts.models();}
  @Patch('ai/settings') updateGlobalAiSettings(@Req() req:Request,@Body() body:Payload){return this.prompts.updateGlobal(this.service.user(req),body);}
  @Get('ai/projects') aiProjects(@Req() req:Request){return this.prompts.projects(this.service.user(req));}
  @Get('ai/execution-projects') aiExecutionProjects(@Req() req:Request){return this.prompts.executionProjects(this.service.user(req));}
  @Get('ai/projects/directories') aiProjectDirectories(@Req() req:Request,@Query('path') path?:string){this.service.user(req);return this.prompts.projectDirectories(path);}
  @Post('ai/projects/directories') createAiProjectDirectory(@Req() req:Request,@Body() body:Payload){this.service.user(req);return this.prompts.createProjectDirectory(body);}
  @Post('ai/projects') createAiProject(@Req() req:Request,@Body() body:Payload){return this.prompts.createProject(this.service.user(req),body);}
  @Patch('ai/projects/:id') updateAiProject(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.prompts.updateProject(this.service.user(req),id,body);}
  @Delete('ai/projects/:id') deleteAiProject(@Req() req:Request,@Param('id') id:string){return this.prompts.deleteProject(this.service.user(req),id);}
  @Patch('boards/:id/prompt-settings') updateBoardPrompt(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.prompts.updateBoard(id,this.service.user(req),body);}
  @Patch('cards/:id/prompt-settings') updateCardPrompt(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.prompts.updateCard(id,this.service.user(req),body);}





  @Get('cards/:id/prompt-runs') promptRuns(@Req() req:Request,@Param('id') id:string){return this.prompts.runs(id,this.service.user(req));}
  @Post('cards/:id/prompt-runs') executePrompt(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.prompts.execute(id,this.service.user(req),body);}
  @Post('cards/:id/prompt-runs/:runId/answer') answerPrompt(@Req() req:Request,@Param('id') id:string,@Param('runId') runId:string,@Body() body:Payload){return this.prompts.answerRun(id,runId,this.service.user(req),body);}
  @Post('cards/:id/prompt-runs/:runId/cancel') cancelPrompt(@Req() req:Request,@Param('id') id:string,@Param('runId') runId:string){return this.prompts.cancelRun(id,runId,this.service.user(req));}
  @Get('boards') boards(@Req() req: Request,@Query('status') status='active') { return this.service.boards(this.service.user(req),status); }
  @Get('project-environments') projectEnvironments(@Req() req: Request) { return this.service.projectEnvironments(this.service.user(req)); }
  @Post('boards') createBoard(@Req() req: Request,@Body() body: Payload) { return this.service.createBoard(this.service.user(req),body); }
  @Get('boards/:id') board(@Req() req: Request,@Param('id') id: string) { return this.service.board(id,this.service.user(req)); }
  @Patch('boards/:id') updateBoard(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.updateBoard(id,this.service.user(req),body); }
  @Delete('boards/:id') deleteBoard(@Req() req: Request,@Param('id') id: string) { return this.service.deleteBoard(id,this.service.user(req)); }
  @Post('boards/:id/copy') copyBoard(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.copyBoard(id,this.service.user(req),body); }
  @Patch('boards/:id/close') closeBoard(@Req() req: Request,@Param('id') id: string) { return this.service.closeBoard(id,this.service.user(req)); }
  @Patch('boards/:id/reopen') reopenBoard(@Req() req: Request,@Param('id') id: string) { return this.service.reopenBoard(id,this.service.user(req)); }
  @Get('boards/:id/activity') boardActivity(@Req() req: Request,@Param('id') id: string,@Query('commentsOnly') commentsOnly='false') { return this.service.boardActivity(id,this.service.user(req),commentsOnly); }
  @Post('boards/:id/background') background(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.setBackgroundImage(id,this.service.user(req),body); }
  @Delete('boards/:id/background') removeBackground(@Req() req: Request,@Param('id') id: string) { return this.service.removeBackgroundImage(id,this.service.user(req)); }
  @Post('boards/:id/members') invite(@Req() req: Request,@Param('id') id: string,@Body() body:Payload) { return this.service.invite(id,this.service.user(req),body); }
  @Delete('boards/:id/members/:memberId') removeBoardMember(@Req() req:Request,@Param('id') id:string,@Param('memberId') memberId:string) { return this.service.removeBoardMember(id,this.service.user(req),memberId); }
  @Post('boards/:id/lists') createList(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.createList(id,this.service.user(req),body); }
  @Get('boards/:id/lists/archived') archivedLists(@Req() req: Request,@Param('id') id: string) { return this.service.archivedLists(id,this.service.user(req)); }
  @Patch('lists/:id') updateList(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.updateList(id,this.service.user(req),body); }
  @Post('lists/:id/archive') archiveList(@Req() req: Request,@Param('id') id: string) { return this.service.archiveList(id,this.service.user(req)); }
  @Post('lists/:id/restore') restoreList(@Req() req: Request,@Param('id') id: string) { return this.service.restoreList(id,this.service.user(req)); }
  @Post('lists/:id/move') moveList(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.moveList(id,this.service.user(req),body); }
  @Post('lists/:id/copy') copyList(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.copyList(id,this.service.user(req),body); }
  @Post('lists/:id/cards/move-all') moveAllCards(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.moveAllCards(id,this.service.user(req),body); }
  @Post('lists/:id/cards/archive-all') archiveAllCards(@Req() req: Request,@Param('id') id: string) { return this.service.archiveAllCards(id,this.service.user(req)); }
  @Get('lists/:id/cards/archived') archivedCards(@Req() req: Request,@Param('id') id: string) { return this.service.archivedCards(id,this.service.user(req)); }
  @Post('lists/:id/cards/sort') sortCards(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.sortCards(id,this.service.user(req),body); }
  @Delete('lists/:id') deleteList(@Req() req: Request,@Param('id') id: string) { return this.service.deleteList(id,this.service.user(req)); }
  @Post('cards/:id/restore') restoreCard(@Req() req: Request,@Param('id') id: string) { return this.service.restoreCard(id,this.service.user(req)); }
  @Post('cards/:id/archive') archiveCard(@Req() req: Request,@Param('id') id:string){return this.service.archiveCard(id,this.service.user(req))}
  @Patch('cards/:id/template') templateCard(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.service.templateCard(id,this.service.user(req),body)}
  @Post('cards/:id/mirror') mirrorCard(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.service.mirrorCard(id,this.service.user(req),body)}
  @Post('cards/copy') copyCards(@Req() req:Request,@Body() body:Payload){return this.service.copyCards(this.service.user(req),body)}
  @Post('cards/move') moveCards(@Req() req:Request,@Body() body:Payload){return this.service.moveCards(this.service.user(req),body)}
  @Post('cards/merge') mergeCards(@Req() req:Request,@Body() body:Payload){return this.service.mergeCards(this.service.user(req),body)}
  @Post('card-merges/:id/undo') undoMerge(@Req() req:Request,@Param('id') id:string){return this.service.undoMerge(id,this.service.user(req))}
  @Post('lists/:id/cards') createCard(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.createCard(id,this.service.user(req),body); }
  @Patch('cards/:id') updateCard(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.updateCard(id,this.service.user(req),body); }
  @Delete('cards/:id') deleteCard(@Req() req: Request,@Param('id') id: string) { return this.service.deleteCard(id,this.service.user(req)); }
  @Get('cards/:id/revisions') cardRevisions(@Req() req:Request,@Param('id') id:string){return this.service.cardRevisions(id,this.service.user(req));}
  @Get('cards/:id/details') cardDetails(@Req() req: Request,@Param('id') id: string) { return this.service.cardDetails(id,this.service.user(req)); }
  @Get('cards/:id/archive-reference') archivedCardReference(@Req() req:Request,@Param('id') id:string){return this.service.archivedCardReference(id,this.service.user(req))}
  @Post('cards/:id/comments') async comment(@Req() req: Request,@Res({passthrough:true}) response:Response,@Param('id') id: string,@Body() body: Payload) {
    const actor=this.service.user(req);
    if(Array.isArray(body.attachments)&&body.attachments.length){const limit=await this.checkRequestLimit('attachment.comment-upload',req,response,actor,configuredRequestLimit('ORBIT_RATE_LIMIT_UPLOAD_IDENTITY',30),configuredRequestLimit('ORBIT_RATE_LIMIT_UPLOAD_ORIGIN',120),60_000);if(!limit.allowed)throw new HttpException('Limite de envio de anexos atingido. Tente novamente em instantes.',429);}
    return this.service.comment(id,actor,body);
  }
  @Post('comments/:id/execute') executeComment(@Req() req: Request,@Param('id') id: string) { return this.prompts.executeSavedComment(id,this.service.user(req)); }
  @Get('cards/:id/comment-email') commentEmail(@Req() req:Request,@Param('id') id:string){return this.service.cardEmail(id,this.service.user(req));}
  @Post('email/comments') inboundComment(@Req() req:Request,@Body() body:Payload){return this.service.inboundComment(body,typeof req.headers['x-orbit-email-token']==='string'?req.headers['x-orbit-email-token']:undefined)}
  @Patch('comments/:id') updateComment(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){return this.service.updateComment(id,this.service.user(req),body)}
  @Delete('comments/:id') deleteComment(@Req() req: Request,@Param('id') id: string) { return this.service.deleteComment(id,this.service.user(req)); }
  @Get('comment-attachments/:id/content') commentAttachmentContent(@Req() req:Request,@Param('id') id:string,@Res() response:Response){return this.service.commentAttachmentContent(id,this.service.user(req),response)}
  @Post('cards/:id/attachments') async addCardAttachment(@Req() req:Request,@Res({passthrough:true}) response:Response,@Param('id') id:string,@Body() body:Payload){const actor=this.service.user(req);const limit=await this.checkRequestLimit('attachment.card-upload',req,response,actor,configuredRequestLimit('ORBIT_RATE_LIMIT_UPLOAD_IDENTITY',30),configuredRequestLimit('ORBIT_RATE_LIMIT_UPLOAD_ORIGIN',120),60_000);if(!limit.allowed)throw new HttpException('Limite de envio de anexos atingido. Tente novamente em instantes.',429);return this.service.addCardAttachment(id,actor,body)}
  @Get('card-attachments/:id/content') cardAttachmentContent(@Req() req:Request,@Param('id') id:string,@Res() response:Response){return this.service.cardAttachmentContent(id,this.service.user(req),response)}
  @Post('cards/:id/checklist') createChecklist(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.createChecklist(id,this.service.user(req),body); }
  @Patch('checklist/:id') updateChecklist(@Req() req: Request,@Param('id') id: string,@Body() body: Payload) { return this.service.updateChecklist(id,this.service.user(req),body); }
  @Delete('checklist/:id') deleteChecklist(@Req() req: Request,@Param('id') id: string) { return this.service.deleteChecklist(id,this.service.user(req)); }
}

@Module({ imports:[AiPluginModule], providers: [EnvironmentOperations,CoreCompatibilityReport,PlatformHealthService,ReleaseOperationsService,RagMonitoringService,EnvironmentProvisioningService,SpiderOperationsService,VaultService,RecordCardsService,ExtensionRecords,DocumentScanner,MonitoringService,QueueManagement,...aiCardProviders,LabelsManagerService,CardLayoutsService,CardTypesService,BoardViewsService,AccessManagement,AccessService,AccessGuard,AuthLifecycle,MfaService,SocialLoginService,{provide:'AUTH_MAILER',useClass:SmtpAuthMailer},RequestRateLimiter,WorkspacesService,WorkspaceBrandingService,AlexaOrbitService,MetaWhatsAppAssistantService,AlexaSecurity,{provide:META_WHATSAPP_OPERATIONS,useFactory:(service:Service)=>({createCard:(list:string,owner:string,title:string)=>service.createCard(list,owner,{title}),updateCard:(card:string,owner:string,patch:Record<string,unknown>)=>service.updateCard(card,owner,patch)}),inject:[Service]},{provide:ORBIT_VOICE_OPERATIONS,useFactory:(service:Service)=>({createCard:(list:string,owner:string,title:string)=>service.createCard(list,owner,{title}),scheduleCard:(card:string,owner:string,schedule:unknown)=>service.updateCard(card,owner,{schedule})}),inject:[Service]},CloudflareTunnelPlugin, Db, OrbitKnowledgeRetentionService, FeaturesService, Service, CardExtensionsService, OrbitEvents, PromptSessionsService, ProjectRegistry, SecretVault, GoogleCredentials,GoogleDriveBackupPlugin,BackupService,PluginNotifications,WebhooksService, OrbitCardCalendarSource, GoogleCalendarPlugin, CalendarService, MailConnectionClient, GmailProvider, OutlookMailProvider, MailService, GitHubClient, GitPlugin, GitHubPlugin, DropboxClient, DropboxPlugin, MicrosoftGraphClient, MicrosoftGraphSubscriptionManager, OutlookCalendarPlugin, MicrosoftTeamsPlugin, PlannerPlugin,LocalCommandExecutor,SshCommandExecutor,DeliveryCredentialService,DeliveryGitService,DeliveryHandlers,DeliveryManagement,DeliveryRunner,
  {provide:BackupDestinationRegistry,useFactory:(drive:GoogleDriveBackupPlugin)=>{const registry=new BackupDestinationRegistry();registry.register(drive);return registry},inject:[GoogleDriveBackupPlugin]},
  {provide:CommandExecutorRegistry,useFactory:(local:LocalCommandExecutor,ssh:SshCommandExecutor)=>{const registry=new CommandExecutorRegistry();registry.register(local);registry.register(ssh);return registry},inject:[LocalCommandExecutor,SshCommandExecutor]},
  {provide:DeploymentStrategyRegistry,useFactory:()=>new DeploymentStrategyRegistry()},
  {provide:PromotionStrategyRegistry,useFactory:()=>new PromotionStrategyRegistry()},
  {provide:StepHandlerRegistry,useFactory:(handlers:DeliveryHandlers,deployments:DeploymentStrategyRegistry,promotions:PromotionStrategyRegistry)=>{const registry=new StepHandlerRegistry();handlers.register(registry,deployments,promotions);return registry},inject:[DeliveryHandlers,DeploymentStrategyRegistry,PromotionStrategyRegistry]},
  {provide:CalendarSourceRegistry,useFactory:(orbit:OrbitCardCalendarSource,google:GoogleCalendarPlugin,outlook:OutlookCalendarPlugin)=>{const registry=new CalendarSourceRegistry();registry.register(orbit);registry.register(google);registry.register(outlook);return registry;},inject:[OrbitCardCalendarSource,GoogleCalendarPlugin,OutlookCalendarPlugin]},
  {provide:MailProviderRegistry,useFactory:(gmail:GmailProvider,outlook:OutlookMailProvider)=>{const registry=new MailProviderRegistry();registry.register(gmail);registry.register(outlook);return registry;},inject:[GmailProvider,OutlookMailProvider]},
  {provide:PluginRegistry,useFactory:async(db:Db,ai:CodexAiService,google:GoogleCalendarPlugin,mail:MailService,github:GitHubPlugin,git:GitPlugin,dropbox:DropboxPlugin,outlook:OutlookCalendarPlugin,teams:MicrosoftTeamsPlugin,planner:PlannerPlugin,ssh:SshCommandExecutor,delivery:DeliveryRunner,deliveryGit:DeliveryGitService,backups:BackupService,cloudflare:CloudflareTunnelPlugin)=>{const registry=new PluginRegistry(orbitContextRuntime);registry.register(labelsPlugin);registry.register(notebooksPlugin);registry.register(aiPluginDefinition(ai));registry.register(codexIdePlugin);registry.register(softwareDevelopmentPlugin);registry.register(environmentManagementPlugin);registry.register(platformOperationsPlugin);registry.register(visualBoardPlugin);registry.register(structuredViewPlugin);registry.register(collectionsPlugin);registry.register(projectBoardsPlugin);registry.register(vaultPlugin);registry.register(processBoardPlugin);registry.register(recordCardsPlugin);registry.register(workspacesPlugin);registry.register(workspaceBrandingPlugin);registry.register(webhooksPlugin);for(const plugin of [...genericPlugins,auditHistoryPlugin])registry.register(plugin);registry.register(alexaOrbitPluginDefinition);registry.setEnabled('alexa-orbit',false);registry.register(metaWhatsAppAssistantPlugin);registry.setEnabled('meta-whatsapp-assistant',false);registry.setInstalled('meta-whatsapp-assistant',false);registry.register(cloudflareTunnelPluginDefinition(cloudflare));registry.setEnabled('cloudflare-tunnel',false);registry.register(cardNotificationPlugin);registry.register(googleCalendarPluginDefinition(google));registry.register(googleDriveBackupPluginDefinition(backups));registry.register(mailPluginDefinition('gmail','Gmail',mail));registry.register(mailPluginDefinition('outlook_mail','Outlook Mail',mail));registry.register(githubPluginDefinition(github));registry.register(gitPluginDefinition(git,deliveryGit));registry.register(sshPluginDefinition(ssh));registry.register(deliveryPluginDefinition(delivery));registry.register(dropboxPluginDefinition(dropbox));registry.register(outlookCalendarPluginDefinition(outlook));registry.register(microsoftTeamsPluginDefinition(teams));registry.register(plannerPluginDefinition(planner));for(const state of await db.query<{plugin_id:string;enabled:boolean}>('SELECT plugin_id,enabled FROM plugin_settings')){try{registry.setEnabled(state.plugin_id,state.enabled)}catch{continue}}for(const row of await db.query<{plugin_id:string;installed:boolean}>('SELECT plugin_id,installed FROM plugin_installations')){try{registry.setInstalled(row.plugin_id,row.installed)}catch{continue}}backups.setVaultAvailability(()=>registry.isEnabled('vault'));ai.setAvailability(()=>registry.isEnabled('ai'));return registry;},inject:[Db,CodexAiService,GoogleCalendarPlugin,MailService,GitHubPlugin,GitPlugin,DropboxPlugin,OutlookCalendarPlugin,MicrosoftTeamsPlugin,PlannerPlugin,SshCommandExecutor,DeliveryRunner,DeliveryGitService,BackupService,CloudflareTunnelPlugin]}, CardExecutionService,CodexIdeService], controllers: [LabelsManagerController,EnvironmentManagementController,SpiderOperationsProxyController,CodexIdeController,VaultController,RecordCardsController,ExtensionRecordsController,WebhooksController,AuditHistoryController,MonitoringController,CardLayoutsController,CardImpactController,CardTypesController,BoardViewsController,AccessManagementController,AccessController,WorkspacesController,AlexaOrbitController,MetaWhatsAppAssistantController,CloudflareTunnelController, ApiController, EnvironmentSettingsController, FeaturesController, CardExtensionsController, CardExecutionController, CalendarController, GoogleCalendarController,GoogleDriveBackupController,GitController,DeliveryController, OutlookCalendarController, MailController, GitHubController, DropboxController, PlannerController,WorkspaceBrandingController,PublicWorkspaceBrandingController] })
class AppModule {}

async function bootstrap() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters');
  if(Object.values(process.env).some(value=>value?.startsWith('orbit-vault://'))){const db=new Db();try{await loadVaultEnvironment(db)}finally{await db.pool.end()}}
  const app = await NestFactory.create(AppModule,{rawBody:true});
  app.enableShutdownHooks();
  app.use((req:Request,_res:Response,next:NextFunction)=>app.get(AccessService).runRequest(next));
  app.useGlobalGuards(app.get(AccessGuard));
  const trustedProxies=(process.env.ORBIT_TRUSTED_PROXY_CIDRS||'').split(',').map(value=>value.trim()).filter((origin): origin is string => Boolean(origin));
  if(trustedProxies.length)app.getHttpAdapter().getInstance().set('trust proxy',trustedProxies);
  const webCorsOrigins=[process.env.WEB_ORIGIN||'http://localhost:3000',process.env.WEB_LOCAL_ORIGIN].filter((origin): origin is string => Boolean(origin));
  const allowWebOrigin=(origin:string|undefined,callback:(error:Error|null,allowed?:boolean)=>void)=>callback(null,!origin||webCorsOrigins.includes(origin));
  app.enableCors({ origin: allowWebOrigin, allowedHeaders:['Content-Type','Authorization','X-Orbit-Profile-Simulation'] });
  app.use('/integrations/alexa/orbit',alexaOrbitBodyParser);
  app.use('/integrations/alexa/orbit',async(req:Request,res:Response,next:NextFunction)=>{
    try{
      const origin=req.ip||req.socket.remoteAddress||'unknown';
      const limit=await app.get(RequestRateLimiter).consume('alexa.request',[{kind:'origin',value:origin,limit:configuredRequestLimit('ORBIT_RATE_LIMIT_ALEXA_ORIGIN',120)}],60_000);
      if(!limit.allowed)return res.setHeader('Retry-After',String(limit.retryAfterSeconds)),res.setHeader('Cache-Control','no-store'),res.status(429).json({message:'Limite de solicitações atingido.'});
      return next();
    }catch(error){return next(error)}
  });
  app.use((req:Request,res:Response,next:()=>void)=>{if(!['GET','HEAD','OPTIONS'].includes(req.method)&&!req.path.startsWith('/environment-management')&&existsSync(process.env.ORBIT_PLATFORM_MAINTENANCE_FILE || '/data/config/.platform-maintenance.json')){res.status(503).json({message:'Atualização do ambiente em andamento. Tente novamente após a publicação.'});return}next()});
  app.use('/auth/social',urlencoded({extended:false,limit:'16kb'}));
  const forgeRunGateway=forgeRunGatewayHandler({
    secret:process.env.ORBIT_FORGE_CODEX_SECRET,
    allowLoopbackHttp:process.env.ORBIT_ENV==='development'&&process.env.ORBIT_WORKSPACE_CODEX_LOOPBACK_HTTP==='1',
    consumeNonce:async(nonce,expires)=>{
      const db=app.get(Db);
      await db.query("DELETE FROM forge_run_gateway_nonces WHERE expires_at < now() - interval '1 minute'");
      return Boolean(await db.one('INSERT INTO forge_run_gateway_nonces(nonce,expires_at) VALUES($1,to_timestamp($2::double precision / 1000)) ON CONFLICT DO NOTHING RETURNING nonce',[nonce,expires]));
    },
    dispatch:payload=>app.get(CodexIdeService).authorizeWorkspaceRun(payload),
  });
  app.use((req:Request,res:Response,next:NextFunction)=>{
    if(req.path!==forgeRunGatewayPath){next();return;}
    void forgeRunGateway(req,res);
  });
  app.use(json({limit:'16mb'}));
  app.use(app.get(MonitoringService).requestMiddleware);
  const plugins=app.get(PluginRegistry);
  app.get(CodexAiService).setAvailability(()=>plugins.isEnabled('ai'));
  app.get(CodexAiService).setActivitySink(async event=>{const db=app.get(Db);const u=event.providerUsage;await db.query('INSERT INTO ai_activity_events(id,actor_id,kind,title,project_id,card_id,status,content,provider_input_tokens,provider_cached_input_tokens,provider_output_tokens,provider_total_tokens) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(id) DO UPDATE SET status=EXCLUDED.status,content=COALESCE(EXCLUDED.content,ai_activity_events.content),provider_input_tokens=EXCLUDED.provider_input_tokens,provider_cached_input_tokens=EXCLUDED.provider_cached_input_tokens,provider_output_tokens=EXCLUDED.provider_output_tokens,provider_total_tokens=EXCLUDED.provider_total_tokens,updated_at=now()',[event.id,event.actorId,event.kind,event.title,event.projectId||null,event.cardId||null,event.status,event.content||null,u?.inputTokens??null,u?.cachedInputTokens??null,u?.outputTokens??null,u?.totalTokens??null]);});
  app.get(AccessService).registerPlugins(plugins.catalog());
  app.get(AccessService).bindPlugins(plugins.list(),pluginId=>plugins.isEnabled(pluginId));
  installVaultAccess(plugins,app.get(AccessService));
  app.use(vaultFeatureAccess(plugins));
  installCollectionsAccess(app.get(Db),plugins,app.get(AccessService));
  app.use(projectBoardCreationAccess(plugins));
  app.get(RecordCardsService).install();
  app.get(FeaturesService).registerNotificationProvider(user=>app.get(RecordCardsService).reminders(user));
  app.get(FeaturesService).registerBoardLinkProvider((board,user)=>app.get(RecordCardsService).target(board,user));
  app.get(OrbitCardCalendarSource).registerSupplement((user,source,start,end)=>app.get(RecordCardsService).calendarItems(user,source,start,end));
  app.use(app.get(RecordCardsService).middleware());
  plugins.setAuthorizer((plugin,action,user)=>app.get(AccessService).authorizePluginAction(user,plugin,action));
  await app.get(AccessService).initializeDefaults();
  app.use((req:Request,res:Response,next:()=>void)=>{
    const path=req.path;let pluginId:string|undefined;
    pluginId=plugins.routePlugin(path);
    if(!pluginId&&(path==='/workspaces'||path.startsWith('/workspaces/')))pluginId='workspaces';
    else if(!pluginId&&(path==='/planner'||path.startsWith('/planner/')||path==='/ai/schedule'))pluginId='planner';
    else if(path==='/github'||path.startsWith('/github/'))pluginId='github';
    else if(path==='/git'||path.startsWith('/git/'))pluginId='git';
    else if(path==='/delivery'||path.startsWith('/delivery/'))pluginId='delivery';
    else if(path==='/google/drive'||path.startsWith('/google/drive/'))pluginId='google_drive';
    else if(path==='/dropbox'||path.startsWith('/dropbox/'))pluginId='dropbox';
    else if(path==='/calendar/google'||path.startsWith('/calendar/google/'))pluginId='google_calendar';
    else if(path==='/calendar/microsoft'||path.startsWith('/calendar/microsoft/'))pluginId='outlook_calendar';
    else if(path==='/mail'||path.startsWith('/mail/')){const provider=path.split('/')[2];if(provider==='gmail')pluginId='gmail';else if(provider==='outlook_mail')pluginId='outlook_mail';else if(!plugins.isEnabled('gmail')&&!plugins.isEnabled('outlook_mail'))return res.status(409).json({message:'Os plugins de e-mail estão desativados.'});}
    if(pluginId&&!plugins.isEnabled(pluginId))return res.status(409).json({message:'Este plugin ou uma dependência está desativado.'});
    const card=path.match(/^\/cards\/([^/]+)\/(?:ai|comments\/ai|prompt-runs|prompt-settings|runs)(?:\/|$)/);
    const savedComment=path.match(/^\/comments\/([^/]+)\/execute$/);
    if(!['GET','HEAD'].includes(req.method)&&(card||savedComment)){
      void (async()=>{const user=await app.get(AccessService).authenticate(String(req.headers.authorization||'').replace(/^Bearer /,''));const id=card?.[1]||(await app.get(Db).one<{card_id:string}>('SELECT card_id FROM comments WHERE id=$1',[savedComment![1]]))?.card_id;if(!id)throw new HttpException('Cartão não encontrado.',404);const layout=await app.get(CardLayoutsService).get(id,user.id);if(layout.executionBlocked)throw new HttpException('Este cartão é Contexto. Classifique-o como Executável para iniciar uma execução.',409);if(!layout.slots.includes('ai.controls'))throw new HttpException('Adicione o plugin de IA a este cartão antes de executar.',409);next()})().catch(error=>res.status(error instanceof HttpException?error.getStatus():500).json({message:error instanceof Error?error.message:'Não foi possível validar o plugin.'}));return;
    }
    next();
  });
  const events=app.get(OrbitEvents);
  const features=app.get(FeaturesService);
  const sockets=new Server(app.getHttpServer(),{cors:{origin:allowWebOrigin}});
  sockets.use((socket,next)=>{const access=app.get(AccessService);void access.runRequest(async()=>{const user=await access.authenticate(String(socket.handshake.auth.token||''));const profileSimulation=socket.handshake.auth.profileSimulation;if(profileSimulation!==undefined){if(!user.is_root_actor||typeof profileSimulation!=='string'||!/^[a-z][a-z0-9_-]{1,60}$/.test(profileSimulation))throw new Error('Simulação não autorizada.');await access.activateProfileSimulation(user.id,profileSimulation)}return user}).then(user=>{socket.data.userId=user.id;socket.data.profileSimulation=socket.handshake.auth.profileSimulation||'';next()}).catch(()=>next(new Error('Não autorizado.')))});
  sockets.on('connection',socket=>{
    if(!socket.data.profileSimulation)socket.join(`user:${String(socket.data.userId)}`);
    socket.on('board:join',(boardId:unknown)=>{if(socket.data.profileSimulation)return;if(typeof boardId==='string'&&/^[0-9a-f-]{36}$/i.test(boardId)){const access=app.get(AccessService);void access.runRequest(async()=>{const user=await access.authenticate(String(socket.handshake.auth.token));await features.member(boardId,user.id)}).then(()=>socket.join(`board:${boardId}`)).catch(()=>socket.leave(`board:${boardId}`));}});
    socket.on('board:leave',(boardId:unknown)=>{if(typeof boardId==='string')socket.leave(`board:${boardId}`);});
  });
  const sessionTimer=setInterval(()=>{for(const socket of sockets.sockets.sockets.values())void app.get(AccessService).authenticate(String(socket.handshake.auth.token)).catch(()=>socket.disconnect(true))},2000);sessionTimer.unref();
  app.get(AccessService).onRevoke(user=>sockets.in(`user:${user}`).disconnectSockets(true));
  events.attach(sockets);
  await app.listen(Number(process.env.API_PORT || 4000), process.env.API_HOST || '0.0.0.0');
  app.get(StepHandlerRegistry).register(environmentUpdateStep(app.get(EnvironmentOperations)));
  const deliveryRunner=app.get(DeliveryRunner);
  if(process.env.ORBIT_ENV!=='development'||process.env.ORBIT_ALLOW_EXTERNAL_AUTOMATION==='true'){
    if(plugins.isEnabled('delivery'))void deliveryRunner.recoverQueued();
    const deliveryTimer=setInterval(()=>{if(plugins.isEnabled('delivery'))void deliveryRunner.recoverQueued()},5000);
    deliveryTimer.unref();
  }
  const planner=app.get(PlannerPlugin);
  if(plugins.isEnabled('planner'))void planner.prepareDailySchedules();
  const plannerTimer=setInterval(()=>{if(plugins.isEnabled('planner'))void planner.prepareDailySchedules()},60*60*1000);
  plannerTimer.unref();
}
bootstrap();
