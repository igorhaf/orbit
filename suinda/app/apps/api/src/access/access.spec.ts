import 'reflect-metadata';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import jwt from 'jsonwebtoken';
import {AccessController,AccessGuard,AccessService,allowed,routePermission} from './access';
import {evaluatePermissions} from './privileges';
import type {Db} from '../db';
import {workspacesPlugin} from '../workspaces/workspaces.plugin';
import type {PluginDefinition} from '../plugins/contract';
import {aiPlugin} from '../plugins/ai/ai.plugin';
import {workspaceBrandingPlugin} from '../workspaces/workspace-branding';

const root='00000000-0000-4000-8000-000000000001',reader='00000000-0000-4000-8000-000000000002';
function fixture(){let disabled=false,version=0,enabled=true;const db={async one(sql:string,args:unknown[]){if(sql.includes('FROM users'))return {id:args[0],is_root:args[0]===root,disabled,session_version:version};if(sql.includes('FROM workspace_members'))return {user_id:reader};if(sql.includes('FROM boards'))return {workspace_id:'workspace-a',role:'owner',workspaces_enabled:enabled};return null},async query(sql:string,args:unknown[]=[]){if(sql.includes('FROM access_grants')&&sql.includes('scope_type=$2')){const global=[{role_id:'reader',name:'Leitor',permissions:['boards.read']}];return args[1]==='process'&&args[2]==='process-a'?[...global,{role_id:'reviewer',name:'Revisora',permissions:['sample.process.review']}]:global}return sql.includes('FROM access_grants')?[{role_id:'reader',name:'Leitor',permissions:['boards.read']}]:[]}} as unknown as Db;const access=new AccessService(db);access.registerScope('workspace',async()=>enabled);access.registerMembership('workspace',async()=>true);access.registerScope('process',async(scope)=>scope==='process-a');access.registerMembership('process',async(_user,scope)=>scope==='process-a');return {access,suspend(){disabled=true},revoke(){version++},disablePlugin(){enabled=false}}}

test('request-scoped permission providers apply only inside the matching request context', async () => {
 const {access}=fixture();access.registerRequestPermissionProvider(async(_user,permission,type,scope,request)=>permission==='sample.academic.manage'&&type==='workspace'&&scope==='workspace-a'&&request.path==='/extensions/suinda-learning/courses/course-a'?true:null);
 assert.equal(await access.has(reader,'sample.academic.manage','workspace','workspace-a'),false);
 assert.equal(await access.runWithRequestContext({path:'/extensions/suinda-learning/courses/course-a',method:'PUT'},()=>access.has(reader,'sample.academic.manage','workspace','workspace-a')),true);
 assert.equal(await access.runWithRequestContext({path:'/extensions/suinda-learning/workspaces/workspace-a/courses',method:'GET'},()=>access.has(reader,'sample.academic.manage','workspace','workspace-a')),false);
 const expired={path:'/extensions/suinda-learning/courses/course-a',method:'PUT',active:false};
 assert.equal(await access.runWithRequestContext(expired,()=>access.has(reader,'sample.academic.manage','workspace','workspace-a')),false);
});

test('request-scoped grants cannot override a denied or disabled permission', async () => {
 const db={async one(sql:string,args:unknown[]=[]){return sql.includes('FROM users')?{id:args[0],is_root:false,disabled:false,session_version:0}:null},async query(sql:string,args:unknown[]=[]){if(sql.includes('access_user_exceptions')&&args[1]==='sample.academic.manage')return [{permission_id:args[1]}];if(sql.includes('access_permission_settings')&&args[0]==='sample.academic.write')return [{permission_id:args[0]}];return []}} as unknown as Db;
 const access=new AccessService(db);access.registerPermissions(['sample.academic.manage','sample.academic.write']);access.registerRequestPermissionProvider(async()=>true);
 const denied={path:'/extensions/suinda-learning/courses/course-a',method:'PUT'};
 assert.equal(await access.runWithRequestContext(denied,()=>access.has(reader,'sample.academic.manage','workspace','workspace-a')),false);
 assert.equal(await access.runWithRequestContext(denied,()=>access.has(reader,'sample.academic.write','workspace','workspace-a')),false);
});

