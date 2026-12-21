export type WorkspaceResourceType='vault'|'notebooks'|'projects';
export type WorkspaceRow=Record<string,unknown>&{id:string;owner_id:string};
export type WorkspaceResourceRow=Record<string,unknown>&{resource_type:WorkspaceResourceType;resource_id:string};
export type WorkspaceResourceOption={id:string;title:string};
export type WorkspaceBoardLocation={workspace_id:string|null;owner_id:string|null};
export type WorkspaceGroupReject=(message:string,status:number)=>never;
export interface WorkspaceGroupStore {
  list(user:string,root:boolean):Promise<Record<string,unknown>[]>;
  read(workspace:string):Promise<WorkspaceRow|null>;
  members(workspace:string):Promise<Record<string,unknown>[]>;
  boards(workspace:string):Promise<Record<string,unknown>[]>;
  hasMember(workspace:string,user:string):Promise<boolean>;
  hasManager(workspace:string,user:string):Promise<boolean>;
  activeScope(workspace:string):Promise<boolean>;
  visibleResources(user:string,type:string):Promise<string[]>;
  resourceAccess(user:string,type:string,key:string,write:boolean):Promise<boolean>;
  resourceOptions(user:string,type:WorkspaceResourceType,root:boolean):Promise<WorkspaceResourceOption[]>;
  sharedResources(workspace:string):Promise<WorkspaceResourceRow[]>;
  resourceTitle(type:WorkspaceResourceType,key:string):Promise<{title:string}|null>;
  resourceOwner(type:WorkspaceResourceType,key:string):Promise<{owner_id:string}|null>;
  shareResource(workspace:string,type:WorkspaceResourceType,key:string,canEdit:boolean):Promise<void>;
  unshareResource(workspace:string,type:string,key:string):Promise<void>;
  create(user:string,name:string):Promise<WorkspaceRow>;
  update(workspace:string,name:string|null,archived:boolean|null):Promise<WorkspaceRow|null>;
  nonRootMembers(workspace:string|null):Promise<string[]>;
  activeUsers():Promise<Record<string,unknown>[]>;
  owner(workspace:string):Promise<{owner_id:string}|null>;
  removeMember(workspace:string,target:string):Promise<void>;
  setMember(workspace:string,target:string,canManage:boolean):Promise<void>;
  boardLocation(board:string):Promise<WorkspaceBoardLocation|null>;
  moveBoard(board:string,workspace:string,expected:WorkspaceBoardLocation):Promise<boolean>;
}
export interface WorkspaceGroupAuthority {
  require(user:string,permission:string):Promise<unknown>;
  has(user:string,permission:string):Promise<boolean>;
  isRootForAuthorization(user:string):Promise<boolean>;
  resourceAvailable(type:string):boolean;
  roles():Promise<Record<string,unknown>[]>;
  account(user:string):Promise<unknown>;
  revoke(user:string):void;
  audit(user:string,action:string,target:string):Promise<unknown>;
}
export interface WorkspaceGroupInput {
  id(value:unknown):string;
  text(value:unknown,max?:number):string;
  reject:WorkspaceGroupReject;
}
