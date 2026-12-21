import {normalizedAccountEmail,validAccountEmail,validAccountToken} from '../domain/account-auth';
import type {AccountAuthAuthority,AccountAuthCrypto,AccountAuthReject,AccountAuthStore,AccountAuthTransaction} from '../ports/account-auth';

export class AccountEmailChangeUseCases {
  constructor(private readonly store:AccountAuthStore,private readonly access:AccountAuthAuthority,private readonly crypto:AccountAuthCrypto,private readonly limit:(email:string)=>Promise<boolean>,private readonly sendLink:(email:string,token:string)=>Promise<void>,private readonly reject:AccountAuthReject){}
  private async checkConflict(tx:AccountAuthTransaction,email:string,userId:string){
    if(await tx.emailConflict(email,userId))return this.reject('Este e-mail já está em uso.',409);
  }
  private async send(email:string,token:string){
    try{await this.sendLink(email,token);}
    catch{await this.store.invalidateToken(this.crypto.digest(token),'change-email');return this.reject('Não foi possível enviar a confirmação. Verifique o envio de e-mail e tente novamente.',503);}
  }
  async request(userId:string,body:Record<string,unknown>){
    if(Object.keys(body).some(key=>!['email','current_password'].includes(key)))return this.reject('Solicitação inválida.',400);
    const email=normalizedAccountEmail(body.email),password=typeof body.current_password==='string'?body.current_password:'';
    if(!validAccountEmail(email)||email.length>320||password.length<1||password.length>200)return this.reject('Informe um novo e-mail válido e sua senha atual.',400);
    if(!await this.limit(email))return this.reject('Limite de solicitações atingido para este e-mail. Tente novamente mais tarde.',429);
    const token=await this.store.transaction(async tx=>{
      const account=await tx.lockEmailAccount(userId);
      if(!account||account.disabled)return this.reject('Sessão inválida.',401);
      if(!await this.crypto.comparePassword(password,account.password_hash))return this.reject('A senha atual está incorreta.',400);
      if(email===account.email.toLowerCase())return this.reject('Informe um endereço diferente do atual.',409);
      await this.checkConflict(tx,email,userId);
      const token=this.crypto.token();await tx.replaceEmailToken(userId,this.crypto.digest(token),email);
      await tx.audit(userId,'account.email_change.requested');return token;
    });
    await this.send(email,token);return {ok:true};
  }
  async complete(rawToken:unknown){
    if(!validAccountToken(rawToken))return this.reject('Link inválido, expirado ou já utilizado.',400);
    let userId:string;
    try{userId=await this.store.transaction(async tx=>{
      const row=await tx.emailToken(this.crypto.digest(rawToken));
      if(!row?.target_email)return this.reject('Link inválido, expirado ou já utilizado.',400);
      if(await tx.emailConflict(row.target_email,row.user_id))return this.reject('Este e-mail já está em uso. Solicite outra alteração.',409);
      await tx.setEmail(row.user_id,row.target_email);await tx.consumeAll(row.user_id);
      await tx.audit(row.user_id,'account.email_change.completed');return row.user_id;
    });}catch(error){if(this.store.isEmailConflict(error))return this.reject('Este e-mail já está em uso. Solicite outra alteração.',409);throw error;}
    this.access.revoke(userId);return {ok:true};
  }
  async requestAdministrative(actor:string,targetUser:string,rawEmail:unknown){
    await this.access.require(actor,'access.manage');
    if(typeof targetUser!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetUser))return this.reject('ID inválido.',400);
    const email=normalizedAccountEmail(rawEmail);
    if(!validAccountEmail(email)||email.length>320)return this.reject('Informe um e-mail válido.',400);
    const token=await this.store.transaction(async tx=>{
      const target=await tx.lockAdministrativeEmailAccount(targetUser);
      if(!target)return this.reject('Usuário não encontrado.',404);
      if(target.is_root)return this.reject('A conta ROOT é protegida.',403);
      if(target.disabled)return this.reject('Reative a conta antes de solicitar a troca de e-mail.',409);
      if(email===target.email.toLowerCase())return this.reject('O endereço informado já é o e-mail atual.',409);
      await this.checkConflict(tx,email,targetUser);
      if(!await this.limit(email))return this.reject('Limite de solicitações atingido para este e-mail. Tente novamente mais tarde.',429);
      const token=this.crypto.token();await tx.replaceEmailToken(targetUser,this.crypto.digest(token),email);
      await tx.audit(actor,'account.email_change.admin_requested',targetUser);return token;
    });
    await this.send(email,token);return {ok:true};
  }
}
