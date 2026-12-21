import type {LoginAccount} from './account-auth';

export type MfaPurpose='login'|'enable'|'disable';
export type MfaAccount={email:string;email_verified:boolean;mfa_enabled:boolean;session_version:number};
export type MfaPasswordAccount={password_hash:string;mfa_enabled:boolean;email_verified:boolean;session_version:number};
export type MfaChallenge=LoginAccount&{user_id:string;purpose:MfaPurpose;code_hash:string;attempts:number;expires_at:Date;consumed_at:Date|null;challenge_session_version:number};
export interface MfaTransaction {
  lockAccount(userId:string):Promise<MfaAccount|null>;
  lockIssuance(userId:string,purpose:MfaPurpose):Promise<void>;
  prune(retentionDays:number):Promise<void>;
  countRecent(userId:string,purpose:MfaPurpose):Promise<number>;
  replaceChallenge(id:string,userId:string,purpose:MfaPurpose,hash:string,version:number):Promise<void>;
  lockChallengeOwner(id:string):Promise<MfaChallenge|null>;
  lockedChallenge(id:string,userId:string):Promise<MfaChallenge|null>;
  invalidAttempt(id:string,maximum:number):Promise<void>;
  consume(id:string):Promise<void>;
  changeState(userId:string,enabled:boolean):Promise<void>;
}
export interface MfaStore {
  transaction<T>(operation:(tx:MfaTransaction)=>Promise<T>):Promise<T>;
  passwordAccount(userId:string):Promise<MfaPasswordAccount|null>;
  challengePurpose(id:string,userId:string):Promise<{purpose:'enable'|'disable'}|null>;
  status(userId:string):Promise<{mfa_enabled:boolean}|null>;
  invalidate(id:string):Promise<void>;
}
export interface MfaCrypto {
  challengeId():string;
  code():string;
  digest(id:string,code:string):string;
  matches(expected:string,actual:string):boolean;
  comparePassword(value:string,hash:string):Promise<boolean>;
}
export type MfaReject=(message:string,status:number)=>never;
