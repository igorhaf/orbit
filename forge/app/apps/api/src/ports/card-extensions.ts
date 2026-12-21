import type {CardContextReference} from './card-context-reader';

export type ExtensionPayload=Record<string,unknown>;
export type ExtensionRow={ [key:string]: unknown; id:string };
export type ChecklistRow=ExtensionRow&{id:string;card_id:string;title:string;position:number};
export type ItemRow=ExtensionRow&{id:string;card_id:string;checklist_id:string;text:string;completed:boolean;position:number;due_date:Date|null};
export type CustomFieldRow=ExtensionRow&{name:string;type:string;options:unknown;show_on_card:boolean};
export type CustomFieldInput={name:string;type:string;options:string[];show:boolean};
export type ExtensionReject=(message:string,status?:number)=>never;
export interface CardExtensionHost {
  cardBoard(cardId:string,userId:string):Promise<string>;
  member(boardId:string,userId:string):Promise<unknown>;
  record(userId:string,boardId:string,cardId:string,kind:string,body:string):Promise<unknown>;
  validate(payload:ExtensionPayload,kind:'checklistCreate'|'checklistItemCreate'|'contexts'|'checklistConvert'|'customField'):void;
  childData?: (data:unknown)=>unknown;
}
export interface CardExtensionStore {
  kind(cardId:string):Promise<{kind:string}|null>;
  checklist(id:string):Promise<ChecklistRow|null>;
  item(id:string):Promise<ItemRow|null>;
  details(cardId:string,boardId:string):Promise<{checklists:ExtensionRow[];items:ItemRow[];values:{field_id:string;value:unknown}[]}>;
  catalog(boardId:string):Promise<ExtensionRow[]>;
  createChecklist(cardId:string,title:string,source:string|null):Promise<{group:ChecklistRow;created:boolean}>;
  updateChecklist(group:ChecklistRow,title:string,position:unknown):Promise<ExtensionRow|null>;
  addItems(group:ChecklistRow,lines:string[]):Promise<ExtensionRow[]>;
  updateItem(item:ItemRow,changes:{title?:string;completed?:boolean;dueDate?:Date|null},target:string,position:unknown):Promise<ExtensionRow|null>;
  deleteItem(item:ItemRow):Promise<void>;
  linkedContexts(cardId:string,userId:string,boardId:string):Promise<CardContextReference[]>;
  candidateContexts(cardId:string,boardId:string):Promise<ExtensionRow[]>;
  childContexts(cardId:string,boardId:string):Promise<ExtensionRow[]>;
  replaceContexts(cardId:string,boardId:string,ids:string[]):Promise<void>;
  parentList(cardId:string):Promise<{list_id:string}|null>;
  destinationList(listId:string):Promise<{board_id:string;archived_at:unknown}|null>;
  convert(item:ItemRow,listId:string,childData?: (data:unknown)=>unknown):Promise<ExtensionRow&{title:string}>;
  fields(boardId:string):Promise<ExtensionRow[]>;
  field(boardId:string,fieldId:string):Promise<CustomFieldRow|null>;
  referenceFieldAllowed(boardId:string,field:CustomFieldInput):Promise<boolean>;
  createField(boardId:string,field:CustomFieldInput):Promise<ExtensionRow|null>;
  updateField(boardId:string,fieldId:string,field:CustomFieldInput):Promise<ExtensionRow|null>;
  deleteField(boardId:string,fieldId:string):Promise<boolean>;
  deleteValue(cardId:string,fieldId:string):Promise<void>;
  setValue(cardId:string,fieldId:string,value:unknown):Promise<ExtensionRow|null>;
}
