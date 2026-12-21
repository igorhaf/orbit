export type FeatureReject=(message:string,status?:number)=>never;
export type FeatureAccount={id:string;name:string;email:string;preferences:Record<string,unknown>;[key:string]:unknown};
export type FeatureRow=Record<string,unknown>;
export type FeatureCardScope={board_id:string;list_archived:unknown;card_archived:unknown;kind:string};
export type FeatureCardReference={id:string;boardId:string};
export type FeatureWatchScope='card'|'list'|'board';
export type FeatureNotification=FeatureRow&{id:string;board_id:string|null;target_url:string|null};
export type CredentialConstant={reference:string;name:string;constant:string;notebook:string;category:string;label:string};
export interface FeatureAuthority {
  boardPermission(board:string,user:string,permission?:string):Promise<boolean>;
  require(user:string,permission:string):Promise<unknown>;
  resourceAvailable(type:string):boolean;
  me(user:string):Promise<Record<string,unknown>>;
}
export interface FeatureEvents {
  boardChanged(board:string,source:string):void;
  notificationChanged(user:string):void;
}
export interface FeatureIntegrations {
  credentialConstants(user:string):Promise<CredentialConstant[]>;
  search(user:string,term:string):Promise<{boards:unknown[];lists:unknown[];cards:unknown[]}>;
  advancedSearch(user:string,filters:Record<string,string>):Promise<{cards:unknown[]}>;
  savedSearches(user:string):Promise<unknown[]>;
  saveSearch(user:string,body:Record<string,unknown>):Promise<unknown|null>;
  deleteSavedSearch(user:string,id:string):Promise<{ok:boolean}>;
}
export interface FeatureStore {
  boardMember(board:string,user:string):Promise<{role:string;closed_at:unknown}|null>;
  boardState(board:string):Promise<{closed_at:unknown}|null>;
  cardScope(card:string):Promise<FeatureCardScope|null>;
  isVaultCard(card:string):Promise<boolean>;
  account(user:string):Promise<FeatureAccount|null>;
  loginHistory(user:string):Promise<{id:string;logged_at:Date;device_label:string}[]>;
  securityActivity(user:string,actions:string[]):Promise<{id:string;action:string;created_at:Date}[]>;
  updateProfile(user:string,name:string|null,avatar:string|null|undefined):Promise<void>;
  vaultCategories(user:string):Promise<{id:string}[]>;
  updatePreferences(user:string,changes:Record<string,unknown>):Promise<void>;
  visit(board:string,user:string):Promise<void>;
  reorderFavorites(user:string,ids:string[]):Promise<void>;
  directBoardMember(board:string,user:string):Promise<boolean>;
  toggleCardMember(card:string,user:string):Promise<boolean>;
  cardTitle(card:string):Promise<string|null>;
  assignees(card:string,except?:string):Promise<{user_id:string}[]>;
  boardMembers(board:string):Promise<{user_id:string}[]>;
  addActivity(actor:string,board:string|null,card:string|null,kind:string,body:string):Promise<void>;
  addNotification(user:string,board:string,card:string|null,kind:string,title:string,body:string):Promise<void>;
  watchers(board:string,card:string|null):Promise<{user_id:string}[]>;
  watches(card:string,board:string,user:string):Promise<{card:boolean;list:boolean;board:boolean}>;
  listBoard(list:string):Promise<{board_id:string}|null>;
  toggleWatch(scope:FeatureWatchScope,id:string,user:string):Promise<boolean>;
  home(user:string):Promise<{upNext:FeatureRow[];highlights:FeatureRow[];yourItems:FeatureRow[];recentBoards:FeatureRow[];favorites:FeatureRow[];recentConversations:FeatureRow[]}>;
  trashSummary(user:string):Promise<{closedBoards:number;archivedLists:number;archivedCards:number}>;
  activities(user:string,limit:number):Promise<FeatureRow[]>;
  assignedCards(user:string):Promise<{id:string;board_id:string;title:string}[]>;
  assignToInbox(user:string,cards:FeatureCardReference[]):Promise<void>;
  planner(user:string,board?:string):Promise<{cards:FeatureRow[]}>;
  scheduleTarget(user:string,board:string|null):Promise<{id:string}|null>;
  createScheduledCard(list:string,title:string,description:string,start:Date,end:Date,allDay:boolean):Promise<FeatureRow|null>;
  clearExpiredDueNotifications(user:string):Promise<void>;
  createDueNotifications(user:string):Promise<void>;
  notifications(user:string):Promise<FeatureNotification[]>;
  markNotification(user:string,id:string):Promise<boolean>;
  markCardPromptNotificationsRead(user:string,board:string,card:string):Promise<void>;
  markAllNotifications(user:string):Promise<void>;
  clearAllNotifications(user:string):Promise<void>;
}


export const EXECUTION_FEATURES=Symbol.for('orbit.execution.features');
export interface ExecutionFeatureAuthority {
  effective(user:string):Promise<string[]>;
  has(user:string,permission:string):Promise<boolean>;
  boardPermission(board:string,user:string,permission?:string):Promise<boolean>;
  audit(user:string,action:string,target?:string):Promise<unknown>;
}
export interface ExecutionFeaturePort {
  access?:ExecutionFeatureAuthority;
  cardBoard(card:string,user:string,options?:{allowArchivedHistory?:boolean}):Promise<string>;
  member(board:string,user:string):Promise<void>;
  notify(user:string,board:string,card:string|null,kind:string,title:string,body:string):Promise<void>;
}
