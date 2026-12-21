import type {PluginDefinition} from '../plugins/contract';
import type {simulatedDemoContext} from '../access/profile-simulation-core';

export type AccessReject=(message?:string,status?:number)=>never;
export type AccessRole={id:string;name:string;permissions:string[]};
export type AccessGrant={role_id:string;name:string;permissions:string[]};
export type AccessAccount={id:string;name:string;email:string;is_root:boolean;disabled:boolean;session_version:number};
export type AccessSimulation={actor:string;role:AccessRole};
export type NativeEditorialScope='native-editorial-scope';
export type AccessScope={type:string;id:string};
export type StoredPermission={permission_id:string;enabled:boolean};
export type StoredException={permission_id:string;effect:string};
export type AccessBoardMembership={workspace_id:string|null;role:string|null;is_inbox:boolean;owner_id:string|null;workspaces_enabled:boolean};
export type AccessUpdate={name:string|null;disabled:boolean|null;passwordHash:string|null;roles:string[]|null};
export interface AccessStore {
  role(id:string):Promise<AccessRole|null>;
  roles():Promise<AccessRole[]>;
  account(id:string):Promise<AccessAccount|null>;
  accountByEmail(email:string):Promise<{id:string}|null>;
  target(id:string):Promise<{id:string;is_root:boolean}|null>;
  grants(user:string,type:string,scope:string,includeGlobal?:boolean):Promise<AccessGrant[]>;
  groups(user:string):Promise<{permissions:string[]}[]>;
  exceptions(user:string):Promise<StoredException[]>;
  settings():Promise<StoredPermission[]>;
  disabled(permission?:string):Promise<{permission_id:string}[]>;
  explicitDenied(user:string,permission?:string):Promise<{permission_id:string}[]>;
  isAdmin(user:string):Promise<boolean>;
  initializeDefaults(read:string[],administration:string[]):Promise<void>;
  boardMembership(board:string,user:string):Promise<AccessBoardMembership|null>;
  audit(actor:string,action:string,target:string|null,scope:AccessScope|null):Promise<void>;
  scopedAssignments(type:string,scope:string):Promise<unknown[]>;
  assignScopedRoles(actor:string,user:string,type:string,scope:string,roles:string[]):Promise<void>;
  users():Promise<unknown[]>;
  createUser(actor:string,name:string,email:string,passwordHash:string,roles:string[]):Promise<{id:string}>;
  updateUser(actor:string,user:string,update:AccessUpdate):Promise<void>;
  saveRole(actor:string,role:string,name:string,permissions:string[]):Promise<{id:string}[]>;
  isEmailConflict(error:unknown):boolean;
}
export interface AccessRequestContext {
  run<T>(callback:()=>T):T;
  current():{profileSimulation?:AccessSimulation}|undefined;
}
export interface AccessRouteHost {
  pluginPrefixes:Readonly<Record<string,string>>;
  additionalPublicRoute?:(path:string,method:string)=>boolean;
  serviceRoutePolicy?:(path:string,method:string)=>{admission:string;configured:boolean}|null;
  isInventoryRoute(method:string,path:string):boolean;
}
export interface AccessAuthorityHost extends AccessRouteHost {
  missingProfile:{message:string;status:number};
  verifySession(token:string):{sub:unknown;version:unknown};
  hashPassword(password:string):Promise<string>;
  demo(profile:AccessRole,effective:readonly string[],plugins:readonly PluginDefinition[]):ReturnType<typeof simulatedDemoContext>;
}
export interface AccessAdmissionRequest {
  path:string;method:string;headers:{authorization?:string;[key:string]:string|string[]|undefined};
  body?:Record<string,unknown>;
  orbitActor?:string;orbitUser?:string;orbitSessionVersion?:number;orbitDemoUser?:unknown;
}
export interface AccessAdmissionHost {
  additionalSimulationReadPaths:readonly string[];
  invalidProfileMessage?:string;
  profileHeaderPattern?:RegExp;
  rootOnlySimulationRolesPath?:string;
  verifyInventory(request:AccessAdmissionRequest):boolean;
  authorizeServiceRequest?(request:AccessAdmissionRequest):boolean;
  recoverMissingProfile(path:string,error:unknown):boolean;
  simulatedSubjectId(roleId:string):string;
}
export interface AccessResourceStore {
  owner(kind:string,key:string):Promise<{owner_id:string}|null>;
  restoredBoard(key:string):Promise<{board_id:string}|null>;
  listBoard(key:string):Promise<{board_id:string}|null>;
  relatedBoard(kind:string,key:string):Promise<{board_id:string}|null>;
}
