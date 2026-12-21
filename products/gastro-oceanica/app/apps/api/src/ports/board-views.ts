import type {SavedBoardFilter} from '../domain/board-view-policy';
import type {BoardViewContribution} from '../plugins/contract';
export type DeclaredBoardView=BoardViewContribution&{pluginId:string};
export type BoardViewPreference={view_id:string;saved_filters:SavedBoardFilter[]};
export type BoardViewLink={cardId:string;contextId:string;position:number};
export interface BoardParentTransaction {
  availableCount(ids:string[]):Promise<number>;
  createsCycle(parent:string,card:string):Promise<boolean>;
  write(card:string,parent:string|null):Promise<void>;
}
export interface BoardViewStore {
  preference(board:string,user:string):Promise<BoardViewPreference|null>;
  savePreference(board:string,user:string,viewId:string,filters:SavedBoardFilter[]):Promise<void>;
  parentTransaction<T>(board:string,operation:(transaction:BoardParentTransaction)=>Promise<T>):Promise<T>;
  contextLinks(board:string):Promise<BoardViewLink[]>;
  parents(board:string):Promise<BoardViewLink[]>;
}
export interface BoardViewAuthority {
  authorize(board:string,user:string):Promise<void>;
  declarations():DeclaredBoardView[];
  has(user:string,permission:string):Promise<boolean>;
  canWrite(board:string,user:string):Promise<boolean>;
  recordParent(user:string,board:string,card:string,parent:string|null):Promise<unknown>;
  reject(message:string,status?:number):never;
}
