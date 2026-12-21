import type {ExclusiveLabel} from '../domain/label-policy';

export interface ExclusiveLabelWriter {
  setExclusiveLabel(boardId:string,cardId:string,userId:string,selected:ExclusiveLabel,names:string[]):Promise<ExclusiveLabel>;
}
export type LabelCardState={board_id:string;kind:string;archived_at:Date|null;list_archived:Date|null;closed_at:Date|null};
export interface LabelToggleTransaction {
  lockCard(cardId:string,userId:string):Promise<LabelCardState|undefined>;
  labelExists(labelId:string,boardId:string):Promise<boolean>;
  selected(cardId:string,labelId:string):Promise<boolean>;
  setSelected(cardId:string,labelId:string,selected:boolean):Promise<void>;
}
export interface ExclusiveLabelTransaction {
  lockCard(cardId:string,boardId:string):Promise<boolean>;
  clearLabels(cardId:string,boardId:string,names:string[]):Promise<void>;
  findOrCreateLabel(boardId:string,name:string,color:string):Promise<string>;
  attach(cardId:string,labelId:string):Promise<void>;
}
export interface LabelStore {
  board(boardId:string,userId:string):Promise<{closed_at:Date|null}|null>;
  create(boardId:string,name:string,color:string):Promise<Record<string,unknown>|null>;
  update(boardId:string,labelId:string,name:string|null,color:string|null):Promise<Record<string,unknown>|null>;
  delete(boardId:string,labelId:string):Promise<boolean>;
  toggleTransaction<T>(operation:(tx:LabelToggleTransaction)=>Promise<T>):Promise<T>;
  exclusiveLabelTransaction<T>(operation:(tx:ExclusiveLabelTransaction)=>Promise<T>):Promise<T>;
}
export interface LabelAuthority {
  canWrite(boardId:string,userId:string):Promise<boolean>;
  reject(message:string,status?:number):never;
}
