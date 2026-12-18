import {architectureRunOwner} from './architecture-run-owner';
import {isObservabilityComponent} from './product-observability-contract';
import {existsSync} from 'node:fs';
import { createCards as createCardsWithCardsPlugin, type CardsCreateHost } from './plugins/cards-crud';
import { createListWithCardsPlugin, updateListWithCardsPlugin } from './plugins/cards-lists';
import { updateCardWithCardsPlugin, updateMirrorCardWithCardsPlugin, getCardUpdateDiff } from './plugins/cards-update';
import { getCardRevisionsWithCardsPlugin } from './plugins/cards-history';
import { getCardDetailsWithCardsPlugin, insertCommentBundleWithCardsPlugin, createCardCommentWithCardsPlugin, getCardBoardIdWithCardsPlugin, getChecklistItemCardIdWithCardsPlugin, addCardAttachmentWithCardsPlugin, getCardAttachmentWithCardsPlugin, getCommentAttachmentWithCardsPlugin, updateCommentWithCardsPlugin, deleteCommentWithCardsPlugin, createChecklistItemWithCardsPlugin, updateChecklistItemWithCardsPlugin, deleteChecklistItemWithCardsPlugin, type CardsPreparedCommentAttachment } from './plugins/cards-content';
import { copyCardContentWithCardsPlugin } from './plugins/cards-copy-content';
import { getBoardWithCardsPlugin } from './plugins/cards-board-get';
import { getBoardCardsWithCardsPlugin } from './plugins/cards-board-cards';
import { moveListWithCardsPlugin, archiveListWithCardsPlugin, restoreListWithCardsPlugin, deleteListWithCardsPlugin } from './plugins/cards-list-lifecycle';
import { moveCardsWithCardsPlugin, deleteArchivedCardWithCardsPlugin, moveAllCardsWithCardsPlugin, archiveAllCardsWithCardsPlugin, getArchivedListsWithCardsPlugin, setCardTemplateWithCardsPlugin, createMirrorCardWithCardsPlugin, sortCardsWithCardsPlugin } from './plugins/cards-card-mutation';
import { copyCardsWithCardsPlugin, mergeCardsWithCardsPlugin, undoCardMergeWithCardsPlugin } from './plugins/cards-card-batch';
import { copyListWithCardsPlugin } from './plugins/cards-list-copy';
import type { CardsHostTransaction } from './plugins/cards-host.contract';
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
import {workspaceVaultPlugin} from './plugins/workspace-vault';
import {recordCardsPlugin,RecordCardsService,RecordCardsController} from './plugins/record-cards/record-cards.plugin';
import { projectBoardsPlugin, projectBoardCreationAccess } from './plugins/project-boards/project-boards.plugin';
import { BoardMembershipService } from './boards/board-membership';
import { setCardArchivedWithCardsPlugin } from './plugins/cards-archive';
import { setBoardClosedWithCardsPlugin } from './plugins/cards-board-state';
import { updateBoardWithCardsPlugin } from './plugins/cards-board-update';
import { deleteBoardWithCardsPlugin } from './plugins/cards-board-delete';
import { createBoardWithCardsPlugin } from './plugins/cards-board-create';
import { listBoardsWithCardsPlugin } from './plugins/cards-board-list';
import { installLegacyCollectionBoardPolicy } from './boards/legacy-collection-board-policy';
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
import { promptsPlugin, workspacePromptPlugin } from './plugins/prompts/prompts.plugin';
import {OrbitKnowledgeRetentionService} from './plugins/ai/knowledge-retention';
import {WebhooksController,WebhooksService,webhooksPlugin} from './plugins/webhooks';
import {codexIdePlugin} from './plugins/codex-ide/codex-ide.plugin';
import {CodexIdeService,CodexIdeController,validateReconciliationChanges,reconcileCompletedRun,assertRealReconciliationActor,readReconciliationRun,authorizeReconciliationRun} from './plugins/codex-ide/codex-ide.controller';
import {forgeRunGatewayHandler,forgeRunGatewayPath} from './plugins/codex-ide/forge-run-gateway';
import {workspaceNativeSnapshot} from './workspace-native-observability';
import {callForgeCodex} from './plugins/codex-ide/forge-gateway.client';
import {softwareDevelopmentPlugin} from './plugins/software-development/software-development.plugin';
import {cardsPlugin} from './plugins/cards.plugin';
import {workspaceCardsPlugin} from './plugins/workspace-cards.plugin';
import {CARD_IMPACT_POLICY} from './plugins/card-impact-policy';
import {cardImpactHostPolicy} from './plugins/card-impact-host-policy';
import {CardLayoutsService,CardLayoutsController,CardImpactController} from './plugins/card-layouts';
import {CardDependenciesService,CardDependenciesController} from './plugins/cards-dependencies';
import {CardSuccessionService,CardSuccessionController} from './plugins/cards-succession';
import {labelsPlugin} from './plugins/labels/labels.plugin';
import {LabelsManagerService,LabelsManagerController} from './plugins/labels/labels.manager';
import {CardTypesService,CardTypesController} from './plugins/card-types';
import {assertDevelopmentSnapshot,readDevelopmentSnapshot,writeForgeDevelopmentFacetInTransaction} from './plugins/card-facet-store';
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
import { ArchitectureObservabilityController } from './architecture-observability';
import { NestFactory } from '@nestjs/core';
import { NextFunction, Request, Response, json, urlencoded } from 'express';
import * as jwt from 'jsonwebtoken';
import {containsSecretText,redact} from './execution/security';
import {loadVaultEnvironment} from './credential-store';
import { join, resolve } from 'node:path';
import { PoolClient } from 'pg';
import { Db } from './db';

import {ORBIT_AI_CARD,AiCardOperations} from './plugins/ai-port';
import {aiCardProviders} from './plugins/ai/card-service';
import { assertOrbitFields, orbitArchitecture, orbitContextRuntime } from './orbit-architecture';
import { coreVersion } from './plugins/core-compatibility';
import { projectEnvironmentIds } from './plugins/environment-management/runtime/model';
import { assertAiCodeDevelopmentPluginCanBeEnabled } from './execution/runtime-code-policy';
import { ProjectRegistry } from './execution/project-registry';
import { CardExecutionService, EXECUTION_SNAPSHOT_CONTRIBUTORS } from './execution/execution.service';
import { CardExecutionController } from './execution/execution.controller';
import { FeaturesController, FeaturesService, SINGLE_EMAIL } from './features';
import { cardKindFromTitle, descriptionAfterTitleEdit, dueDateFromTitle, recurrenceOptions, reminderOptions } from './card-rules';
import { CardExtensionsController, CardExtensionsService } from './card-extensions';
import { CodexAiService } from './codex-ai';
import { OperationalAgentService } from './plugins/prompts/operational-agents';
import { OperationalAgentHostController } from './plugins/prompts/operational-agent-host';
import { Server } from 'socket.io';
import { OrbitEvents } from './orbit-events';
import { PromptSessionsService } from './prompt-sessions';
import { PluginRegistry, resolveHostPluginRoute } from './execution/registries';
import { notebooksPlugin } from './plugins/notebooks';
import {settingsPlugin} from './plugins/settings';
import {workspaceSettingsPlugin} from './plugins/workspace-settings';
import { PluginNotifications } from './plugins/notifications';
import { CalendarController, CalendarService } from './calendar/calendar.service';
import {CloudflareTunnelPlugin,CloudflareTunnelController,cloudflareTunnelPluginDefinition} from './cloudflare-tunnel/cloudflare-tunnel.plugin';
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

import { DropboxClient } from './dropbox/dropbox.client';
import { DropboxController, DropboxPlugin, dropboxPluginDefinition } from './dropbox/dropbox.plugin';
import { MicrosoftGraphClient } from './calendar/microsoft-graph';
import { MicrosoftGraphSubscriptionManager } from './calendar/microsoft-subscriptions';
import { OutlookCalendarController, OutlookCalendarPlugin, outlookCalendarPluginDefinition } from './calendar/outlook-calendar.plugin';
import { MicrosoftTeamsPlugin, microsoftTeamsPluginDefinition } from './calendar/microsoft-teams.plugin';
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

