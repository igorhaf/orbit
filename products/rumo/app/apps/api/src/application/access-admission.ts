import type {AccessAdmissionHost,AccessAdmissionRequest,AccessReject,AccessResourceStore} from '../ports/access-engine';
import type {AccessAuthority} from './access-engine';
import {accessId,accessText} from '../domain/access-engine-policy';

export class AccessAdmission {
 constructor(private readonly access:AccessAuthority,private readonly resources:AccessResourceStore,private readonly host:AccessAdmissionHost,private readonly deny:AccessReject){}
 async canActivate(req:AccessAdmissionRequest){const path=req.path;if(req.headers['x-orbit-inventory-signature']!==undefined){if(this.host.verifyInventory(req))return true;this.deny('Credencial de inventário inválida ou indisponível.',401);}if(this.host.authorizeServiceRequest?.(req))return true;if(this.access.integrationRouteUnavailable(path))this.deny('Esta integração não está instalada neste ambiente.',404);
  const simulationReadPaths=['/auth/me','/plugins','/access/me','/access/profile-simulation','/access/profile-simulation-roles','/access/profile-simulation/context',...this.host.additionalSimulationReadPaths];
  const simulationRead=req.method==='GET'&&simulationReadPaths.includes(path);
  const simulationWrite=req.method==='POST'&&path==='/access/profile-simulation';
  if(req.headers['x-orbit-profile-simulation']!==undefined&&!simulationRead&&!simulationWrite)this.deny('A simulação de perfil não pode acessar esta rota.',409);
  if(this.access.publicRoute(path,req.method))return true;
  const token=typeof req.headers.authorization==='string'?req.headers.authorization.replace(/^Bearer /i,''):undefined;if(!token)this.deny('Faça login para continuar.',401);const account=await this.access.authenticate(token!);req.orbitActor=account.id;req.orbitUser=account.id;req.orbitSessionVersion=account.session_version;
  const requestedProfile=req.headers['x-orbit-profile-simulation'],as=req.headers['x-orbit-act-as'];
  if(as!==undefined&&requestedProfile!==undefined)this.deny('Não combine x-orbit-act-as com simulação de perfil.',400);
  if(as){if(!account.is_root||typeof as!=='string'||this.access.simulatedProfile(account.id))this.deny();await this.access.account(accessId(as,this.deny));req.orbitUser=as;await this.access.audit(account.id,'root.act-as',as)}
  if(path===this.host.rootOnlySimulationRolesPath){if(!account.is_root)this.deny();return true}
  if(requestedProfile!==undefined){
   if(!account.is_root||typeof requestedProfile!=='string')this.deny(this.host.invalidProfileMessage);
   const roleId=this.host.profileHeaderPattern?requestedProfile as string:accessText(requestedProfile,60,this.deny);
   if(this.host.profileHeaderPattern&&!this.host.profileHeaderPattern.test(roleId))this.deny(this.host.invalidProfileMessage);
   try{await this.access.activateProfileSimulation(account.id,roleId)}catch(error){
    if(!this.host.recoverMissingProfile(path,error))throw error;
   }
  }
  const simulated=this.access.isProfileSimulation(account.id);
  if(simulated){
   const profile=this.access.simulatedProfile(account.id)!;req.orbitUser=this.host.simulatedSubjectId(profile.id);
   if(req.method==='GET'&&path==='/auth/me'){req.orbitDemoUser=await this.access.me(account.id);return true}
   if(simulationRead||simulationWrite)return true;
   this.deny('O contexto demonstrativo é somente leitura e esta rota ainda não oferece dados isolados.',409);
  }
  const resource=this.access.resourceRoute(path);
  if(resource){const copying=path.endsWith('/copy-to-card'),reading=['GET','HEAD'].includes(req.method)||copying;const kind=resource[1],key=accessId(resource[2],this.deny);const row=await this.resources.owner(kind,key);if(!row)this.deny('Recurso não encontrado.',404);if(!account.is_root||simulated){await this.access.require(account.id,kind+'.'+(reading?'read':'write'));if(!reading)await this.access.require(account.id,kind+'.read');if(row.owner_id!==account.id&&!await this.access.sharedResource(account.id,kind,key,!reading))this.deny('Este recurso não está compartilhado com você.')}if(row.owner_id!==account.id)await this.access.audit(account.id,'shared.resource.request',req.method+' '+path);req.orbitUser=row.owner_id;
   if((!account.is_root||simulated)&&path.endsWith('/restore-card')){await this.access.require(account.id,'boards.write');const target=await this.resources.restoredBoard(key);if(!target||!await this.access.boardPermission(target.board_id,account.id,'boards.write'))this.deny()}
   if((!account.is_root||simulated)&&resource[1]==='projects'&&req.body?.local_path!==undefined)await this.access.require(account.id,'projects.filesystem');
   if((!account.is_root||simulated)&&path.endsWith('/copy-to-card')){await this.access.require(account.id,'boards.write');const target=await this.resources.listBoard(accessId(req.body?.list_id,this.deny));if(!target||!await this.access.boardPermission(target.board_id,account.id,'boards.write'))this.deny()}
  }
  if(account.is_root&&!simulated){if(!['GET','HEAD'].includes(req.method))await this.access.audit(account.id,'root.request.attempt',req.method+' '+path);return true}
  const permission=this.access.effectiveRoutePermission(path,req.method,resource);if(!permission)return true;
  if(permission.startsWith('boards.')){
   await this.access.require(account.id,permission);
   for(const extra of this.access.boardRoutePermissions(path,req.method))await this.access.require(account.id,extra);
   const match=path.match(/^\/([^/]+)\/([0-9a-f-]{36})(?:\/|$)/i);let board:string|undefined;
   if(match){const [ ,kind,key]=match;accessId(key,this.deny);if(kind==='boards')board=key;else{
    board=(await this.resources.relatedBoard(kind,key))?.board_id;
   }}
   if(board){if(!await this.access.boardPermission(board,account.id,permission))this.deny();if(permission==='boards.write'){
    if(typeof req.body?.list_id==='string'){const destination=await this.resources.listBoard(accessId(req.body?.list_id,this.deny));if(!destination||!await this.access.boardPermission(destination.board_id,account.id,'boards.write'))this.deny()}
    if(typeof req.body?.board_id==='string'&&!await this.access.boardPermission(accessId(req.body.board_id,this.deny),account.id,'boards.write'))this.deny();
   }return true}
   if(path==='/boards'&&req.method==='GET')return true;
   if(path==='/boards'&&req.method==='POST'&&typeof req.body?.workspace_id==='string'){await this.access.require(account.id,'boards.write','workspace',accessId(req.body.workspace_id,this.deny));return true}
   if(['/cards/copy','/cards/move','/cards/merge','/favorites/reorder'].includes(path))return true;
   return this.deny();
  }
  const pluginPermission=permission.match(/^plugin\.(.+)\.(read|write|manage)$/);if(pluginPermission){if(!await this.access.pluginRequest(account.id,pluginPermission[1],pluginPermission[2],path))this.deny()}else await this.access.require(account.id,permission);if(path.startsWith('/search'))await this.access.require(account.id,'boards.read');return true;
 }
}

