import type {AccountAuthReject,InviteAccount,RecoveryAccount} from '../ports/account-auth';

export function normalizedAccountEmail(value:unknown){return typeof value==='string'?value.trim().toLowerCase():'';}
export const validAccountEmail=(value:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
export const validAccountToken=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{32,100}$/.test(value);
export const validNewPassword=(value:unknown):value is string=>typeof value==='string'&&value.length>=12&&value.length<=200;
export const recoveryEligible=(account:RecoveryAccount|null)=>Boolean(account&&!account.disabled&&(!account.is_root||account.email_verified));
export function ensureInvitable(account:InviteAccount|null,reject:AccountAuthReject){
  if(account?.is_root)return reject('Não é possível alterar a conta ROOT.',403);
  if(account?.email_verified)return reject('A conta já está ativa.',409);
}
export function invitationInput(body:Record<string,unknown>,reject:AccountAuthReject){
  const email=normalizedAccountEmail(body.email),name=typeof body.name==='string'?body.name.trim():'';
  if(!validAccountEmail(email)||!name||name.length>300||Object.keys(body).some(key=>!['email','name','roles'].includes(key)))return reject('Convite inválido.',400);
  return {email,name};
}