import {fail,value,optionalText,optionalDate,uuid,positionIndex,listColors,type Payload} from './request-validation';
import {mfaRateLimits} from './runtime-identity';
import {listNotebooks,createNotebook,updateNotebook,deleteNotebook} from './plugins/notebooks-service';
import {copyNotebookToCard} from './plugins/notebook-card';


@Injectable()
class Service {
  constructor(@Inject(Db) private db: Db, @Inject(FeaturesService) private features: FeaturesService, @Optional() @Inject(ORBIT_AI_CARD) private ai:AiCardOperations|undefined,@Inject(PromptSessionsService) private prompts:PromptSessionsService,@Inject(OrbitEvents) private events:OrbitEvents,@Inject(DeliveryRunner) private delivery:DeliveryRunner,@Inject(CardTypesService) private cardTypes:CardTypesService,@Inject(CardLayoutsService) private cardLayouts:CardLayoutsService,@Inject(MfaService) private mfa:MfaService,@Optional() @Inject(BackupService) private backups?:BackupService) {}
  private async classifyTitle(title:string,userId:string){
    const result=cardKindFromTitle(title,process.env.WEB_ORIGIN||'http://localhost:3000');
    if(result.targetBoardId)await this.member(result.targetBoardId,userId);
    return result;
  }
  private async copyCardContent(client:PoolClient,sourceCard:string,targetCard:string,parts:{checklists:boolean}={checklists:true}) {
    return copyCardContentWithCardsPlugin(client,sourceCard,targetCard,parts.checklists);
  }
  user(req: Request) { return this.features.user(req); }
  private assertCardTextSafe(text:string){if(containsSecretText(text))fail('Credenciais não podem ser armazenadas em cartões ou comentários. Use uma referência de credencial.');}
  private safeCardText(text:string){this.assertCardTextSafe(text);return text;}
  async notebooks(userId:string) {
    const shared=await this.features.access?.sharedResources(userId,'notebooks')||[],root=this.features.access?await this.features.access.isRootBypass(userId):Boolean((await this.db.one('SELECT is_root FROM users WHERE id=$1',[userId]))?.is_root);return listNotebooks(this.db,userId,shared,root);
  }
  createNotebook(userId:string,body:Payload){return createNotebook(this.db,userId,body)}
  updateNotebook(id:string,userId:string,body:Payload){return updateNotebook(this.db,id,userId,body)}
  deleteNotebook(id:string,userId:string){return deleteNotebook(this.db,id,userId)}
  copyNotebookToCard(id:string,userId:string,body:Payload){return copyNotebookToCard(this.db,id,userId,body,(listId,actor)=>this.listBoard(listId,actor))}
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
  accountMfaStatus(userId:string){return this.mfa.status(userId)}
  requestMfaChange(userId:string,body:Payload){return this.mfa.requestChange(userId,body)}
  confirmMfaChange(userId:string,body:Payload){return this.mfa.confirmChange(userId,body)}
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
    const rows=await listBoardsWithCardsPlugin(this.db,userId,status,true);
    if(!this.features.access)return rows;
    const base=await this.features.access.availableBoards(rows,userId);const provided=await this.features.access.additionalBoards(userId,status);
    return [...base,...provided.filter(board=>!base.some(existing=>existing.id===board.id))];
  }
  async projectEnvironments(userId: string) {
    if (!this.features.access || !await this.features.access.has(userId,'projects.read') && !await this.features.access.has(userId,'projects.write')) fail('Acesso aos projetos não permitido.',403);
    return this.db.query(`SELECT pe.id,pe.name,
      (SELECT b.id FROM boards b WHERE b.project_environment_id=pe.id AND NOT b.is_inbox AND NOT b.is_collection ORDER BY b.created_at,b.id LIMIT 1) AS board_id,
      true AS available
      FROM project_environments pe WHERE pe.id=ANY($1::text[])
        AND EXISTS (SELECT 1 FROM boards b WHERE b.project_environment_id=pe.id)
      ORDER BY array_position($1::text[],pe.id)`,[projectEnvironmentIds()]);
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
    if (!projectEnvironmentIds().includes(projectEnvironmentId)) fail('Este ambiente não possui uma instância cadastrada no registro do Workspace.',409);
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
      const existingProject = await client.query<{name:string}>('SELECT name FROM project_environments WHERE id=$1 FOR UPDATE',[projectEnvironmentId]);
      if (!existingProject.rowCount && !canManageCatalog) fail('Somente o Workspace pode cadastrar um ambiente novo.',403);
      if (existingProject.rowCount && existingProject.rows[0].name!==projectEnvironmentName && !canManageCatalog) fail('O nome do projeto deve corresponder ao catálogo do Workspace.',409);
      if (!existingProject.rowCount) await client.query('INSERT INTO project_environments(id,name) VALUES($1,$2)',[projectEnvironmentId,projectEnvironmentName]);
      else if (existingProject.rows[0].name!==projectEnvironmentName) await client.query('UPDATE project_environments SET name=$2,updated_at=now() WHERE id=$1',[projectEnvironmentId,projectEnvironmentName]);
      const board=await createBoardWithCardsPlugin(client,{title,background,ownerId:userId,workspaceId,projectEnvironmentId});
      await client.query('COMMIT');
      await this.features.record(userId,board.id,null,'board_created',`criou o quadro ${title}`);
      return board;
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally { client.release(); }
  }
  async board(boardId: string, userId: string) {
    await this.member(boardId,userId,true);
    await this.features.visit(boardId,userId);
    const board=await getBoardWithCardsPlugin(this.db,boardId,userId,true);
    const lists = await this.db.query(`SELECT l.id,l.board_id,l.title,l.position,l.parent_list_id,l.color,l.collapsed
      FROM lists l WHERE l.board_id=$1 AND l.archived_at IS NULL ORDER BY l.parent_list_id NULLS FIRST,l.position,l.created_at`, [boardId]);
    const cards=await getBoardCardsWithCardsPlugin(this.db,boardId,userId);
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
    const updated=await updateBoardWithCardsPlugin(this.db,{boardId,title,background,starred,workspaceId,favoritePosition,description});
    if (title) await this.features.record(userId,boardId,null,'board_renamed',`renomeou o quadro para ${title}`);
    if (description!==undefined) await this.features.record(userId,boardId,null,'board_description','atualizou a descrição do quadro');
    if (background) await this.features.record(userId,boardId,null,'board_background','alterou a cor de fundo do quadro');
    return updated;
  }
  async deleteBoard(boardId: string,userId: string) {
    const member = await this.member(boardId,userId,true);
    if (!member || member.role !== 'owner') return fail('Apenas o proprietário pode excluir o quadro.',403);
    const client=await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const board=await client.query<{project_environment_id:string}>('SELECT project_environment_id FROM boards WHERE id=$1',[boardId]);
      if(!board.rowCount)fail('Quadro não encontrado.',404);
      const environmentId=board.rows[0].project_environment_id;
      await client.query('SELECT id FROM project_environments WHERE id=$1 FOR UPDATE',[environmentId]);
      const remaining=await client.query<{count:number}>('SELECT count(*)::int AS count FROM boards WHERE project_environment_id=$1 AND id<>$2',[environmentId,boardId]);
      if(!remaining.rows[0]?.count)fail('Um projeto precisa manter pelo menos um quadro. Crie outro quadro antes de excluir este.',409);
      await deleteBoardWithCardsPlugin(client,boardId);
      await client.query('COMMIT');
      return { ok: true };
    } catch(error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }
  async closeBoard(boardId: string,userId: string) {
    const member=await this.member(boardId,userId);
    if (!member || member.role!=='owner') fail('Apenas o proprietário pode fechar o quadro.',403);
    await setBoardClosedWithCardsPlugin(this.db,boardId,true);
    await this.features.record(userId,boardId,null,'board_closed','fechou o quadro');
    return {ok:true};
  }
  async reopenBoard(boardId: string,userId: string) {
    const member=await this.member(boardId,userId,true);
    if (!member || member.role!=='owner') fail('Apenas o proprietário pode reabrir o quadro.',403);
    const board=await this.db.one<{project_environment_id:string}>('SELECT project_environment_id FROM boards WHERE id=$1',[boardId]);
    if (!board || !projectEnvironmentIds().includes(board.project_environment_id)) fail('Este quadro pertence a um ambiente legado e permanece arquivado.',409);
    await setBoardClosedWithCardsPlugin(this.db,boardId,false);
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
    fail('A cópia de conteúdo de quadros ainda não está disponível. Você pode criar outro quadro vinculado ao mesmo projeto pelo menu Criar.',409);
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
    const list=await createListWithCardsPlugin(this.cardsCreateHost(),{boardId,title,parentId,requestedPosition:body.position});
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
    const collapsed:boolean|null=body.collapsed===undefined?null:body.collapsed as boolean;
    const list=await updateListWithCardsPlugin(this.cardsCreateHost(),{boardId,id,title,parentRequested,parentId,colorRequested:color!==undefined,color:color??null,collapsed,requestedPosition:body.position});
    if (title) await this.features.record(userId,boardId,null,'list_renamed',`renomeou a lista para ${title}`);
    return list;
  }
  async archivedLists(boardId: string,userId: string) {
    await this.member(boardId,userId);
    return getArchivedListsWithCardsPlugin(this.db,boardId);
  }
  async archiveList(id: string,userId: string) {
    const boardId=await this.listBoard(id,userId);
    await archiveListWithCardsPlugin(this.db,id);
    await this.features.record(userId,boardId,null,'list_archived','arquivou uma lista');
    return {ok:true};
  }
  async restoreList(id: string,userId: string) {
    const boardId=await this.listBoard(id,userId,true);
    const list=await restoreListWithCardsPlugin(this.db,id,boardId);
    if (!list) fail('A lista não está arquivada.',409);
    await this.features.record(userId,boardId,null,'list_restored','restaurou uma lista');
    return list;
  }
  async deleteList(id: string,userId: string) {
    await this.listBoard(id,userId,true);
    const deleted=await deleteListWithCardsPlugin(this.db,id);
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
      const sourceTitle=await moveListWithCardsPlugin(client,id,targetBoard);
      if(!sourceTitle)fail('Lista não encontrada.',404);
      await client.query('COMMIT');
      await this.features.record(userId,sourceBoard,null,'list_moved',`moveu a lista ${sourceTitle} para outro quadro`);
      await this.features.record(userId,targetBoard,null,'list_moved',`recebeu a lista ${sourceTitle}`);
      return {ok:true,board_id:targetBoard};
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }
  async copyList(id: string,userId: string,body: Payload) {
    const sourceBoard=await this.listBoard(id,userId);
    const targetBoard=body.board_id===undefined?sourceBoard:uuid(value(body.board_id,'Quadro',36));
    await this.member(targetBoard,userId);
    const source=await this.db.one('SELECT title FROM lists WHERE id=$1 AND archived_at IS NULL',[id]);
    if(!source)return fail('Lista não encontrada.',404);
    const title=body.title===undefined?`${String(source.title).slice(0,152)} (cópia)`:value(body.title,'Título',160);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const result=await copyListWithCardsPlugin(client,{listId:id,targetBoardId:targetBoard,title,resolvePosition:count=>body.position===undefined?count:positionIndex(body.position,count),copyCardContent:(sourceCardId,targetCardId)=>this.copyCardContent(client,sourceCardId,targetCardId)});
      if(!result)return fail('Lista não encontrada.',404);
      await client.query('COMMIT');
      await this.features.record(userId,targetBoard,null,'list_copied',`copiou a lista ${result.sourceTitle}`);
      return result.copy;
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async moveAllCards(id: string,userId: string,body: Payload) {
    const boardId=await this.listBoard(id,userId);
    const targetId=uuid(value(body.list_id,'Lista',36));
    if (targetId===id || await this.listBoard(targetId,userId)!==boardId) fail('Escolha outra lista do mesmo quadro.');
    const client=await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE',[boardId]);
      const count=await moveAllCardsWithCardsPlugin(client,id,targetId);
      await client.query('COMMIT');
      await this.features.record(userId,boardId,null,'cards_moved','moveu todos os cartões de uma lista');
      return {ok:true,count};
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }
  async archiveAllCards(id: string,userId: string) {
    const boardId=await this.listBoard(id,userId);
    const count=await archiveAllCardsWithCardsPlugin(this.db.pool,id);
    await this.features.record(userId,boardId,null,'cards_archived','arquivou todos os cartões de uma lista');
    return {ok:true,count};
  }
  async archivedCards(id: string,userId: string) {
    await this.listBoard(id,userId);
    return this.db.query('SELECT id,title,archived_at FROM cards WHERE list_id=$1 AND archived_at IS NOT NULL ORDER BY archived_at DESC',[id]);
  }
  async archivedCardReference(id:string,userId:string){
    uuid(id);
    const card=await this.db.one<{id:string;title:string;description:string;card_revision:number;archived_at:string;list_title:string;board_id:string;board_title:string}>(`SELECT c.id,c.title,c.description,c.card_revision,c.archived_at,l.title AS list_title,b.id AS board_id,b.title AS board_title
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      WHERE c.id=$1 AND c.archived_at IS NOT NULL`,[id]);
    if(!card)fail('Cartão arquivado não encontrado.',404);
    await this.member(card!.board_id,userId,true);
    const labels=await this.db.query<{name:string;color:string}>('SELECT l.name,l.color FROM card_labels cl JOIN labels l ON l.id=cl.label_id WHERE cl.card_id=$1 ORDER BY l.name,l.id',[id]);
    return {...card,labels};
  }
  async restoreCard(id: string,userId: string,expectedRevision?:number) {
    uuid(id);
    const row=await this.db.one('SELECT l.board_id,l.archived_at AS list_archived,c.archived_at FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1',[id]);
    if (!row) return fail('Cartão não encontrado.',404);
    await this.member(row.board_id,userId);
    if (row.list_archived) fail('Restaure a lista primeiro.',409);
    if (!row.archived_at) fail('O cartão não está arquivado.',409);
    const restored=await setCardArchivedWithCardsPlugin(this.db,id,false,expectedRevision,{touchUpdatedAt:true});
    if(!restored)fail('O cartão mudou durante a reconciliação. Atualize o contexto antes de reativá-lo.',409);
    return {ok:true};
  }
  async archiveCard(id:string,userId:string,expectedRevision?:number){
    const boardId=await this.cardBoard(id,userId);
    const result=await setCardArchivedWithCardsPlugin(this.db,id,true,expectedRevision,{touchUpdatedAt:true});
    if(!result)fail('O cartão mudou. Atualize o contexto antes de arquivá-lo.',409);
    await this.features.record(userId,boardId,id,'card_archived','arquivou um cartão');
    return {ok:true};
  }
  async templateCard(id:string,userId:string,body:Payload){
    await this.cardBoard(id,userId);
    if(typeof body.template!=='boolean')fail('Estado do modelo inválido.');
    const card=await this.db.one('SELECT kind FROM cards WHERE id=$1',[id]);
    if(!['normal','template'].includes(card?.kind))fail('Este tipo de cartão não pode ser modelo.',409);
    return setCardTemplateWithCardsPlugin(this.db,id,body.template as boolean);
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
      const row=await createMirrorCardWithCardsPlugin(client,{listId,title:String(original!.title),sourceCardId:String(sourceId),resolvePosition:count=>body.position===undefined?count:positionIndex(body.position,count)});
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
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const result=await copyCardsWithCardsPlugin(client,{ids,targetListId:target.id,targetBoardId:target.board_id,include,resolvePosition:count=>body.position===undefined?count:positionIndex(body.position,count),authorizeSourceList:async listId=>{await this.listBoard(listId,userId)},copyCardContent:async(sourceCardId,targetCardId,checklists)=>{await this.copyCardContent(client,sourceCardId,targetCardId,{checklists})},copyLabels:async(sourceCardId,targetCardId,targetBoardId)=>{await this.copyLabels(client,sourceCardId,targetCardId,targetBoardId);}});
      if(!result.ok)return fail(result.reason==='missing-source'?'Cartão não encontrado ou arquivado.':'Origem do espelho indisponível.',result.reason==='missing-source'?404:409);
      await client.query('COMMIT');
      return {ids:result.ids,board_id:target.board_id};
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async moveCards(userId:string,body:Payload){
    const ids=this.selectedIds(body),target=await this.targetList(body,userId);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      await moveCardsWithCardsPlugin(client,{ids,targetListId:target.id,targetBoardId:target.board_id,
        resolvePosition:count=>body.position===undefined?count:positionIndex(body.position,count),
        validateSourceLists:async rows=>{if(rows.length!==ids.length)fail('Algum cartão não está disponível.',404);for(const listId of new Set(rows.map(row=>row.list_id)))await this.listBoard(String(listId),userId);},
        copyLabels:(cardId,targetBoardId)=>this.copyLabels(client,cardId,cardId,targetBoardId)});
      await client.query('COMMIT');
      return {ids,board_id:target.board_id};
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async mergeCards(userId:string,body:Payload){
    const ids=this.selectedIds(body,2),target=await this.targetList(body,userId);
    const sources:{id:string;title:string;description?:string|null}[]=[];
    for(const id of ids){const boardId=await this.cardBoard(id,userId);if(boardId!==target.board_id)fail('Mescle cartões do mesmo quadro.',409);const source=await this.db.one('SELECT * FROM cards WHERE id=$1',[id]);if(!source||!['normal','template'].includes(source.kind))fail('Este cartão não pode ser mesclado.',409);sources.push({id:String(source!.id),title:String(source!.title),description:typeof source!.description==='string'?source!.description:null})}
    const title=body.title===undefined?sources.map(row=>String(row.title)).join(' + ').slice(0,300):value(body.title,'Título',300);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const merge=await mergeCardsWithCardsPlugin(client,{userId,targetListId:target.id,targetBoardId:target.board_id,ids,sources,title,copyCardContent:async(sourceCardId,targetCardId)=>{await this.copyCardContent(client,sourceCardId,targetCardId);},copyLabels:async(sourceCardId,targetCardId,targetBoardId)=>{await this.copyLabels(client,sourceCardId,targetCardId,targetBoardId);}});
      await client.query('COMMIT');
      return merge;
    }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
  }
  async undoMerge(id:string,userId:string){
    uuid(id);
    const client=await this.db.pool.connect();
    try{
      await client.query('BEGIN');
      const merge=(await client.query('SELECT * FROM card_merges WHERE id=$1 AND user_id=$2 FOR UPDATE',[id,userId])).rows[0];
      if(!merge||merge.undone_at||Date.now()-new Date(merge.created_at).getTime()>5*60*1000)fail('O prazo para desfazer a mesclagem terminou.',409);
      await undoCardMergeWithCardsPlugin(client,{mergeId:id,mergedCardId:String(merge.merged_card_id),sourceIds:merge.source_ids as string[]});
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
      await sortCardsWithCardsPlugin(client,id,mode as 'title'|'due'|'newest'|'oldest');
      await client.query('COMMIT');
      return {ok:true};
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  }
  async createCard(listId: string,userId: string,body: Payload,initialDescription?:string,options:{enqueueAutorun?:boolean}={}) {
    assertOrbitFields(body,orbitArchitecture.cardCreate);
    const title=value(body.title,'Título',300);
    if(initialDescription!==undefined){if(typeof initialDescription!=='string'||!initialDescription.trim()||initialDescription.length>20_000)fail('Descrição inicial inválida.',400);this.assertCardTextSafe(initialDescription)}
    const boardId=await this.listBoard(listId,userId);const kind=await this.classifyTitle(title,userId);const cardTypeId=kind.kind==='normal'&&body.card_type_id!==undefined?await this.cardTypes.resolveForCreate(boardId,userId,body.card_type_id):null;
    return (await this.createCards(listId,userId,[title],body.position,cardTypeId||undefined,initialDescription,options.enqueueAutorun!==false))[0];
  }
  private cardsCreateHost(): CardsCreateHost {
    return {
      assertTextSafe: text => this.assertCardTextSafe(text),
      resolveListBoard: (listId, userId) => this.listBoard(listId, userId),
      classifyTitle: (title, userId) => this.classifyTitle(title, userId),
      dueDateFromTitle,
      positionIndex,
      transaction: async operation => {
        const client = await this.db.pool.connect();
        try { await client.query('BEGIN'); const result = await operation(client as unknown as CardsHostTransaction); await client.query('COMMIT'); return result; }
        catch (error) { await client.query('ROLLBACK').catch(() => undefined); throw error; }
        finally { client.release(); }
      },
      applyDefaultLabels: async (client, boardId, cardIds) => {
        const project = (await client.query<{name:string}>('SELECT p.name FROM boards b JOIN ai_projects p ON p.id=b.ai_default_project_id WHERE b.id=$1', [boardId])).rows[0];
        if (!project || cardIds.length === 0) return;
        const existing = (await client.query<{id:string}>('SELECT id FROM labels WHERE board_id=$1 AND name=$2 LIMIT 1', [boardId, project.name])).rows[0];
        const labelId = existing?.id || (await client.query<{id:string}>('INSERT INTO labels(board_id,name,color) VALUES($1,$2,$3) RETURNING id', [boardId, project.name, 'green_dark'])).rows[0].id;
        await client.query('INSERT INTO card_labels(card_id,label_id) SELECT id,$2 FROM unnest($1::uuid[]) AS cards(id) ON CONFLICT DO NOTHING', [cardIds, labelId]);
      },
      afterCreated: async (boardId, userId, titles, cards, enqueueAutorun) => {
        await this.features.record(userId, boardId, null, 'card_created', titles.length === 1 ? `criou o cartão ${titles[0]}` : `criou ${titles.length} cartões na lista`);
        if (enqueueAutorun && String(orbitContextRuntime) === 'prod') for (const card of cards) await this.prompts.autorunCardRevision(card.id, userId, Number(card.card_revision)).catch(error => console.error('Não foi possível registrar o autorun do cartão criado.', error));
      },
    };
  }
  private async createCards(listId: string,userId: string,titles: string[],requestedPosition: unknown,cardTypeId?:string,initialDescription?:string,enqueueAutorun=true) {
    return createCardsWithCardsPlugin(this.cardsCreateHost(), listId, userId, titles, requestedPosition, cardTypeId, { initialDescription, enqueueAutorun });
  }

  async cardRevisions(id:string,userId:string){
    await this.cardBoard(id,userId);
    if(await this.db.one('SELECT 1 FROM vault_items WHERE card_id=$1',[id]))fail('Histórico indisponível para cartões no cofre.',409);
    return getCardRevisionsWithCardsPlugin(this.db,id);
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
      return updateMirrorCardWithCardsPlugin(this.db,{id,listId,position,expanded});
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
    const card=await updateCardWithCardsPlugin(this.db,{
      id,title,description,startDate,dueDate,reminderMinutes:reminder as number|null,recurrence,listId,position,kind,
      targetBoardId:special?special.targetBoardId:original.target_board_id,
      linkUrl:special?special.linkUrl:original.link_url,scheduleStart,scheduleEnd,scheduleAllDay,
      scheduleTimeZone,expectedRevision:expectedRevision===undefined?null:expectedRevision as number,restoreArchived:options.restoreArchived===true},{afterPersist:async card=>{
      const diff=getCardUpdateDiff({
        previousListId:String(original.list_id),nextListId:listId,title,
        titleProvided:body.title!==undefined,descriptionProvided:body.description!==undefined,
        dueDateProvided:body.due_date!==undefined,startDateProvided:body.start_date!==undefined,
        scheduleProvided:body.schedule!==undefined,scheduleStartProvided:body.schedule_start_at!==undefined,
        scheduleEndProvided:body.schedule_end_at!==undefined,scheduleAssigned,
        previousRevision:original.card_revision,nextRevision:card.card_revision,
      });
      if(diff.hasActivity){
        await this.features.record(userId,boardId,id,'card_updated',diff.action);
        await this.features.notifyAssignees(userId,boardId,id,'card_updated','Cartão atualizado',diff.action);
      }
      if(options.enqueueAutorun!==false&&String(orbitContextRuntime)==='prod'&&diff.shouldAutorun){
        await this.prompts.autorunCardRevision(id,userId,Number(card.card_revision)).catch(error=>console.error('Não foi possível registrar o autorun do cartão.',error));
      }
    }});
    if(!card)fail('O cartão mudou. Atualize antes de substituir a descrição.',409);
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
      if(!await deleteArchivedCardWithCardsPlugin(client,id)){await client.query('ROLLBACK');fail('Não é possível excluir um cartão enquanto houver uma execução ativa.',409);}
      await client.query('COMMIT');
      return {ok:true};
    }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error}
    finally{client.release()}
  }
  async cardDetails(id: string,userId: string) {
    await this.cardBoard(id,userId,true);
    return getCardDetailsWithCardsPlugin(this.db,{
      cardId:id,userId,
      enrichComments:async comments=>{
        if(!comments.length)return comments;
        const jobs=await this.db.query<{comment_id:string;status:string;error:string|null}>('SELECT comment_id,status,error FROM card_ai_comment_jobs WHERE comment_id=ANY($1::uuid[])',[comments.map(comment=>String(comment.id))]);
        const byId=new Map(jobs.map(job=>[job.comment_id,job]));
        return comments.map(comment=>{const job=byId.get(String(comment.id));return {...comment,ai_status:job?.status??null,ai_error:job?.error??null};});
      },
      listExternalResources:()=>this.db.query(`SELECT id,plugin_id,connection_id,resource_type,external_id,external_parent_id,url,etag,metadata,created_at,updated_at
        FROM external_resources WHERE owner_id=$2 AND orbit_entity_type='card' AND orbit_entity_id=$1 ORDER BY created_at`,[id,userId]),
    });
  }
  async comment(id: string,userId: string,body: Payload) {
    const boardId=await this.contentCard(id,userId);
    const text = value(body.body,'Comentário',5000);
    this.assertCardTextSafe(text);
    const execute = body.execute === true;
    if(body.attachments!==undefined&&(!Array.isArray(body.attachments)||body.attachments.length>10))fail('Anexos inválidos.');
    const promptSettings=execute ? await this.prompts.commentSettings(id,userId) : null;
    const preparedAttachments:CardsPreparedCommentAttachment[]=[];
    for(const attachment of (body.attachments||[]) as unknown[])preparedAttachments.push(await this.prepareCommentAttachment(userId,attachment));
    const {comment,fileAttachmentIds}=await insertCommentBundleWithCardsPlugin(this.db.pool,{cardId:id,userId,body:text,attachments:preparedAttachments});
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
    const attachment=await addCardAttachmentWithCardsPlugin<{id:string}>(this.db,{cardId:id,name,mimeType:mime,data});
    if(attachment)void this.backups?.syncAttachment(userId,'card',attachment.id).catch(error=>console.warn(`Attachment backup: ${(error as Error).message}`));
    await this.features.record(userId,boardId,id,'attachment',`anexou o arquivo ${name}`);
    return {id:attachment!.id,name,mime_type:mime,size_bytes:data.length};
  }
  async cardAttachmentContent(id:string,userId:string,response:Response){
    uuid(id);const row=await getCardAttachmentWithCardsPlugin<{card_id:string;kind:string;data:Buffer|null;mime_type:string|null;name:string}>(this.db,id);
    if(!row)fail('Anexo não encontrado.',404);const attachment=row!;await this.contentCard(attachment.card_id,userId);if(attachment.kind!=='file'||!attachment.data)fail('Arquivo indisponível.',404);
    const inlineImage=/^image\/(?:avif|gif|jpe?g|png|webp)$/.test(attachment.mime_type||'');response.setHeader('Content-Type',attachment.mime_type||'application/octet-stream');response.setHeader('Content-Length',attachment.data!.length);response.setHeader('X-Content-Type-Options','nosniff');response.setHeader('Content-Disposition',`${inlineImage?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent(attachment.name)}`);response.send(attachment.data!);
  }
  private async prepareCommentAttachment(userId:string,input:unknown):Promise<CardsPreparedCommentAttachment>{
    if(!input||typeof input!=='object')fail('Anexo inválido.');const body=input as Payload;
    const kind=value(body.kind,'Tipo',8);if(!['file','card','board'].includes(kind))fail('Tipo de anexo inválido.');
    const attachmentKind=kind as CardsPreparedCommentAttachment['kind'];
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
    const text=value(body.body,'Comentário',5000);this.assertCardTextSafe(text);const updated=await updateCommentWithCardsPlugin(this.db,id,text);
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
    await deleteCommentWithCardsPlugin(this.db,id,row.answer_comment_id as string|null|undefined); return {ok:true};
  }
  async commentAttachmentContent(id:string,userId:string,response:Response){
    uuid(id);const row=await getCommentAttachmentWithCardsPlugin<{card_id:string;kind:string;data:Buffer|null;mime_type:string|null;name:string}>(this.db,id);
    if(!row)fail('Anexo não encontrado.',404);await this.contentCard(row!.card_id,userId);if(row!.kind!=='file'||!row!.data)fail('Arquivo indisponível.',404);
    response.setHeader('Content-Type',row!.mime_type||'application/octet-stream');response.setHeader('Content-Length',row!.data!.length);response.setHeader('X-Content-Type-Options','nosniff');response.setHeader('Content-Disposition',`attachment; filename*=UTF-8''${encodeURIComponent(row!.name)}`);response.send(row!.data!);
  }
  async cardEmail(id:string,userId:string){await this.contentCard(id,userId);const domain=process.env.COMMENT_EMAIL_DOMAIN||'orbit.local';return {address:`card+${id}@${domain}`,enabled:Boolean(process.env.COMMENT_EMAIL_DOMAIN),instructions:'Configure your email provider to forward messages to the Orbita inbound endpoint.'};}
  async inboundComment(body:Payload,token:string|undefined){if(!process.env.EMAIL_INGEST_TOKEN||token!==process.env.EMAIL_INGEST_TOKEN)fail('Canal de e-mail não autorizado.',401);const cardId=uuid(value(body.card_id,'Cartão',36));const row=await getCardBoardIdWithCardsPlugin<{board_id:string}>(this.db,cardId);if(!row)fail('Cartão não encontrado.',404);const account=await this.db.one('SELECT id FROM users WHERE email=$1',[SINGLE_EMAIL]);const text=value(body.body,'Comentário',5000);this.assertCardTextSafe(text);const comment=await createCardCommentWithCardsPlugin(this.db,{cardId,userId:String(account!.id),body:text});await this.features.record(account!.id,row!.board_id,cardId,'email_comment','comentou por e-mail');return comment;}
  async createChecklist(id: string,userId: string,body: Payload) {
    const boardId=await this.contentCard(id,userId);
    const text = value(body.text,'Item',300);
    this.assertCardTextSafe(text);
    const dueDate=body.due_date?optionalDate(body.due_date):null;
    if (dueDate && Number.isNaN(dueDate.getTime())) fail('Data inválida.');
    const item=await createChecklistItemWithCardsPlugin(this.db,{cardId:id,text,dueDate});
    await this.features.record(userId,boardId,id,'checklist_created',`adicionou o item ${text}`);
    return item;
  }
  async updateChecklist(id: string,userId: string,body: Payload) {
    uuid(id);
    const row = await getChecklistItemCardIdWithCardsPlugin<{card_id:string}>(this.db,id);
    if (!row) return fail('Item não encontrado.',404);
    const boardId=await this.contentCard(row.card_id,userId);
    const dueDate=body.due_date===undefined?undefined:optionalDate(body.due_date);
    if (dueDate instanceof Date && Number.isNaN(dueDate.getTime())) fail('Data inválida.');
    const item=await updateChecklistItemWithCardsPlugin(this.db,{id,text:body.text===undefined?null:this.safeCardText(value(body.text,'Item',300)),
      completed:typeof body.completed==='boolean'?body.completed:null,setDueDate:dueDate!==undefined,dueDate:dueDate===undefined?null:dueDate});
    if (body.completed!==undefined) await this.features.record(userId,boardId,row.card_id,'checklist_updated',body.completed?'concluiu um item de checklist':'reabriu um item de checklist');
    return item;
  }
  async deleteChecklist(id: string,userId: string) {
    uuid(id); const row = await getChecklistItemCardIdWithCardsPlugin<{card_id:string}>(this.db,id);
    if (!row) return fail('Item não encontrado.',404); await this.contentCard(row.card_id,userId);
    await deleteChecklistItemWithCardsPlugin(this.db,id); return {ok:true};
  }

}

