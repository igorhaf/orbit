import {AccessRoutePolicy} from '../domain/access-route-policy';
import {accessId,accessText,actionPermissions,pluginPermissionDecision} from '../domain/access-engine-policy';
import {boardMembershipAllowsPermission} from '../access/board-membership';
import {evaluatePermissions} from '../access/privileges';
import type {AccessAccount,AccessAuthorityHost,AccessReject,AccessRequestContext,AccessStore,NativeEditorialScope} from '../ports/access-engine';

export class AccessAuthority extends AccessRoutePolicy {
 constructor(protected readonly store:AccessStore,private readonly context:AccessRequestContext,private readonly host:AccessAuthorityHost,protected readonly deny:AccessReject){super(host);}
 runRequest<T>(callback:()=>T){return this.context.run(callback)}
 private simulation(user:string){const simulation=this.context.current()?.profileSimulation;return simulation?.actor===user?simulation:null}
 simulatedProfile(user:string){return this.simulation(user)?.role}
 isProfileSimulation(user:string){return Boolean(this.simulation(user))}
 profileSimulationRoleId(user:string){return this.simulation(user)?.role.id}
 async activateProfileSimulation(actor:string,roleId:string){
  const context=this.context.current();if(!context)this.deny('Contexto da requisição indisponível.',500);
  const role=await this.store.role(roleId);
  if(!role)return this.deny(this.host.missingProfile.message,this.host.missingProfile.status);
  context!.profileSimulation={actor,role:{...role,permissions:Array.isArray(role.permissions)?role.permissions:[]}};
 }
 private recordPermissionProviders:Array<(user:string,plugin:string,kind:string,recordId:string,action:string)=>Promise<boolean|null>>=[];
 registerRecordPermissionProvider(provider:(user:string,plugin:string,kind:string,recordId:string,action:string)=>Promise<boolean|null>,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(provider,nativeScope);this.recordPermissionProviders.push(provider)}
 async authorizeRecord(user:string,plugin:string,kind:string,recordId:string,action:string):Promise<boolean|null>{
  for(const provider of this.recordPermissionProviders){const decision=await provider(user,plugin,kind,recordId,action);if(decision!==null)return decision}
  return null
 }
 private resourceAvailability:Array<(type:string)=>boolean>=[];
 registerResourceAvailability(provider:(type:string)=>boolean,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(provider,nativeScope);this.resourceAvailability.push(provider)}
 resourceAvailable(type:string){return this.resourceAvailability.every(provider=>provider(type))}

 private boardListProviders:Array<(user:string,status:string)=>Promise<Array<Record<string,unknown>&{id:string}>>>=[];
 private boardScopeProviders:Array<(board:string,user:string)=>Promise<Record<string,unknown>|null>>=[];
 registerBoardListProvider(provider:(user:string,status:string)=>Promise<Array<Record<string,unknown>&{id:string}>>,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(provider,nativeScope);this.boardListProviders.push(provider)}
 async additionalBoards(user:string,status:string){return (await Promise.all(this.boardListProviders.map(provider=>provider(user,status)))).flat()}
 registerBoardScopeProvider(provider:(board:string,user:string)=>Promise<Record<string,unknown>|null>,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(provider,nativeScope);this.boardScopeProviders.push(provider)}
 async boardScope(board:string,user:string){for(const provider of this.boardScopeProviders){const scope=await provider(board,user);if(scope)return scope}return null}

 private boardMemberProviders:Array<(board:string,user:string)=>Promise<Array<Record<string,unknown>>|null>>=[];
 registerBoardMembersProvider(provider:(board:string,user:string)=>Promise<Array<Record<string,unknown>>|null>,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(provider,nativeScope);this.boardMemberProviders.push(provider)}
 async boardMembers(board:string,user:string){for(const provider of this.boardMemberProviders){const members=await provider(board,user);if(members!==null)return members}return null}
 private boardAccessProviders:Array<(board:string,user:string,permission:string)=>Promise<boolean|null>>=[];
 private boardListingPolicies:Array<(board:string,user:string)=>Promise<boolean>>=[];
 registerBoardAccessProvider(provider:(board:string,user:string,permission:string)=>Promise<boolean|null>,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(provider,nativeScope);this.boardAccessProviders.push(provider)}
 registerBoardListingPolicy(policy:(board:string,user:string)=>Promise<boolean>,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(policy,nativeScope);this.boardListingPolicies.push(policy)}

