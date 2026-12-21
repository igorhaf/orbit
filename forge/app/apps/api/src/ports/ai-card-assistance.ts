import type {TextAssistance} from '../plugins/ai-port';

export type AiCardPayload=Record<string,unknown>;
export type ChecklistHistoryEntry={text:string;normalized:string};
export interface ChecklistHistoryTransaction {
  known():Promise<{text:string}[]>;
  append(entries:ChecklistHistoryEntry[]):Promise<void>;
}
export interface AiCardAssistanceStore {
  isVaultCard(card:string):Promise<boolean>;
  card(card:string):Promise<AiCardPayload|null>;
  comments(card:string):Promise<AiCardPayload[]>;
  inboxProject(user:string):Promise<{ai_default_project_id:string|null}|null>;
  withChecklistHistory<T>(card:string,operation:(tx:ChecklistHistoryTransaction)=>Promise<T>):Promise<T>;
}
export interface AiCardAssistanceHost {
  cardBoard(card:string,user:string):Promise<string>;
  contextPrompt(card:string,user:string):Promise<string>;
  record(actor:string,board:string|null,card:string|null,kind:string,body:string):Promise<unknown>;
  settingsForCard(card:string,user:string):Promise<{model:string|null;effort:string|null}>;
  globalSettings(user:string):Promise<{ai_default_model:string|null;ai_default_effort:string|null}|null>;
  skillInstructionsForCard(card:string,user:string):Promise<string>;
  skillInstructions(project:string,user:string):Promise<string>;
}
export type AiCardCompletion=Pick<TextAssistance,'complete'>;
export type AiCardReject=(message:string,status?:number)=>never;
