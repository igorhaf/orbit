import type {AccessException} from '../domain/access-administration-policy';
export interface AccessGroupTransaction {
  write(name:string,permissions:string[],key?:string):Promise<{id:string}|undefined>;
  replaceMembers(key:string,members:string[]):Promise<void>;
}
export interface AccessAdministrationStore {
  groups():Promise<Record<string,unknown>[]>;
  groupTransaction<T>(operation:(tx:AccessGroupTransaction)=>Promise<T>):Promise<T>;
  deleteGroup(id:string):Promise<void>;
  invalidateNonRootSessions():Promise<{id:string}[]>;
  writeSettings(ids:string[],enabled:boolean):Promise<void>;
  exceptions(user:string):Promise<Record<string,unknown>[]>;
  replaceExceptions(user:string,values:AccessException[]):Promise<void>;
}
export interface AccessAdministrationAuthority {
  require(actor:string,permission:string):Promise<unknown>;
  catalog():string[];
  privilegeCatalog():Promise<{id:string;source:string}[]>;
  account(user:string):Promise<{is_root:boolean}>;
  validateId(value:unknown):string;
  validateName(value:unknown):string;
  revoke(user:string):unknown;
  audit(actor:string,action:string,target:string):Promise<unknown>;
  reject(message:string,status:number):never;
}
