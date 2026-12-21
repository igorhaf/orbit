import {ensureInvitable,invitationInput,normalizedAccountEmail,recoveryEligible,validAccountEmail,validAccountToken,validNewPassword} from '../domain/account-auth';
import type {AccountAuthAuthority,AccountAuthCrypto,AccountAuthDelivery,AccountAuthReject,AccountAuthStore} from '../ports/account-auth';
import {AccountEmailChangeUseCases} from './account-email-change';

const RATE_LIMIT=5;
export class AccountAuthLifecycleUseCases {
  private readonly emailChange:AccountEmailChangeUseCases;
  constructor(private readonly store:AccountAuthStore,private readonly access:AccountAuthAuthority,private readonly crypto:AccountAuthCrypto,private readonly delivery:AccountAuthDelivery,sendEmailChange:(email:string,token:string)=>Promise<void>,private readonly reject:AccountAuthReject){
    this.emailChange=new AccountEmailChangeUseCases(store,access,crypto,email=>this.limit(email),sendEmailChange,reject);
  }
  private async limit(email:string){return await this.store.rateLimit(this.crypto.digest(email.trim().toLowerCase()))<=RATE_LIMIT;}
  async invite(actor:string,body:Record<string,unknown>){
    await this.access.require(actor,'access.manage');
    const {email,name}=invitationInput(body,this.reject);
    if(!await this.limit(email))return this.reject('Limite de convites atingido para esta conta. Tente novamente mais tarde.',429);
    ensureInvitable(await this.store.inviteAccount(email),this.reject);
    const userId=await this.store.transaction(async tx=>{
      const existing=await tx.lockInvitation(email,this.crypto.digest(email));ensureInvitable(existing,this.reject);
      const userId=existing?.id??await tx.createInvitedUser(name,email,await this.crypto.temporaryPassword());
      if(existing)await tx.renameInvitedUser(userId,name);
      const roles=await this.access.validateRoles(actor,body.roles===undefined?['user']:body.roles);
      await tx.grantRoles(userId,roles);
      const token=this.crypto.token();await tx.replacePasswordToken(userId,this.crypto.digest(token),'invite');
      // Preserve the invitation's existing all-or-nothing SMTP behavior.
      try{await this.delivery.send(email,'invite',token);}
      catch{return this.reject('Não foi possível enviar o e-mail. Verifique a configuração SMTP e tente novamente.',503);}
      return userId;
    });
    await this.store.auditInvitation(actor,userId);return {ok:true};
  }
  requestEmailChange(userId:string,body:Record<string,unknown>){return this.emailChange.request(userId,body);}
  completeEmailChange(token:unknown){return this.emailChange.complete(token);}
  requestAdministrativeEmailChange(actor:string,targetUser:string,email:unknown){return this.emailChange.requestAdministrative(actor,targetUser,email);}
  async requestRecovery(rawEmail:unknown){
    const email=normalizedAccountEmail(rawEmail);
    if(!validAccountEmail(email)||!await this.limit(email))return {ok:true};
    const user=await this.store.recoveryAccount(email);
    if(!user||!recoveryEligible(user))return {ok:true};
    try{
      const token=await this.store.transaction(async tx=>{
        const current=await tx.lockRecoveryAccount(user.id);
        if(!current||!recoveryEligible(current)||current.email!==user.email)return null;
        const token=this.crypto.token();await tx.replacePasswordToken(user.id,this.crypto.digest(token),'recover');return token;
      });
      if(token){try{await this.delivery.send(user.email,'recover',token);}
        catch{await this.store.invalidateToken(this.crypto.digest(token));this.delivery.warnRecoveryFailure();}}
    }catch(error){if(this.delivery.isUnavailable(error)){this.delivery.warnRecoveryFailure();return {ok:true};}throw error;}
    return {ok:true};
  }
  async complete(rawToken:unknown,rawPassword:unknown){
    if(!validAccountToken(rawToken)||!validNewPassword(rawPassword))return this.reject('Token inválido ou expirado.',400);
    await this.store.transaction(async tx=>{
      const row=await tx.passwordToken(this.crypto.digest(rawToken));
      if(!row)return this.reject('Token inválido ou expirado.',400);
      await tx.setPassword(row.user_id,await this.crypto.hashPassword(rawPassword),row.purpose);
      await tx.audit(row.user_id,row.purpose==='recover'?'account.password.changed':'account.password.set');
      await tx.consumeToken(row.id);await tx.consumeAll(row.user_id);
    });
    return {ok:true};
  }
}