 private boardPolicies:Array<(board:string,user:string,permission:string,snapshot?:{is_collection?:boolean})=>Promise<boolean>>=[];
 registerBoardPolicy(policy:(board:string,user:string,permission:string,snapshot?:{is_collection?:boolean})=>Promise<boolean>,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(policy,nativeScope);this.boardPolicies.push(policy)}
 async availableBoards<T extends {id:string;is_collection?:boolean}>(boards:T[],user:string){const allowed=await Promise.all(boards.map(async board=>(await Promise.all(this.boardPolicies.map(policy=>policy(board.id,user,'boards.read',board)))).every(Boolean)&& (await Promise.all(this.boardListingPolicies.map(policy=>policy(board.id,user)))).every(Boolean)));return boards.filter((_board,index)=>allowed[index])}

 private revokeListeners:Array<(user:string)=>void>=[];
 onRevoke(listener:(user:string)=>void){this.revokeListeners.push(listener)}
 revoke(user:string){for(const listener of this.revokeListeners)listener(user)}
 private resourceProviders:Array<{list:(user:string,type:string)=>Promise<string[]>;authorize:(user:string,type:string,key:string,write:boolean)=>Promise<boolean>}>=[];
 registerResources(provider:{list:(user:string,type:string)=>Promise<string[]>;authorize:(user:string,type:string,key:string,write:boolean)=>Promise<boolean>},nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(provider,nativeScope);this.resourceProviders.push(provider)}
 async sharedResources(user:string,type:string){return [...new Set((await Promise.all(this.resourceProviders.map(provider=>provider.list(user,type)))).flat())]}
 async sharedResource(user:string,type:string,key:string,write:boolean){for(const provider of this.resourceProviders)if(await provider.authorize(user,type,key,write))return true;return false}
 private memberships=new Map<string,(user:string,scope:string,permission:string)=>Promise<boolean>>();
 registerMembership(type:string,provider:(user:string,scope:string,permission:string)=>Promise<boolean>,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(provider,nativeScope);this.memberships.set(type,provider)}
 private scopes=new Map<string,(scope:string)=>Promise<boolean>>();
 registerScope(type:string,enabled:(scope:string)=>Promise<boolean>,nativeScope?:NativeEditorialScope){this.markNativeEditorialProvider(enabled,nativeScope);this.scopes.set(type,enabled)}
 routePolicyScopeTypes(){return [...this.scopes.keys()].sort();}
 async privilegeCatalog(){const states=await this.store.settings();const enabled=new Map(states.map(state=>[state.permission_id,state.enabled]));return Array.from(this.registeredPermissions.values()).map(p=>({...p,enabled:enabled.get(p.id)!==false}));}
 async authorizePluginAction(user:string,pluginId:string,actionId:string){
  const plugin=this.pluginDefinitions.get(pluginId),action=plugin?.actions?.find(item=>item.id===actionId);
  if(!action)return this.deny('Ação não registrada.',404);
  for(const permission of actionPermissions(plugin,action))await this.require(user,permission);
 }
 async pluginRequest(user:string,pluginId:string,mode:string,path:string){
  const account=await this.account(user);if(account.is_root&&!this.simulation(user))return true;
  const granted=await this.effectiveForAccount(account,user);
  if(mode==='manage')return granted.includes(`plugin.${pluginId}.manage`);
  const denied=await this.store.explicitDenied(user);
  return pluginPermissionDecision(this.pluginDefinitions.get(pluginId),pluginId,mode,path,granted,denied.map(row=>row.permission_id));
 }
 async account(user:string){
  const row=await this.store.account(user);if(!row||row.disabled)return this.deny('Sessão inválida ou conta suspensa.',401);
  return {...row,is_root:Boolean(row.is_root&&!this.simulation(user)),is_root_actor:Boolean(row.is_root)};
 }
 async accountByEmail(email:string){
  if(typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email))return this.deny('Identidade de serviço inválida.',401);
  const row=await this.store.accountByEmail(email);if(!row)return this.deny('Conta de serviço não encontrada.',401);
  return this.account(row.id);
 }
 async isRootForAuthorization(user:string){return Boolean((await this.account(user)).is_root&&!this.simulation(user));}
 async isRootBypass(user:string){return this.isRootForAuthorization(user);}
 async isRoot(user:string){return this.isRootForAuthorization(user);}
 async authenticate(token:string){
  const payload=this.host.verifySession(token),user=await this.account(accessId(payload.sub,this.deny));
  if(Number(payload.version||0)!==user.session_version)this.deny('Sessão revogada. Entre novamente.',401);
  return user;
 }
 grants(user:string,type='global',scope='*'){return this.store.grants(user,type,scope);}
 async isAdmin(user:string){const role=this.simulation(user)?.role;return role?['administrator','platform_admin'].includes(role.id):this.store.isAdmin(user);}
 async initializeDefaults(){
  const catalog=this.catalog(),read=catalog.filter(p=>!p.startsWith('discovery_review.')&&p.endsWith('.read')&&!p.startsWith('settings.'));
  if(catalog.includes('views.board.use'))read.push('views.board.use');
  await this.store.initializeDefaults(read,catalog.filter(p=>!p.startsWith('discovery_review.')));
 }
 private async effectiveForAccount(account:AccessAccount,user:string,type='global',scope='*',explicitOnly=false){
  const simulated=this.simulation(user)?.role;
  if(account.is_root&&!simulated&&!explicitOnly)return ['*'];
  if(simulated)return evaluatePermissions(false,simulated.permissions,[],[],(await this.store.disabled()).map(row=>row.permission_id),this.catalog());
  return this.effectiveFromStore(this.store,user,type,scope);
 }
 private async effectiveFromStore(store:AccessStore,user:string,type:string,scope:string){
  const roles=await store.grants(user,type==='global'?'global':type,type==='global'?'*':scope,type!=='global');
  const grouped=await store.groups(user),exceptions=await store.exceptions(user),disabled=await store.disabled();
  return evaluatePermissions(false,roles.flatMap(r=>r.permissions),grouped.flatMap(g=>g.permissions),exceptions,disabled.map(p=>p.permission_id),this.catalog());
 }
 async effective(user:string,type='global',scope='*',explicitOnly=false){return this.effectiveForAccount(await this.account(user),user,type,scope,explicitOnly);}
 /** Transaction-scoped editorial authorization reads the same grants and exceptions without ROOT bypass. */
 protected async editorialPermissionsFromStore(store:AccessStore,user:string){
  if(this.simulation(user))this.deny();
  const row=await store.account(user);if(!row||row.disabled)return this.deny('Sessão inválida ou conta suspensa.',401);
  return this.effectiveFromStore(store,user,'global','*');
 }
 /** Explicit attestation by a base plugin that its provider is either covered by
  * the native board/Group SQL checks or irrelevant to an ordinary board and project.
  * An unrecognized resource policy must still fail closed in the editorial host. */
 private readonly nativeEditorialProviders=new WeakSet<object>();
 private markNativeEditorialProvider(provider:object,scope?:NativeEditorialScope){if(scope==='native-editorial-scope')this.nativeEditorialProviders.add(provider)}
 editorialNativeScopeSupported(){
  const providers=[...this.boardPolicies,...this.boardAccessProviders,...this.scopes.values(),...this.memberships.values(),
   ...this.recordPermissionProviders,...this.resourceAvailability,...this.resourceProviders,...this.boardListProviders,
   ...this.boardScopeProviders,...this.boardMemberProviders,...this.boardListingPolicies];
  return this.scopes.has('workspace')&&this.memberships.has('workspace')&&this.resourceProviders.length>0&&
   providers.every(provider=>this.nativeEditorialProviders.has(provider));
 }
 editorialScopeProvidersPresent(){return this.boardPolicies.length>0||this.boardAccessProviders.length>0||this.scopes.size>0||this.memberships.size>0||this.recordPermissionProviders.length>0||this.resourceAvailability.length>0||this.resourceProviders.length>0||this.boardListProviders.length>0||this.boardScopeProviders.length>0||this.boardMemberProviders.length>0||this.boardListingPolicies.length>0}
 editorialProviderInventory(){
  return [
   {family:'scope',count:this.scopes.size,ids:[...this.scopes.keys()]},
   {family:'membership',count:this.memberships.size,ids:[...this.memberships.keys()]},
   {family:'board_policy',count:this.boardPolicies.length},
   {family:'board_access',count:this.boardAccessProviders.length},
   {family:'board_list',count:this.boardListProviders.length},
   {family:'board_scope',count:this.boardScopeProviders.length},
   {family:'board_members',count:this.boardMemberProviders.length},
   {family:'board_listing_policy',count:this.boardListingPolicies.length},
   {family:'record_permission',count:this.recordPermissionProviders.length},
   {family:'resource_availability',count:this.resourceAvailability.length},
   {family:'resources',count:this.resourceProviders.length},
  ];
 }
 async has(user:string,permission:string,type='global',scope='*'){
  if(permission.startsWith('discovery_review.'))return type==='global'&&!this.simulation(user)&&(await this.effective(user,'global','*',true)).includes(permission);
  const account=await this.account(user);
  if(account.is_root&&!this.simulation(user))return true;
  return this.hasForAccount(account,user,permission,type,scope);
 }
 private async hasForAccount(account:AccessAccount,user:string,permission:string,type='global',scope='*'){
  if(!(await this.effectiveForAccount(account,user,type,scope)).includes(permission))return false;
  if(type==='global')return true;
  const provider=this.scopes.get(type),membership=this.memberships.get(type);
  return Boolean(provider&&await provider(scope)&&membership&&await membership(user,scope,permission));
 }
 async hasScoped(user:string,permission:string,type:string,scope:string){
  if(permission.startsWith('discovery_review.')||this.simulation(user))return false;
  const account=await this.account(user);if(account.is_root&&!this.simulation(user))return true;
  const provider=this.scopes.get(type),membership=this.memberships.get(type);
  if(!provider||!membership||!await provider(scope))return false;
  const roles=await this.grants(user,type,scope);
  const [denials,disabled]=await Promise.all([this.store.explicitDenied(user,permission),this.store.disabled(permission)]);
  if(denials.length||disabled.length||!roles.some(role=>role.permissions.includes(permission)))return false;
  return membership(user,scope,permission);
 }
 async require(user:string,permission:string,type='global',scope='*'){
  if(!await this.has(user,permission,type,scope)){await this.audit(user,'access.denied',permission,type==='global'?undefined:{type,id:scope});this.deny();}
 }
 async requireScoped(user:string,permission:string,type:string,scope:string){
  if(!await this.hasScoped(user,permission,type,scope)){await this.audit(user,'access.denied',permission,{type,id:scope});this.deny();}
 }
 async boardPermission(board:string,user:string,permission='boards.read'){
  for(const provider of this.boardAccessProviders){const allowed=await provider(board,user,permission);if(allowed!==null)return allowed;}
  for(const policy of this.boardPolicies)if(!await policy(board,user,permission))return false;
  const account=await this.account(user);if(account.is_root&&!this.simulation(user))return true;
  if(!await this.has(user,permission))return false;
  const row=await this.store.boardMembership(board,user);if(!row)return false;
  const workspacePermission=row.workspace_id?await this.has(user,permission,'workspace',String(row.workspace_id)):false;
  return boardMembershipAllowsPermission({hasGlobalPermission:true,hasWorkspacePermission:workspacePermission,hasDirectBoardMembership:Boolean(row.role),isWorkspaceBoard:Boolean(row.workspace_id),workspacesEnabled:Boolean(row.workspaces_enabled),isInbox:Boolean(row.is_inbox),isInboxOwner:String(row.owner_id)===user});
 }
 private demoContext(profile:{id:string;name:string;permissions:string[]},effective:readonly string[]){return this.host.demo(profile,effective,[...this.pluginDefinitions.values()].filter(plugin=>this.simulationPluginIsEnabled(plugin.id)))}
 async simulationContext(actor:string){const profile=this.simulation(actor)?.role;return profile?this.demoContext(profile,await this.effective(actor)):null}
 async me(user:string){const simulation=this.simulation(user)?.role,account=await this.account(user);if(simulation){const effective=await this.effective(user),demo=this.demoContext(simulation,effective);return {id:demo.persona.id,name:demo.persona.name,email:demo.persona.email,is_root:false,is_root_actor:true,roles:[{role_id:simulation.id,name:simulation.name,permissions:effective}],permissions:effective,is_admin:['administrator','platform_admin'].includes(simulation.id),profile_simulation:{role_id:simulation.id,role_name:simulation.name},is_demo:true}}return {...account,is_root:Boolean(account.is_root),is_root_actor:Boolean(account.is_root),roles:await this.grants(user),permissions:await this.effective(user),is_admin:await this.isAdmin(user),profile_simulation:null}}
 async simulationRoles(actor:string){if(!(await this.account(actor)).is_root_actor)this.deny();const profile=this.simulation(actor)?.role,roles=await this.roles(),disabled=await this.store.disabled();const contextFor=(role:{id:string;name:string;permissions:string[]})=>this.demoContext(role,evaluatePermissions(false,role.permissions||[],[],[],disabled.map(p=>p.permission_id),this.catalog()));return {roles:roles.map(role=>({...role,demo_context:contextFor(role)})),active:profile?.id||null,context:profile?contextFor(profile):null}}
 async recordSimulation(actor:string){if(!(await this.account(actor)).is_root_actor)this.deny();const profile=this.simulation(actor)?.role;await this.audit(actor,profile?'root.profile_simulation.started':'root.profile_simulation.returned',profile?.id);return {ok:true,active:profile?.id||null}}

 async audit(actor:string,action:string,target?:string,scope?:{type:string;id:string}){
  await this.store.audit(actor,action,target||null,scope?{type:accessText(scope.type,80,this.deny),id:accessId(scope.id,this.deny)}:null);
 }
 roles(){return this.store.roles();}
 private async assertScope(type:string,scope:string){
  const provider=this.scopes.get(type);if(!provider)this.deny('Tipo de escopo não registrado.',404);
  if(!await provider!(scope))this.deny('Escopo inexistente ou indisponível.',404);
 }
 async scopedAssignments(actor:string,type:string,scope:string){
  await this.require(actor,'access.manage');type=accessText(type,80,this.deny);scope=accessText(scope,120,this.deny);
  await this.assertScope(type,scope);return this.store.scopedAssignments(type,scope);
 }
 private async assertTarget(user:string){
  const target=await this.store.target(user);
  if(!target)return this.deny('Usuário não encontrado.',404);
  if(target.is_root)this.deny('A conta ROOT é protegida.');
 }
 async assignScopedRoles(actor:string,user:string,type:string,scope:string,values:unknown){
  await this.require(actor,'access.manage');user=accessId(user,this.deny);type=accessText(type,80,this.deny);
  await this.assertScope(type,scope);await this.assertTarget(user);const roles=await this.validateRoles(actor,values);
  // Validate the audit scope before changing persistent grants.
  const scopeId=accessId(scope,this.deny);
  await this.store.assignScopedRoles(actor,user,type,scopeId,roles);this.revoke(user);return {ok:true,roles};
 }
 users(){return this.store.users();}
 async validateRoles(actor:string,values:unknown){
  if(!Array.isArray(values)||values.some(v=>typeof v!=='string')||values.length>20)return this.deny('Perfis inválidos.',400);
  const roles=await this.roles(),selected=roles.filter(role=>values.includes(role.id));
  if(selected.length!==new Set(values).size)this.deny('Perfil inexistente.',400);
  const me=await this.me(actor);
  if(!await this.isRootForAuthorization(actor)&&!me.is_admin&&selected.some(role=>role.permissions.some(p=>!me.permissions.includes(p))))this.deny('Não é permitido delegar permissões que você não possui.');
  return [...new Set(values)] as string[];
 }
 async createUser(actor:string,body:Record<string,unknown>){
  await this.require(actor,'access.manage');
  if(Object.keys(body).some(key=>!['name','email','password','roles'].includes(key)))this.deny('Campo de usuário inválido.',400);
  const name=accessText(body.name,120,this.deny),email=accessText(body.email,255,this.deny).toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))this.deny('E-mail inválido.',400);
  const password=accessText(body.password,200,this.deny);
  if(password.length<12)this.deny('Use uma senha com pelo menos 12 caracteres.',400);
  const roles=await this.validateRoles(actor,body.roles===undefined?['user']:body.roles);
  try{return await this.store.createUser(actor,name,email,await this.host.hashPassword(password),roles);}
  catch(error){if(this.store.isEmailConflict(error))this.deny('E-mail já cadastrado.',409);throw error;}
 }
 async updateUser(actor:string,user:string,body:Record<string,unknown>){
  await this.require(actor,'access.manage');accessId(user,this.deny);
  if(Object.keys(body).some(key=>!['name','disabled','roles','password'].includes(key)))this.deny('Campo de usuário inválido.',400);
  await this.assertTarget(user);
  const name=body.name===undefined?null:accessText(body.name,300,this.deny);
  if(body.disabled!==undefined&&typeof body.disabled!=='boolean')return this.deny('Estado inválido.',400);
  const roles=body.roles===undefined?null:await this.validateRoles(actor,body.roles);
  const password=body.password===undefined?null:accessText(body.password,200,this.deny);
  if(password&&password.length<12)this.deny('Use uma senha com pelo menos 12 caracteres.',400);
  await this.store.updateUser(actor,user,{name,disabled:body.disabled??null,passwordHash:password?await this.host.hashPassword(password):null,roles});
  this.revoke(user);return {ok:true};
 }
 async saveRole(actor:string,role:string,body:Record<string,unknown>){
  await this.require(actor,'access.manage');
  if(!/^[a-z][a-z0-9_-]{1,60}$/.test(role))this.deny('Identificador inválido.',400);
  const name=accessText(body.name,120,this.deny);
  if(!Array.isArray(body.permissions)||body.permissions.some(p=>typeof p!=='string'||!this.catalog().includes(p)))return this.deny('Permissões inválidas.',400);
  if(!await this.isRootForAuthorization(actor)&&!await this.isAdmin(actor)){for(const p of body.permissions)await this.require(actor,p);}
  const changed=await this.store.saveRole(actor,role,name,[...new Set(body.permissions)] as string[]);
  for(const user of changed)this.revoke(user.id);return {ok:true};
 }
}
