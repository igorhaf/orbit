export type LoginAccount={id:string;name:string;email:string;avatar_url:string|null;preferences:unknown;is_root:boolean;disabled:boolean;email_verified:boolean;session_version:number;mfa_enabled:boolean};
export type PasswordTokenPurpose='invite'|'verify'|'recover';
export type InviteAccount={id:string;email_verified:boolean;is_root:boolean};
export type RecoveryAccount={id:string;email:string;disabled:boolean;is_root:boolean;email_verified:boolean};
export type EmailAccount={email:string;password_hash:string;disabled:boolean};
export type AdministrativeEmailAccount={email:string;is_root:boolean;disabled:boolean};
export type PasswordToken={id:string;user_id:string;purpose:PasswordTokenPurpose};
export type EmailToken={id:string;user_id:string;target_email:string|null};
export interface AccountAuthTransaction {
  lockInvitation(email:string,emailHash:string):Promise<InviteAccount|null>;
  createInvitedUser(name:string,email:string,passwordHash:string):Promise<string>;
  renameInvitedUser(userId:string,name:string):Promise<void>;
  grantRoles(userId:string,roles:string[]):Promise<void>;
  lockRecoveryAccount(userId:string):Promise<RecoveryAccount|null>;
  lockEmailAccount(userId:string):Promise<EmailAccount|null>;
  lockAdministrativeEmailAccount(userId:string):Promise<AdministrativeEmailAccount|null>;
  emailConflict(email:string,userId:string):Promise<boolean>;
  replacePasswordToken(userId:string,tokenHash:string,purpose:PasswordTokenPurpose):Promise<void>;
  replaceEmailToken(userId:string,tokenHash:string,email:string):Promise<void>;
  passwordToken(tokenHash:string):Promise<PasswordToken|null>;
  emailToken(tokenHash:string):Promise<EmailToken|null>;
  setPassword(userId:string,passwordHash:string,purpose:PasswordTokenPurpose):Promise<void>;
  setEmail(userId:string,email:string):Promise<void>;
  consumeToken(id:string):Promise<void>;
  consumeAll(userId:string):Promise<void>;
  audit(actorId:string,action:string,target?:string):Promise<void>;
}
export interface AccountAuthStore {
  transaction<T>(operation:(tx:AccountAuthTransaction)=>Promise<T>):Promise<T>;
  rateLimit(emailHash:string):Promise<number>;
  inviteAccount(email:string):Promise<InviteAccount|null>;
  recoveryAccount(email:string):Promise<RecoveryAccount|null>;
  invalidateToken(tokenHash:string,purpose?:'change-email'):Promise<void>;
  auditInvitation(actorId:string,userId:string):Promise<void>;
  isEmailConflict(error:unknown):boolean;
}
export interface AccountAuthCrypto {
  digest(value:string):string;
  token():string;
  temporaryPassword():Promise<string>;
  hashPassword(value:string):Promise<string>;
  comparePassword(value:string,hash:string):Promise<boolean>;
}
export interface AccountAuthAuthority {
  require(actor:string,permission:string):Promise<unknown>;
  validateRoles(actor:string,roles:unknown):Promise<string[]>;
  revoke(userId:string):void;
}
export type AccountAuthReject=(message:string,status:number)=>never;
export interface AccountAuthDelivery {
  send(email:string,purpose:PasswordTokenPurpose,token:string):Promise<void>;
  warnRecoveryFailure():void;
  isUnavailable(error:unknown):boolean;
}