@Controller()
class ApiController {
  constructor(@Inject(Service) private service: Service,@Inject(PromptSessionsService) private prompts:PromptSessionsService,@Inject(PluginRegistry) private plugins:PluginRegistry,@Inject(Db) private db:Db,@Inject(AccessService) private access:AccessService,@Inject(BackupService) private backupService:BackupService,@Inject(QueueManagement) private queues:QueueManagement,@Inject(AuthLifecycle) private auth:AuthLifecycle,@Inject(SocialLoginService) private socialLogin:SocialLoginService,@Inject(RequestRateLimiter) private requestLimits:RequestRateLimiter,@Inject(CodexIdeService) private codexIde:CodexIdeService,@Inject(LabelsManagerService) private labels:LabelsManagerService,@Inject(CardExecutionService) private executions:CardExecutionService) {}
  private async forgeActor(actorId:string){const actor=await this.db.one<{email:string}>('SELECT email FROM users WHERE id=$1',[actorId]);if(!actor?.email)throw new HttpException('A identidade do usuário está indisponível para o Forge.',503);return {actorId,actorEmail:actor.email}}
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
      const current=await this.db.query<{id:string;revision:number;archived:boolean}>(`SELECT c.id,c.card_revision AS revision,(c.archived_at IS NOT NULL) AS archived FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id WHERE c.id=ANY($1::uuid[]) AND b.id=$2 AND b.project_environment_id=$3 AND b.closed_at IS NULL AND l.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[[...ids],prepared.boardId,prepared.environment.id]);
      if(current.length!==ids.size||current.some(row=>{const card=candidates.get(row.id);return !card||Number(row.revision)!==card.revision||row.archived}))throw new HttpException('O quadro ou uma revisão mudou durante a reconciliação. Nenhuma alteração foi aplicada.',409);
      for(const id of ids){const card=candidates.get(id)!;assertDevelopmentSnapshot(await readDevelopmentSnapshot(this.db,id),card.developmentSnapshot.revision,card.developmentSnapshot)}
    }catch(error){await this.db.query("UPDATE codex_reconciliation_runs SET status='failed',updated_at=now() WHERE id=$1 AND actor_id=$2",[reservation.id,actor]);throw error}
    const results:Array<{id:string;title:string;state:'changed'|'created'|'reconciled'|'archived'|'kept'|'failed';reason:string;href:string;version?:{from:number|null;to:number|null};facetVersion?:{facet:string;from:number;to:number};excerpt?:{before:string|null;after:string|null}}> = [];
    const changed=new Set<string>();
    const persistProgress=async(status:'applying'|'completed'|'partial'|'failed')=>{
      const result={environment:prepared.environment,boardId:prepared.boardId,boardTitle:prepared.boardTitle,summary:plan.summary,truncated:prepared.truncated,context:prepared.context,cards:results,reconciliationStatus:status,reconciliationId:reservation.id};
      await this.db.query('UPDATE codex_reconciliation_runs SET status=$3,result=$4::jsonb,updated_at=now() WHERE id=$1 AND actor_id=$2',[reservation.id,actor,status,JSON.stringify(result)]);
    };
    for(const raw of plan.changes){
      if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new HttpException('O Forge retornou uma mudança inválida.',502);
      const change=raw as Payload;
      if(change.type==='update_development'){
        const id=String(change.cardId),card=candidates.get(id);
        if(!card||changed.has(id))throw new HttpException('O Forge referenciou um cartão fora do contexto ou repetido.',502);
        const client=await this.db.pool.connect();let saved:{revision:number}|undefined;
        try{
          await client.query('BEGIN');
          const row=await client.query(`SELECT c.id,c.card_revision AS revision FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id WHERE c.id=$1 AND b.id=$2 AND b.project_environment_id=$3 AND b.closed_at IS NULL AND l.archived_at IS NULL AND c.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) FOR UPDATE OF c`,[id,prepared.boardId,prepared.environment.id]);
          if(row.rows.length!==1||Number(row.rows[0].revision)!==card.revision)throw new HttpException('O cartão mudou durante a conciliação.',409);
          if(!await this.access.boardPermission(prepared.boardId,actor,'boards.write'))throw new HttpException('A autorização do quadro mudou.',403);
          const snapshot=await readDevelopmentSnapshot(client,id);assertDevelopmentSnapshot(snapshot,Number(change.expectedDevelopmentRevision),card.developmentSnapshot);
          const merged={...snapshot.content,...change.patch as Record<string,unknown>};
          assertDevelopmentSnapshot({...snapshot,content:merged},snapshot.revision);
          saved=await writeForgeDevelopmentFacetInTransaction(client,id,actor,{content:merged,expected_revision:snapshot.revision,request_key:`forge-reconciliation:${reservation.id}:${id}`,run_id:reservation.id,source_hash:snapshot.content_hash,summary:String(change.reason)});
          await client.query('COMMIT');
        }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
        await this.labels.setCodexReconciliationState(prepared.boardId,id,actor,'changed');changed.add(id);
        results.push({id,title:card.title,state:'changed',reason:String(change.reason),href:`/board/${prepared.boardId}?card=${id}`,version:{from:card.revision,to:card.revision},facetVersion:{facet:'development',from:card.developmentSnapshot.revision,to:saved!.revision}});
        await persistProgress('applying');continue;
      }
      throw new HttpException('O plano contém operação não permitida: reconciliação altera somente a faceta Desenvolvimento.',502);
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
  @Get('plugins') pluginsCatalog(){const hidden=this.hiddenPluginIds();return {runtime:{id:orbitContextRuntime,core:coreVersion},plugins:this.plugins.catalog().filter(plugin=>!hidden.has(plugin.id))}}
  @Get('plugin-store/catalog') async pluginStoreCatalog(@Req() req:Request){const actorId=this.service.user(req);return callForgeCodex({...await this.forgeActor(actorId),operation:'plugin_catalog'})}
  @Post('plugin-store/demands') async createPluginStoreDemands(@Req() req:Request,@Body() body:Payload){
    const actorId=this.service.user(req);
    if(!body||Object.keys(body).some(key=>key!=='changes')||!Array.isArray(body.changes)||body.changes.length<1||body.changes.length>30)fail('Selecione até 30 demandas e seus projetos de destino.',400);
    const changes=body.changes as Payload[];
    if(changes.some(change=>!change||Object.keys(change).some(key=>!['pluginId','action','boardId'].includes(key))||typeof change.pluginId!=='string'||typeof change.boardId!=='string'||!['install','remove'].includes(String(change.action)))||new Set(changes.map(change=>`${change.boardId}:${change.pluginId}`)).size!==changes.length)fail('Lista de plugins inválida.',400);
    const catalog=await callForgeCodex({...await this.forgeActor(actorId),operation:'plugin_catalog'}) as {plugins?:Array<{id:string;name:string;version:string;description?:string;dependencies?:string[];parentPlugin?:string|null}>};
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
  @Patch('plugins/:id') async setPluginEnabled(@Req() req:Request,@Param('id') id:string,@Body() body:Payload){this.service.user(req);if(!this.plugins.isInstalled(id))return fail('O plugin não está instalado nesta instância.',404);if(typeof body.enabled!=='boolean')fail('Estado do plugin inválido.');const enabled=body.enabled as boolean;assertAiCodeDevelopmentPluginCanBeEnabled(orbitContextRuntime,id,enabled);try{this.plugins.getById(id)}catch(error){return fail((error as Error).message,404)}this.plugins.assertCanSetEnabled(id,enabled);if((REQUIRED_BOARD_VIEW_PLUGIN_IDS as readonly string[]).includes(id)&&!enabled){const client=await this.db.pool.connect();try{await client.query('BEGIN');await client.query("SELECT pg_advisory_xact_lock(hashtextextended('orbit.required-board-view',0))");const rows=await client.query<{plugin_id:string;enabled:boolean}>('SELECT plugin_id,enabled FROM plugin_settings WHERE plugin_id=ANY($1::text[])',[REQUIRED_BOARD_VIEW_PLUGIN_IDS]);const states=new Map(rows.rows.map(row=>[row.plugin_id,row.enabled]));if(!hasBoardViewAfterChange(states,id,enabled))fail('Mantenha ativo pelo menos um modo de quadro: Quadro visual ou Gestão estruturada.',409);await client.query('INSERT INTO plugin_settings(plugin_id,enabled) VALUES($1,$2) ON CONFLICT(plugin_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()',[id,enabled]);await client.query('COMMIT')}catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}}else await this.db.query('INSERT INTO plugin_settings(plugin_id,enabled) VALUES($1,$2) ON CONFLICT(plugin_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()',[id,enabled]);this.plugins.setEnabled(id,enabled);this.service.pluginsChanged(id);return {id,enabled}}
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
  @Get('account/mfa') accountMfa(@Req() req:Request){return this.service.accountMfaStatus(this.service.user(req))}
  @Post('account/mfa/challenge') async requestMfaChange(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body:Payload){
    const actor=this.service.user(req),policy=mfaRateLimits.challenge;
    const limit=await this.checkRequestLimit(policy.action,req,response,actor,policy.perIdentity,policy.perOrigin,policy.windowMs);
    if(!limit.allowed)throw new HttpException('Limite de solicitações atingido. Tente novamente mais tarde.',429);
    return this.service.requestMfaChange(actor,body);
  }
  @Post('account/mfa/confirm') async confirmMfaChange(@Req() req:Request,@Res({passthrough:true}) response:Response,@Body() body:Payload){
    const actor=this.service.user(req),policy=mfaRateLimits.confirmation;
    const limit=await this.checkRequestLimit(policy.action,req,response,actor,policy.perIdentity,policy.perOrigin,policy.windowMs);
    if(!limit.allowed)throw new HttpException('Limite de confirmações atingido. Tente novamente mais tarde.',429);
    return this.service.confirmMfaChange(actor,body);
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
  @Get('ai/models') aiModels(@Req() req:Request){return this.codexIde.modelsForAi(this.service.user(req));}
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

@Module({ imports:[AiPluginModule], providers: [{provide:'ORBIT_RUNTIME_ID',useValue:orbitContextRuntime},OperationalAgentService,EnvironmentOperations,CoreCompatibilityReport,PlatformHealthService,ReleaseOperationsService,RagMonitoringService,EnvironmentProvisioningService,SpiderOperationsService,VaultService,RecordCardsService,ExtensionRecords,DocumentScanner,MonitoringService,QueueManagement,...aiCardProviders,LabelsManagerService,CardLayoutsService,{provide:CARD_IMPACT_POLICY,useValue:cardImpactHostPolicy},CardDependenciesService,CardSuccessionService,{provide:EXECUTION_SNAPSHOT_CONTRIBUTORS,useFactory:(cards:CardDependenciesService)=>[cards.executionSnapshotContributor()],inject:[CardDependenciesService]},CardTypesService,BoardViewsService,AccessManagement,AccessService,AccessGuard,AuthLifecycle,MfaService,SocialLoginService,{provide:'AUTH_MAILER',useClass:SmtpAuthMailer},RequestRateLimiter,WorkspacesService,WorkspaceBrandingService,AlexaOrbitService,MetaWhatsAppAssistantService,AlexaSecurity,{provide:META_WHATSAPP_OPERATIONS,useFactory:(service:Service)=>({createCard:(list:string,owner:string,title:string)=>service.createCard(list,owner,{title}),updateCard:(card:string,owner:string,patch:Record<string,unknown>)=>service.updateCard(card,owner,patch)}),inject:[Service]},{provide:ORBIT_VOICE_OPERATIONS,useFactory:(service:Service)=>({createCard:(list:string,owner:string,title:string)=>service.createCard(list,owner,{title}),scheduleCard:(card:string,owner:string,schedule:unknown)=>service.updateCard(card,owner,{schedule})}),inject:[Service]},CloudflareTunnelPlugin, Db, OrbitKnowledgeRetentionService, FeaturesService, Service, CardExtensionsService, OrbitEvents, PromptSessionsService, ProjectRegistry, SecretVault, GoogleCredentials,GoogleDriveBackupPlugin,BackupService,PluginNotifications,WebhooksService, OrbitCardCalendarSource, GoogleCalendarPlugin, CalendarService, MailConnectionClient, GmailProvider, OutlookMailProvider, MailService, GitHubClient, GitPlugin, GitHubPlugin, DropboxClient, DropboxPlugin, MicrosoftGraphClient, MicrosoftGraphSubscriptionManager, OutlookCalendarPlugin, MicrosoftTeamsPlugin, PlannerPlugin,LocalCommandExecutor,SshCommandExecutor,DeliveryCredentialService,DeliveryGitService,DeliveryHandlers,DeliveryManagement,DeliveryRunner,
  {provide:BackupDestinationRegistry,useFactory:(drive:GoogleDriveBackupPlugin)=>{const registry=new BackupDestinationRegistry();registry.register(drive);return registry},inject:[GoogleDriveBackupPlugin]},
  {provide:CommandExecutorRegistry,useFactory:(local:LocalCommandExecutor,ssh:SshCommandExecutor)=>{const registry=new CommandExecutorRegistry();registry.register(local);registry.register(ssh);return registry},inject:[LocalCommandExecutor,SshCommandExecutor]},
  {provide:DeploymentStrategyRegistry,useFactory:()=>new DeploymentStrategyRegistry()},
  {provide:PromotionStrategyRegistry,useFactory:()=>new PromotionStrategyRegistry()},
  {provide:StepHandlerRegistry,useFactory:(handlers:DeliveryHandlers,deployments:DeploymentStrategyRegistry,promotions:PromotionStrategyRegistry)=>{const registry=new StepHandlerRegistry();handlers.register(registry,deployments,promotions);return registry},inject:[DeliveryHandlers,DeploymentStrategyRegistry,PromotionStrategyRegistry]},
  {provide:CalendarSourceRegistry,useFactory:(orbit:OrbitCardCalendarSource,google:GoogleCalendarPlugin,outlook:OutlookCalendarPlugin)=>{const registry=new CalendarSourceRegistry();registry.register(orbit);registry.register(google);registry.register(outlook);return registry;},inject:[OrbitCardCalendarSource,GoogleCalendarPlugin,OutlookCalendarPlugin]},
  {provide:MailProviderRegistry,useFactory:(gmail:GmailProvider,outlook:OutlookMailProvider)=>{const registry=new MailProviderRegistry();registry.register(gmail);registry.register(outlook);return registry;},inject:[GmailProvider,OutlookMailProvider]},
  {provide:PluginRegistry,useFactory:async(db:Db,ai:CodexAiService,google:GoogleCalendarPlugin,mail:MailService,github:GitHubPlugin,git:GitPlugin,dropbox:DropboxPlugin,outlook:OutlookCalendarPlugin,teams:MicrosoftTeamsPlugin,planner:PlannerPlugin,ssh:SshCommandExecutor,delivery:DeliveryRunner,deliveryGit:DeliveryGitService,backups:BackupService,cloudflare:CloudflareTunnelPlugin)=>{const registry=new PluginRegistry(orbitContextRuntime);registry.register(labelsPlugin);registry.register(notebooksPlugin);registry.register(settingsPlugin);registry.register(workspaceSettingsPlugin);registry.register(promptsPlugin);registry.register(aiPluginDefinition(ai));registry.register(workspacePromptPlugin);registry.register(cardsPlugin);registry.register(workspaceCardsPlugin);registry.register(codexIdePlugin);registry.register(softwareDevelopmentPlugin);registry.register(environmentManagementPlugin);registry.register(platformOperationsPlugin);registry.register(visualBoardPlugin);registry.register(structuredViewPlugin);registry.register(projectBoardsPlugin);registry.register(vaultPlugin);registry.register(processBoardPlugin);registry.register(recordCardsPlugin);registry.register(workspacesPlugin);registry.register(workspaceVaultPlugin);registry.register(workspaceBrandingPlugin);registry.register(webhooksPlugin);for(const plugin of [...genericPlugins,auditHistoryPlugin])registry.register(plugin);registry.register(alexaOrbitPluginDefinition);registry.setEnabled('alexa-orbit',false);registry.register(metaWhatsAppAssistantPlugin);registry.setEnabled('meta-whatsapp-assistant',false);registry.setInstalled('meta-whatsapp-assistant',false);registry.register(cloudflareTunnelPluginDefinition(cloudflare));registry.setEnabled('cloudflare-tunnel',false);registry.register(googleCalendarPluginDefinition(google));registry.register(googleDriveBackupPluginDefinition(backups));registry.register(mailPluginDefinition('gmail','Gmail',mail));registry.register(mailPluginDefinition('outlook_mail','Outlook Mail',mail));registry.register(githubPluginDefinition(github));registry.register(gitPluginDefinition(git,deliveryGit));registry.register(sshPluginDefinition(ssh));registry.register(deliveryPluginDefinition(delivery));registry.register(dropboxPluginDefinition(dropbox));registry.register(outlookCalendarPluginDefinition(outlook));registry.register(microsoftTeamsPluginDefinition(teams));registry.register(plannerPluginDefinition(planner));for(const state of await db.query<{plugin_id:string;enabled:boolean}>('SELECT plugin_id,enabled FROM plugin_settings')){try{registry.setEnabled(state.plugin_id,state.enabled)}catch{continue}}for(const row of await db.query<{plugin_id:string;installed:boolean}>('SELECT plugin_id,installed FROM plugin_installations')){try{registry.setInstalled(row.plugin_id,row.installed)}catch{continue}}backups.setVaultAvailability(()=>registry.isEnabled('vault'));ai.setAvailability(()=>registry.isEnabled('ai'));return registry;},inject:[Db,CodexAiService,GoogleCalendarPlugin,MailService,GitHubPlugin,GitPlugin,DropboxPlugin,OutlookCalendarPlugin,MicrosoftTeamsPlugin,PlannerPlugin,SshCommandExecutor,DeliveryRunner,DeliveryGitService,BackupService,CloudflareTunnelPlugin]}, CardExecutionService,CodexIdeService], controllers: [OperationalAgentHostController,LabelsManagerController,EnvironmentManagementController,SpiderOperationsProxyController,CodexIdeController,VaultController,RecordCardsController,ExtensionRecordsController,WebhooksController,AuditHistoryController,MonitoringController,ArchitectureObservabilityController,CardLayoutsController,CardDependenciesController,CardSuccessionController,CardImpactController,CardTypesController,BoardViewsController,AccessManagementController,AccessController,WorkspacesController,AlexaOrbitController,MetaWhatsAppAssistantController,CloudflareTunnelController, ApiController, EnvironmentSettingsController, FeaturesController, CardExtensionsController, CardExecutionController, CalendarController, GoogleCalendarController,GoogleDriveBackupController,GitController,DeliveryController, OutlookCalendarController, MailController, GitHubController, DropboxController, PlannerController,WorkspaceBrandingController,PublicWorkspaceBrandingController] })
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
    dispatch:async payload=>{
      if(payload.operation==='architecture_run_owner')return architectureRunOwner(app.get(Db),app.get(AccessService),payload);
      if(payload.operation==='observability_read'){
        const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        if(Object.keys(payload).some(key=>!['operation','actorEmail','cardId','runId','component','agent','model','hours'].includes(key))||
          typeof payload.actorEmail!=='string'||payload.actorEmail.length>320||
          ['cardId','runId'].some(key=>payload[key]!==undefined&&(typeof payload[key]!=='string'||!uuid.test(payload[key])))||
          payload.component!==undefined&&(typeof payload.component!=='string'||!isObservabilityComponent(payload.component))||
          ['agent','model'].some(key=>payload[key]!==undefined&&(typeof payload[key]!=='string'||payload[key].length>100||!(/^[\w.:/+-]+$/).test(payload[key])))||
          typeof payload.hours!=='number'||![1,24,168,720].includes(payload.hours))throw new HttpException('Solicitação inválida.',400);
        const access=app.get(AccessService),actor=await access.accountByEmail(payload.actorEmail);
        await access.require(actor.id,'monitoring.read');
        const snapshot=await workspaceNativeSnapshot(app.get(Db),{cardId:typeof payload.cardId==='string'?payload.cardId:undefined,runId:typeof payload.runId==='string'?payload.runId:undefined,component:typeof payload.component==='string'?payload.component:undefined,agent:typeof payload.agent==='string'?payload.agent:undefined,model:typeof payload.model==='string'?payload.model:undefined,hours:typeof payload.hours==='number'?payload.hours:720});
        return {schema:'orbit-observability-source/1',product:'workspace',...snapshot};
      }
      return app.get(CodexIdeService).authorizeWorkspaceRun(payload);
    },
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
  installLegacyCollectionBoardPolicy(app.get(Db),plugins,app.get(AccessService));
  app.use(projectBoardCreationAccess(plugins));
  app.get(RecordCardsService).install();
  app.get(FeaturesService).registerNotificationProvider(user=>app.get(RecordCardsService).reminders(user));
  app.get(FeaturesService).registerBoardLinkProvider((board,user)=>app.get(RecordCardsService).target(board,user));
  app.get(OrbitCardCalendarSource).registerSupplement((user,source,start,end)=>app.get(RecordCardsService).calendarItems(user,source,start,end));
  app.use(app.get(RecordCardsService).middleware());
  plugins.setAuthorizer((plugin,action,user)=>app.get(AccessService).authorizePluginAction(user,plugin,action));
  await app.get(AccessService).initializeDefaults();
  app.use((req:Request,res:Response,next:()=>void)=>{
    const path=req.path,route=resolveHostPluginRoute(plugins,path,{});
    if(!route.enabled)return res.status(409).json({message:route.message??'Este plugin ou uma dependência está desativado.'});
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