test('ROOT bypasses existing and future capabilities and absent scope providers',async()=>{const {access}=fixture();assert.ok(allowed(true,[],'future.plugin.admin'));assert.ok(await access.has(root,'future.plugin.admin','uninstalled','unknown'));assert.ok(await access.boardPermission('board',root,'boards.write'))});
test('ROOT profile simulation scopes permissions to the selected role without changing actor or session',async()=>{
 const db={async one(sql:string,args:unknown[]=[]){if(sql.includes('FROM users'))return {id:args[0],is_root:args[0]===root,disabled:false,session_version:7};if(sql.includes('FROM access_roles'))return {id:'reviewer',name:'Revisora',permissions:['boards.read']};return null},async query(sql:string){if(sql.includes('SELECT * FROM access_roles'))return [{id:'reviewer',name:'Revisora',permissions:['boards.read']}];if(sql.includes('access_permission_settings'))return [];return []}} as unknown as Db;
 const access=new AccessService(db);
 const result=await access.runWithRequestContext({path:'/boards',method:'GET'},async()=>{
  const selected=await access.simulateProfile(root,'reviewer');
  assert.equal(selected.id,'reviewer');
  const account=await access.account(root);
  assert.equal(account.id,root);
  assert.equal(account.session_version,7);
  assert.equal(account.is_root,false);
  assert.equal(account.is_root_actor,true);
  assert.equal(await access.isRoot(root),false);
  assert.equal(await access.has(root,'boards.read'),true);
  assert.equal(await access.has(root,'access.manage'),false);
  const availableProfiles=await access.simulationRoles(root);
  assert.equal(availableProfiles[0].demo_context.mode,'read_only_demo');
  assert.equal(availableProfiles[0].demo_context.role.id,'reviewer');
  assert.ok(availableProfiles[0].demo_context.records.every(record=>record.is_demo));
  const me=await access.me(root);
  assert.deepEqual(me.roles.map(role=>role.role_id),['reviewer']);
  assert.equal(me.is_root,false);
  assert.equal(me.is_root_actor,true);
  assert.deepEqual(me.permissions,['boards.read']);
  return access.currentProfileSimulation()?.actor;
 });
 assert.equal(result,root);
 assert.equal(await access.isRoot(root),true);
 assert.equal(await access.has(root,'access.manage'),true);
});
test('concurrent ROOT profile simulations stay isolated per request',async()=>{
 const roles={reader:{id:'reader',name:'Leitor',permissions:['boards.read']},teacher:{id:'teacher',name:'Docente',permissions:['boards.read','boards.write','secret.read']}};
 const db={async one(sql:string,args:unknown[]=[]){if(sql.includes('FROM users'))return{id:args[0],is_root:args[0]===root,disabled:false,session_version:7};if(sql.includes('FROM access_roles'))return roles[String(args[0]) as keyof typeof roles]||null;return null},async query(sql:string){if(sql.includes('access_permission_settings'))return[{permission_id:'secret.read'}];return []}} as unknown as Db;
 const access=new AccessService(db);access.registerPermissions(['boards.read','boards.write','secret.read']);
 const [readerPermissions,teacherPermissions]=await Promise.all([
  access.runWithRequestContext({path:'/boards',method:'GET'},async()=>{await access.simulateProfile(root,'reader');await new Promise(resolve=>setTimeout(resolve,5));return access.effective(root)}),
  access.runWithRequestContext({path:'/boards',method:'GET'},async()=>{await access.simulateProfile(root,'teacher');return access.effective(root)}),
 ]);
 assert.deepEqual(readerPermissions,['boards.read']);
 assert.deepEqual(teacherPermissions,['boards.read','boards.write']);
 assert.deepEqual(await access.effective(root),['*']);
});
test('ROOT profile simulation derives administrator status only from the selected profile',async()=>{
 const db={async one(sql:string,args:unknown[]=[]){if(sql.includes('FROM users'))return {id:args[0],is_root:args[0]===root,disabled:false,session_version:7};if(sql.includes('FROM access_roles'))return {id:String(args[0]),name:String(args[0]),permissions:['access.manage']};if(sql.includes('FROM access_grants'))return {user_id:root};return null},async query(sql:string){if(sql.includes('access_permission_settings'))return [];return []}} as unknown as Db;
 const access=new AccessService(db);
 assert.equal(await access.isAdmin(root),true);
 await access.runWithRequestContext({path:'/access',method:'GET'},async()=>{await access.simulateProfile(root,'reader');assert.equal(await access.isAdmin(root),false);assert.equal((await access.me(root)).is_admin,false)});
 await access.runWithRequestContext({path:'/access',method:'GET'},async()=>{await access.simulateProfile(root,'administrator');assert.equal(await access.isAdmin(root),true);assert.equal((await access.me(root)).is_admin,true)});
});
test('non-root cannot activate profile simulation even with a role identifier',async()=>{
 const db={async one(sql:string,args:unknown[]=[]){if(sql.includes('FROM users'))return {id:args[0],is_root:false,disabled:false,session_version:0};return null},async query(){return []}} as unknown as Db;
 const access=new AccessService(db);
 await assert.rejects(()=>access.runWithRequestContext({path:'/boards',method:'GET'},()=>access.simulateProfile(reader,'reviewer')),/Somente ROOT/);
});
test('delegated account cannot inherit legacy board ownership after workspace permission removal',async()=>{const {access,disablePlugin}=fixture();assert.ok(await access.boardPermission('board',reader));assert.equal(await access.boardPermission('board',reader,'boards.write'),false);disablePlugin();assert.equal(await access.boardPermission('board',reader),false);assert.equal(await access.has(reader,'boards.read','missing','scope'),false)});
test('plugin permissions register without importing plugin implementation into core',()=>{const {access}=fixture();access.registerPermissions(['sample.inspect']);assert.ok(access.catalog().includes('sample.inspect'));assert.equal(access.pluginRoute('/sample'),false);access.registerRoutes('/sample');assert.ok(access.pluginRoute('/sample/item'));assert.equal(access.pluginRoute('/sample-other'),false)});
test('AI route ownership and permission mapping come from its plugin definition while project records stay core',()=>{const {access}=fixture();access.bindPlugins([aiPlugin]);assert.equal(access.pluginRoute('/codex/queues'),true);assert.equal(access.pluginRoute('/tools/diagnostics'),true);assert.equal(access.pluginRoute('/ai/projects'),false);assert.equal(access.pluginPermission('/codex/queues','GET'),'queues.read');assert.equal(access.pluginPermission('/cards/card/ai','POST'),'ai.write');assert.equal(access.pluginPermission('/ai/schedule','POST'),undefined)});
test('only declared public routes and the exact OAuth callback bypass authentication',async()=>{const {access}=fixture();const guard=new AccessGuard(access,{} as Db);const context=(path:string,method='GET')=>({switchToHttp:()=>({getRequest:()=>({path,method,headers:{}})})});access.bindPlugins([{id:'public-sample',name:'Public',version:'1.0.0',handlesRoute:path=>path==='/public/sample',routePermission:()=>null}]);assert.equal(await guard.canActivate(context('/public/sample') as never),true);assert.equal(await guard.canActivate(context('/suinda-google-drive/oauth/callback') as never),true);await assert.rejects(()=>guard.canActivate(context('/suinda-google-drive/oauth/callback','POST') as never),/Faça login para continuar/);access.bindPlugins([{id:'private-sample',name:'Private',version:'1.0.0',handlesRoute:path=>path==='/private/sample',routePermission:()=>'private.sample.read'}]);await assert.rejects(()=>guard.canActivate(context('/private/sample') as never),/Faça login para continuar/)});
test('workspace branding exposes only its declared public host lookup',async()=>{const {access}=fixture();const guard=new AccessGuard(access,{} as Db);const context=(path:string,method='GET')=>({switchToHttp:()=>({getRequest:()=>({path,method,headers:{}})})});access.bindPlugins([workspaceBrandingPlugin]);assert.equal(await guard.canActivate(context('/public/workspace-branding/host') as never),true);await assert.rejects(()=>guard.canActivate(context('/public/workspace-branding/host','POST') as never),/Faça login para continuar/);await assert.rejects(()=>guard.canActivate(context('/public/workspace-branding/other') as never),/Faça login para continuar/)});
test('only plugin-declared well-known GET routes bypass authentication',async()=>{const {access}=fixture();const guard=new AccessGuard(access,{} as Db);const context=(path:string,method='GET')=>({switchToHttp:()=>({getRequest:()=>({path,method,headers:{}})})});access.bindPlugins([{id:'metadata-sample',name:'Metadata',version:'1.0.0',handlesRoute:path=>path==='/.well-known/jwks.json',routePermission:(_path,method)=>method==='GET'?null:'metadata.manage'}]);assert.equal(await guard.canActivate(context('/.well-known/jwks.json') as never),true);await assert.rejects(()=>guard.canActivate(context('/.well-known/jwks.json','POST') as never),/Faça login para continuar/);await assert.rejects(()=>guard.canActivate(context('/.well-known/other') as never),/Faça login para continuar/)});
test('new routes fail closed and permission selection follows HTTP method',()=>{assert.equal(routePermission('/future/credentials','GET'),'root.only');assert.equal(routePermission('/cards/id','PATCH'),'boards.write');assert.equal(routePermission('/cards/id','GET'),'boards.read');assert.equal(routePermission('/plugins/item/configuration','GET'),'plugins.manage');assert.equal(routePermission('/access/users','GET'),'access.manage');assert.equal(routePermission('/access/audit','GET'),'access.audit.read')});
test('audit records can be tagged with a validated resource scope',async()=>{const calls:Array<{sql:string;args:unknown[]}>=[];const db={async query(sql:string,args:unknown[]=[]){calls.push({sql,args});return []}} as unknown as Db;const access=new AccessService(db);await access.audit(reader,'sample.process.read.full','process-a',{type:'sample_process',id:'00000000-0000-4000-8000-000000000003'});assert.ok(calls[0].sql.includes('scope_type,scope_id'));assert.deepEqual(calls[0].args,[reader,'sample.process.read.full','process-a','sample_process','00000000-0000-4000-8000-000000000003'])});
test('global audit requires the dedicated privilege and supports validated scope filters',async()=>{const calls:Array<{sql:string;args:unknown[]}>=[];let required='';const db={async query(sql:string,args:unknown[]=[]){calls.push({sql,args});return []}} as unknown as Db;const access={async require(_user:string,permission:string){required=permission}} as unknown as AccessService;const controller=new AccessController(access,db);await controller.audit({orbitActor:root} as never,'workspace','00000000-0000-4000-8000-000000000009');assert.equal(required,'access.audit.read');assert.match(calls[0].sql,/a\.scope_type=\$1/);assert.deepEqual(calls[0].args,['workspace','00000000-0000-4000-8000-000000000009']);await assert.rejects(()=>controller.audit({orbitActor:root} as never,'workspace',undefined),/tipo e o identificador/)});
test('denied permission checks are audited with actor, permission and protected scope',async()=>{const calls:Array<{sql:string;args:unknown[]}>=[];const db={async query(sql:string,args:unknown[]=[]){calls.push({sql,args});return []}} as unknown as Db;const access=new AccessService(db);access.has=async()=>false;await assert.rejects(()=>access.require(reader,'sample.processes.assign','sample_process','00000000-0000-4000-8000-000000000003'),/Acesso não autorizado/);assert.deepEqual(calls[0].args,[reader,'access.denied','sample.processes.assign','sample_process','00000000-0000-4000-8000-000000000003'])});
test('authentication reloads authoritative account state and session version',async()=>{const previous=process.env.JWT_SECRET;process.env.JWT_SECRET='test-only-rbac-key-with-32-characters';try{const {access,suspend,revoke}=fixture();const token=jwt.sign({sub:reader,email:'igorhaf@gmail.com'},process.env.JWT_SECRET);assert.equal((await access.authenticate(token)).is_root,false);revoke();await assert.rejects(()=>access.authenticate(token),/Sessão revogada/);const fresh=jwt.sign({sub:reader,version:1},process.env.JWT_SECRET);suspend();await assert.rejects(()=>access.authenticate(fresh),/conta suspensa/)}finally{if(previous===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previous}});

test('group grants combine with profiles and individual denial prevails',()=>{assert.deepEqual(evaluatePermissions(false,['boards.read'],['boards.write'],[{permission_id:'boards.read',effect:'deny'}],[],['boards.read','boards.write']),['boards.write'])});
test('explicit allow adds access but disabled core privilege still wins',()=>{assert.deepEqual(evaluatePermissions(false,[],[],[{permission_id:'vault.read',effect:'allow'}],['vault.read'],['vault.read']),[])});
test('ROOT ignores groups, denials and disabled privileges; administrator is subject to explicit restrictions',()=>{assert.deepEqual(evaluatePermissions(true,[],[],[{permission_id:'access.manage',effect:'deny'}],['access.manage'],['access.manage']),['*']);assert.deepEqual(evaluatePermissions(false,[],[],[{permission_id:'access.manage',effect:'deny'}],[],['access.manage'],true),[])});

test('declared plugin privileges authorize frozen action definitions without mutating the SDK contract',async()=>{const {access}=fixture();const plugin:PluginDefinition=Object.freeze({id:'sample',name:'Sample',version:'1.0.0',capabilities:[Object.freeze({id:'sample.write',name:'Alterar',permissions:['sample.write']})],actions:[Object.freeze({id:'write',name:'Alterar',requiredCapabilities:['sample.write'],inputSchema:{type:'object'},async execute(){return {type:'text',value:'done'}}})]});access.registerPermissions(['sample.write'],'sample');access.bindPlugins([plugin]);await assert.rejects(()=>access.authorizePluginAction(reader,'sample','write'),/Acesso não autorizado/);await access.authorizePluginAction(root,'sample','write');assert.ok(Object.isFrozen(plugin.actions![0]))});

test('workspace privileges are declared in the plugin catalogue before initialization of editable defaults',()=>{const {access}=fixture();access.registerPlugins([workspacesPlugin]);assert.ok(access.catalog().includes('workspaces.read'));assert.ok(access.catalog().includes('workspaces.write'));assert.ok(access.catalog().includes('workspaces.manage'))});

test('scoped grants combine with global grants only inside their registered scope',async()=>{const {access}=fixture();access.registerPermissions(['sample.process.review'],'sample');assert.ok(await access.has(reader,'sample.process.review','process','process-a'));assert.equal(await access.has(reader,'sample.process.review','process','process-b'),false);assert.ok(await access.has(reader,'boards.read','process','process-a'));assert.equal(await access.has(reader,'boards.read','process','process-b'),false)});

test('strict resource scopes ignore global, group and allow grants and honor exact grants, denials and disabled privileges',async()=>{
 let exactGrant=false,denied=false,disabled=false;
 const db={async one(sql:string,args:unknown[]){if(sql.includes('FROM users'))return {id:args[0],is_root:args[0]===root,disabled:false,session_version:0};return null},async query(sql:string,args:unknown[]=[]){
  if(sql.includes('FROM access_grants')&&sql.includes('scope_type=$2'))return args[1]==='global'?[{role_id:'global-reader',name:'Leitora global',permissions:['documents.read']}]:exactGrant&&args[2]==='record-a'?[{role_id:'reviewer',name:'Revisora',permissions:['documents.read']}]:[];
  if(sql.includes('FROM access_groups'))return [{permissions:['documents.read']}];
  if(sql.includes('FROM access_user_exceptions')&&sql.includes("effect='deny'"))return denied?[{permission_id:'documents.read'}]:[];
  if(sql.includes('FROM access_user_exceptions'))return [{permission_id:'documents.read',effect:'allow'}];
  if(sql.includes('FROM access_permission_settings'))return disabled?[{permission_id:'documents.read'}]:[];
  return [];
 }} as unknown as Db;
 const access=new AccessService(db);access.registerPermissions(['documents.read']);access.registerScope('extension_record',async scope=>scope==='record-a');access.registerMembership('extension_record',async()=>true);
 assert.equal(await access.has(reader,'documents.read'),true);
 assert.equal(await access.hasScoped(reader,'documents.read','extension_record','record-a'),false);
 exactGrant=true;assert.equal(await access.hasScoped(reader,'documents.read','extension_record','record-a'),true);
 denied=true;assert.equal(await access.hasScoped(reader,'documents.read','extension_record','record-a'),false);
 denied=false;disabled=true;assert.equal(await access.hasScoped(reader,'documents.read','extension_record','record-a'),false);
 assert.equal(await access.hasScoped(reader,'documents.read','extension_record','record-b'),false);
});

test('scoped role assignment records only a validated scope and revokes the target session',async()=>{const calls:Array<{sql:string;args?:unknown[]}>=[];let revoked='';const process='00000000-0000-4000-8000-000000000003';const client={async query(sql:string,args?:unknown[]){calls.push({sql,args});return {rows:[]}},release(){}};const db={async one(sql:string,args:unknown[]){if(sql.includes('FROM users'))return {id:args[0],is_root:args[0]===root,disabled:false,session_version:0};return null},async query(sql:string){if(sql.startsWith('SELECT * FROM access_roles'))return [{id:'reviewer',name:'Revisora',permissions:['sample.process.review']}];return []},pool:{async connect(){return client}}} as unknown as Db;const access=new AccessService(db);access.registerPermissions(['sample.process.review'],'sample');access.registerScope('process',async scope=>scope===process);access.onRevoke(user=>{revoked=user});const result=await access.assignScopedRoles(root,reader,'process',process,['reviewer']);assert.deepEqual(result,{ok:true,roles:['reviewer']});assert.ok(calls.some(call=>call.sql.includes('INSERT INTO access_grants(user_id,role_id,scope_type,scope_id)')&&call.args?.[2]==='process'&&call.args?.[3]===process));assert.ok(calls.some(call=>call.sql.includes('UPDATE users SET session_version=session_version+1')&&call.args?.[0]===reader));const sessionUpdateIndex=calls.findIndex(call=>call.sql.startsWith('UPDATE users SET session_version=session_version+1 WHERE id=$1'));const grantDeleteIndex=calls.findIndex(call=>call.sql.startsWith('DELETE FROM access_grants WHERE user_id=$1 AND scope_type=$2 AND scope_id=$3'));assert.ok(sessionUpdateIndex>=0&&grantDeleteIndex>=0&&sessionUpdateIndex<grantDeleteIndex);assert.equal(revoked,reader);await assert.rejects(()=>access.assignScopedRoles(root,reader,'process','00000000-0000-4000-8000-000000000004',['reviewer']),/Escopo inexistente/);await assert.rejects(()=>access.assignScopedRoles(root,root,'process',process,['reviewer']),/ROOT é protegida/)});


test('delegated private plugin routes still authenticate and populate both actor identities', async () => {
  const { access } = fixture();
  access.bindPlugins([{ id: 'delegated-private', name: 'Delegated', version: '1.0.0', handlesRoute: path => path === '/extensions', routePermission: () => null }]);
  const actor = '00000000-0000-4000-8000-000000000099';
  access.authenticate = async () => ({ id: actor, name: 'Root', email: 'root@example.test', is_root: true, is_root_actor: true, disabled: false, session_version: 0 });
  const guard = new AccessGuard(access, {} as Db);
  const anonymous = { path: '/extensions', method: 'GET', headers: {} };
  await assert.rejects(() => guard.canActivate({ switchToHttp: () => ({ getRequest: () => anonymous }) } as never), /Faça login/);
  const authenticated = { path: '/extensions', method: 'GET', headers: { authorization: 'Bearer opaque-test-token' }, orbitActor: '', orbitUser: '' };
  assert.equal(await guard.canActivate({ switchToHttp: () => ({ getRequest: () => authenticated }) } as never), true);
  assert.equal(authenticated.orbitActor, actor);
  assert.equal(authenticated.orbitUser, actor);
});

test('Inbox endpoints use board privileges and do not accept arbitrary subroutes',()=>{assert.equal(routePermission('/inbox/cards','GET'),'boards.read');assert.equal(routePermission('/inbox/cards','POST'),'boards.write');assert.equal(routePermission('/inbox/private','POST'),'root.only')});

test('ROOT profile simulation blocks writes to routes without isolated fixtures',async()=>{
 const db={async one(sql:string,args:unknown[]=[]):Promise<unknown>{if(sql.includes('FROM users'))return {id:args[0],is_root:args[0]===root,disabled:false,session_version:0};if(sql.includes('FROM access_roles'))return {id:String(args[0]),name:'Editor',permissions:['boards.read','boards.write']};return null},async query():Promise<unknown[]>{return []}} as unknown as Db;
 const access=new AccessService(db),guard=new AccessGuard(access,db);
 access.authenticate=async()=>({id:root,name:'ROOT',email:'root@example.test',is_root:true,is_root_actor:true,disabled:false,session_version:0});
 const req={path:'/boards',method:'POST',headers:{authorization:'Bearer unchanged-root-session','x-orbit-profile-simulation':'writer'}};
 const run=()=>guard.canActivate({switchToHttp:()=>({getRequest:()=>req})} as never);
 await access.runWithRequestContext(req,()=>assert.rejects(run,/simula|demonstrativo|isolado/i));
});

test('administrator can rename non-ROOT users with transactional audit and session revocation',async()=>{
 const userId='00000000-0000-4000-8000-000000000002',actor='00000000-0000-4000-8000-000000000001',transaction:Array<{sql:string;args?:unknown[]}>=[],audit:Array<{sql:string;args?:unknown[]}>=[];let targetRoot=false,revoked='';
 const client={async query(sql:string,args?:unknown[]){transaction.push({sql,args});return {rows:[]}},release(){}};
 const db={async one(){return {is_root:targetRoot}},async query(sql:string,args:unknown[]=[]){audit.push({sql,args});return []},pool:{async connect(){return client}}} as unknown as Db;
 const access=new AccessService(db);access.require=async(_actor:string,permission:string)=>{assert.equal(permission,'access.manage')};access.onRevoke(user=>{revoked=user});
 assert.deepEqual(await access.updateUser(actor,userId,{name:'  Maria Silva  '}),{ok:true});
 assert.ok(transaction.some(call=>call.sql.includes('UPDATE users SET name=COALESCE')&&JSON.stringify(call.args)===JSON.stringify([userId,'Maria Silva',null,null])));
 assert.ok(transaction.some(call=>call.sql.includes('account.access.admin_changed')));assert.ok(audit.some(call=>call.args?.[0]===actor&&call.args?.[1]==='user.updated'&&call.args?.[2]===userId));assert.equal(revoked,userId);
 await assert.rejects(()=>access.updateUser(actor,userId,{name:'   '}),/Valor inválido/);await assert.rejects(()=>access.updateUser(actor,userId,{name:'Maria',unexpected:true}),/Campo de usuário inválido/);targetRoot=true;await assert.rejects(()=>access.updateUser(actor,userId,{name:'Maria'}),/ROOT é protegida/);
});
