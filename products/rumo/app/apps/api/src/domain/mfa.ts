import type {MfaAccount,MfaChallenge,MfaPurpose} from '../ports/mfa';
import type {LoginAccount} from '../ports/account-auth';

export const validMfaId=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const validMfaCode=(value:unknown):value is string=>typeof value==='string'&&/^\d{6}$/.test(value);
export function mfaStateAllows(account:Pick<MfaAccount,'mfa_enabled'>,purpose:MfaPurpose){
  return purpose==='enable'?!account.mfa_enabled:account.mfa_enabled;
}
export function challengeIsCurrent(row:MfaChallenge|null,purpose:MfaPurpose,userId:string|undefined,now:number):row is MfaChallenge{
  return Boolean(row&&row.purpose===purpose&&(!userId||row.user_id===userId)&&!row.disabled&&row.email_verified&&!row.consumed_at&&row.challenge_session_version===row.session_version&&new Date(row.expires_at).getTime()>now&&mfaStateAllows(row,purpose));
}
export function challengeAccount(row:MfaChallenge,purpose:MfaPurpose):LoginAccount{
  return {id:row.user_id,name:row.name,email:row.email,avatar_url:row.avatar_url,preferences:row.preferences,is_root:row.is_root,disabled:row.disabled,email_verified:row.email_verified,session_version:row.session_version,mfa_enabled:purpose==='enable'?true:purpose==='disable'?false:row.mfa_enabled};
}
