import {type EditorialConditionsResolver} from './discovery-review-sources';
import type {DiscoveryReviewOrigin} from './discovery-review-repository';
import {type ContextQueryClient} from './context-manifest';
import {DiscoveryReviewApplicationError,type DiscoveryReviewHost} from './discovery-review-application';
import {discoveryIngestionReviewed} from './discovery-journal';
import {boardMembershipAllowsPermission} from '../access/board-membership';
import {discoveryEditorialPermissions} from '../access/editorial-permissions';
export type EditorialAccessService={
 editorialPermissions:(db:ContextQueryClient,user:string)=>Promise<string[]>;
 editorialScopeProvidersPresent:()=>boolean;
 editorialNativeScopeSupported?:()=>boolean;
};
/** Supplied only after host AccessService.authenticate, never parsed from client JSON. */
export type EditorialAuthenticatedIdentity={actorId:string;subjectId:string;simulated:boolean;sessionVersion:number};
function deny(code='review_forbidden',status=403):never{throw new DiscoveryReviewApplicationError(code,status)}
/** Personal mode preserves the original adapter. Native mode requires explicit provider
 * attestations and pins ordinary board and Group resource ACLs in the transaction. */
export function discoveryReviewAccessHost(access:EditorialAccessService,runtimeId:string,identity:EditorialAuthenticatedIdentity,sources?:EditorialConditionsResolver,scopeMode:'personal'|'native'='personal'){
 const actor={...identity};
 const assertLocalScopeBeforeCommit=():undefined=>{
  if(scopeMode==='native'?access.editorialNativeScopeSupported?.()!==true:access.editorialScopeProvidersPresent())deny('review_scope_adapter_unavailable',503);
 };
 const authorizeScope=async(db:ContextQueryClient,origin:DiscoveryReviewOrigin,permission:string,actor:EditorialAuthenticatedIdentity,sourceOwner=false)=>{
   if(actor.simulated||actor.actorId!==actor.subjectId)deny();
   assertLocalScopeBeforeCommit();
   // SHARE blocks DML including phantom grants/denials/membership insertions. Fixed order;
   // locks survive to COMMIT, no changes required in existing revocation writers.
   await db.query('LOCK TABLE users,access_roles,access_grants,access_groups,access_group_members,access_user_exceptions,access_permission_settings,boards,board_members,lists,cards,ai_projects,vault_items IN SHARE MODE');
   if(scopeMode==='native')await db.query('LOCK TABLE workspaces,workspace_members,workspace_resources,plugin_settings,record_card_links IN SHARE MODE');
   const query=async(sql:string,p:unknown[])=>{const r=await db.query(sql,p);return Array.isArray(r)?r:r.rows};
   const user=(await query('SELECT disabled,session_version,is_root FROM users WHERE id=$1',[actor.actorId]))[0];
   if(!user||user.disabled||!sourceOwner&&user.session_version!==actor.sessionVersion)deny('review_unauthenticated',401);
   const scope=(await query(`SELECT h.runtime_id,h.actor_id,h.project_id,h.card_id,h.workspace_id,b.id AS board_id,b.owner_id,b.closed_at,b.is_collection,b.workspace_id AS current_workspace,c.archived_at AS card_archived,l.archived_at AS list_archived,p.owner_id AS project_owner
    FROM discovery_journal_entries e JOIN discovery_journal_captures h ON h.id=e.capture_id
    JOIN cards c ON c.id=h.card_id JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN ai_projects p ON p.id=h.project_id
    WHERE e.id=$1 AND h.queue=$2 AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[origin.discoveryId,origin.queue]))[0];
   if(!scope||scope.runtime_id!==runtimeId||scope.workspace_id!==scope.current_workspace||scope.closed_at||scope.card_archived||scope.list_archived||scope.is_collection)deny();
   if(scopeMode==='native'){
    const native=(await query(`SELECT b.is_inbox,
     EXISTS(SELECT 1 FROM record_card_links r WHERE r.board_id=b.id OR r.card_id=$3) AS is_record,
     EXISTS(SELECT 1 FROM board_members m WHERE m.board_id=b.id AND m.user_id=$2) AS direct_member,
     (b.workspace_id IS NULL OR EXISTS(SELECT 1 FROM workspaces w WHERE w.id=b.workspace_id AND w.archived_at IS NULL
       AND NOT EXISTS(SELECT 1 FROM plugin_settings WHERE plugin_id='workspaces' AND NOT enabled))) AS group_enabled,
     EXISTS(SELECT 1 FROM workspace_members m WHERE m.workspace_id=b.workspace_id AND m.user_id=$2) AS group_member,
     EXISTS(SELECT 1 FROM workspace_resources r JOIN workspace_members m ON m.workspace_id=r.workspace_id AND m.user_id=$2
       WHERE r.workspace_id=b.workspace_id AND r.resource_type='projects' AND r.resource_id=$4) AS project_shared
     FROM boards b WHERE b.id=$1`,[scope.board_id,actor.actorId,scope.card_id,scope.project_id]))[0];
    if(!native||native.is_record||!native.group_enabled||scope.project_owner!==actor.actorId&&!native.project_shared)deny();
    if(!boardMembershipAllowsPermission({hasGlobalPermission:true,hasWorkspacePermission:Boolean(native.group_member),
     hasDirectBoardMembership:Boolean(native.direct_member),isWorkspaceBoard:scope.workspace_id!==null,workspacesEnabled:Boolean(native.group_enabled),
     isInbox:Boolean(native.is_inbox),isInboxOwner:scope.owner_id===actor.actorId}))deny();
   }else{
    if(scope.workspace_id!==null||scope.project_owner!==actor.actorId)deny();
    const member=scope.owner_id===actor.actorId||(await query('SELECT 1 FROM board_members WHERE board_id=$1 AND user_id=$2',[scope.board_id,actor.actorId])).length>0;
    if(!member)deny();
   }
   const granted=await access.editorialPermissions(db,actor.actorId);
   if(sourceOwner){
    if(scope.actor_id!==actor.actorId||scope.project_owner!==actor.actorId||!user.is_root&&(!granted.includes('boards.read')||!granted.includes('projects.read')))deny();
   }else if(!discoveryEditorialPermissions.includes(permission as typeof discoveryEditorialPermissions[number])||!granted.includes(permission)||!granted.includes('boards.read')||!granted.includes('projects.read'))deny();
   if(permission==='discovery_review.approve'&&scope.actor_id===actor.actorId)deny('review_separation_required');
   if(!sourceOwner)await db.query('INSERT INTO access_audit(actor_id,action,target,scope_type,scope_id) VALUES($1,$2,$3,$4,$5)',[actor.actorId,permission,origin.discoveryId,'project',scope.project_id]);
   return {discoveryId:origin.discoveryId,queue:origin.queue,runtimeId,projectId:String(scope.project_id)};
 };
 const authorizePermission=(db:ContextQueryClient,origin:DiscoveryReviewOrigin,permission:string)=>authorizeScope(db,origin,permission,actor);
 // The immutable capture supplies the source owner for an internal evidence check.
 // This principal has no session or editorial mutation authority.
 const authorizeSourceOwner=async(db:ContextQueryClient,origin:DiscoveryReviewOrigin,ownerId:string)=>{
  await authorizeScope(db,origin,'projects.read',{actorId:ownerId,subjectId:ownerId,simulated:false,sessionVersion:-1},true);
 };
 const host:DiscoveryReviewHost<void>&{authorizePermission:typeof authorizePermission;authorizeSourceOwner:typeof authorizeSourceOwner}={
  assertLocalScopeBeforeCommit,
  session:async()=>({...actor}),policy:async()=>null,
  ...(sources?{conditions:async(db:ContextQueryClient,origin:Parameters<NonNullable<DiscoveryReviewHost<void>['conditions']>>[1])=>{
   const result=await db.query('SELECT c.project_id,c.runtime_id FROM discovery_journal_entries e JOIN discovery_journal_captures c ON c.id=e.capture_id WHERE e.id=$1 AND c.queue=$2',[origin.discoveryId,origin.queue]);
   const row=(Array.isArray(result)?result:result.rows)[0];
   if(!row||row.runtime_id!==runtimeId)deny();
   return sources.resolve(db,{...origin,runtimeId,projectId:String(row.project_id)});
  }}:{}),
  publication:async(db,origin)=>{
   const result=await db.query("SELECT h.project_id,h.submission->>'artifactHash' AS artifact_hash FROM discovery_journal_entries e JOIN discovery_journal_captures h ON h.id=e.capture_id WHERE e.id=$1 AND h.queue=$2",[origin.discoveryId,origin.queue]);
   const row=(Array.isArray(result)?result:result.rows)[0];
   if(!row||!discoveryIngestionReviewed(String(row.project_id),String(row.artifact_hash)))deny('review_publication_privacy_unavailable',403);
  },
  authorizePermission,authorizeSourceOwner,
  authorize:async(principal,db,origin,operation,command)=>{
   if(principal.actorId!==actor.actorId||principal.subjectId!==actor.subjectId)deny();
   const permission=operation==='publish'?'discovery_review.publish':operation==='decide'?`discovery_review.${command?.action}`:`discovery_review.${principal.readKind??'current'}`;
   await authorizePermission(db,origin,permission);
  }
 };
 return host;
}
