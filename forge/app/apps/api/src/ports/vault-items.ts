import type {VaultCredential} from '../domain/vault-credential-policy';
export type VaultPayload=Record<string,unknown>;
export type VaultItemRecord={id:string;title:string;secret_data:string;created_at:string;updated_at:string};
export type VaultConstant={reference:string;name:string;constant:string;notebook:string;category:string;label:string};
export interface VaultItemStore {
  constants(user:string):Promise<VaultConstant[]>;
  list(user:string):Promise<Record<string,unknown>[]>;
  item(id:string,user:string):Promise<VaultItemRecord|null>;
  current(id:string,user:string):Promise<{title:string;secret_data:string}|null>;
  create(user:string,title:string,encrypted:string):Promise<{id:string}|null>;
  update(id:string,user:string,title:string,encrypted:string):Promise<void>;
  delete(id:string,user:string):Promise<void>;
  assertReferencesRetained(user:string,id:string,fields:VaultCredential[]):Promise<void>;
}
export interface VaultItemHost {
  isEnabled():boolean;
  validateId(id:string):unknown;
  encrypt(payload:VaultPayload):string;
  decrypt(encrypted:string):VaultPayload;
  reject(message:string,status?:number):never;
  rejectCredential(message:string,status:number):never;
  unavailable():never;
  refreshEnvironment?(owner:string,item:string,fields:VaultCredential[]):Promise<void>;
}
