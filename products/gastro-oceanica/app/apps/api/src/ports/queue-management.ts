export type QueueSettings={paused:boolean};
export type QueueEntry=Record<string,unknown>&{user_id:string;kind:string};
export type QueueAccount={id:string;name:string;preferences:Record<string,unknown>|null};
export interface QueueStore {
  preferences(user:string):Promise<{preferences:Record<string,unknown>|null}|null>;
  updatePreferences(user:string,changes:Record<string,unknown>):Promise<void>;
  entries(actor:string,root:boolean):Promise<QueueEntry[]>;
  accounts(owners:string[]):Promise<QueueAccount[]>;
}
export interface QueueAuthority {
  isRootForAuthorization(actor:string):Promise<boolean>;
  audit(actor:string,action:string,target:string):Promise<unknown>;
  enforceQuota():Promise<unknown>;
  reject(message:string,status:number):never;
}
