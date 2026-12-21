import type {AuthMailer} from '../access/auth-mailer';
import type {LoginAccount} from '../ports/account-auth';
import {challengeAccount,challengeIsCurrent,mfaStateAllows,validMfaCode,validMfaId} from '../domain/mfa';
import type {MfaCrypto,MfaPurpose,MfaReject,MfaStore} from '../ports/mfa';

const MFA_CHALLENGE_HOURLY_LIMIT=5;
const MFA_CHALLENGE_RETENTION_DAYS=30;
const MFA_MAX_ATTEMPTS=5;
export class MfaUseCases {
  constructor(private readonly store:MfaStore,private readonly mailer:AuthMailer,private readonly crypto:MfaCrypto,private readonly reject:MfaReject){}
  private invalid():never{return this.reject('Código inválido ou expirado.',401);}
  private async sendCode(userId:string,purpose:MfaPurpose,expectedSessionVersion?:number){
    const challengeId=this.crypto.challengeId(),code=this.crypto.code();
    const account=await this.store.transaction(async tx=>{
      const account=await tx.lockAccount(userId);
      if(!account||!account.email_verified)return this.reject('Confirme o e-mail da conta antes de configurar a verificação em duas etapas.',409);
      if(expectedSessionVersion!==undefined&&account.session_version!==expectedSessionVersion)return this.reject('A sessão mudou. Autentique-se novamente.',401);
      if(!mfaStateAllows(account,purpose))return this.reject('O estado da verificação em duas etapas mudou. Atualize a página e tente novamente.',409);
      await tx.lockIssuance(userId,purpose);await tx.prune(MFA_CHALLENGE_RETENTION_DAYS);
      if(await tx.countRecent(userId,purpose)>=MFA_CHALLENGE_HOURLY_LIMIT)return this.reject('Limite de códigos de verificação atingido. Tente novamente mais tarde.',429);
      await tx.replaceChallenge(challengeId,userId,purpose,this.crypto.digest(challengeId,code),account.session_version);
      return account;
    });
    try{
      if(!this.mailer.sendMessage)throw new Error('O serviço de e-mail não oferece envio de códigos.');
      const subject=purpose==='login'?'Código de acesso Orbita':'Confirmação da verificação em duas etapas Orbita';
      await this.mailer.sendMessage([account.email],subject,`Seu código Orbita é ${code}. Ele expira em 10 minutos e só pode ser usado uma vez. Se você não solicitou este código, ignore esta mensagem.`);
    }catch{await this.store.invalidate(challengeId);return this.reject('Não foi possível enviar o código. Verifique a configuração de e-mail e tente novamente.',503);}
    return {challenge_id:challengeId,email_hint:account.email.replace(/^(.).+(@.*)$/,'$1•••$2')};
  }
  requestLogin(userId:string,expectedSessionVersion?:number){return this.sendCode(userId,'login',expectedSessionVersion);}
  async requestChange(userId:string,body:Record<string,unknown>){
    if(Object.keys(body).some(key=>!['action','current_password'].includes(key)))return this.reject('Solicitação inválida.',400);
    const action=body.action==='enable'||body.action==='disable'?body.action:null;
    if(!action)return this.reject('Ação de segurança inválida.',400);
    if(typeof body.current_password!=='string'||body.current_password.length>200)return this.reject('Informe a senha atual.',400);
    const account=await this.store.passwordAccount(userId);
    if(!account||!await this.crypto.comparePassword(body.current_password,account.password_hash))return this.reject('A senha atual está incorreta.',401);
    if(!account.email_verified)return this.reject('Confirme o e-mail da conta antes de configurar a verificação em duas etapas.',409);
    if(!mfaStateAllows(account,action))return this.reject('A verificação em duas etapas já está nesse estado.',409);
    return {action,...await this.sendCode(userId,action,account.session_version)};
  }
  async completeChallenge(challengeIdInput:unknown,codeInput:unknown,purpose:MfaPurpose,userId?:string):Promise<LoginAccount|null>{
    if(!validMfaId(challengeIdInput)||!validMfaCode(codeInput))return this.invalid();
    const account=await this.store.transaction(async tx=>{
      const owner=await tx.lockChallengeOwner(challengeIdInput);if(!owner)return this.invalid();
      const row=await tx.lockedChallenge(challengeIdInput,owner.user_id);
      if(!challengeIsCurrent(row,purpose,userId,Date.now()))return this.invalid();
      if(!this.crypto.matches(row.code_hash,this.crypto.digest(challengeIdInput,codeInput))){
        await tx.invalidAttempt(row.id,MFA_MAX_ATTEMPTS);
        // Return after commit so the failed attempt is retained.
        return null;
      }
      await tx.consume(row.id);
      if(purpose==='enable'||purpose==='disable')await tx.changeState(row.user_id,purpose==='enable');
      return challengeAccount(row,purpose);
    });
    if(!account)return this.invalid();
    return account;
  }
  async confirmChange(userId:string,body:Record<string,unknown>){
    if(Object.keys(body).some(key=>!['challenge_id','code'].includes(key)))return this.reject('Solicitação inválida.',400);
    if(!validMfaId(body.challenge_id))return this.invalid();
    const challenge=await this.store.challengePurpose(body.challenge_id,userId);
    if(!challenge)return this.invalid();
    const account=await this.completeChallenge(body.challenge_id,body.code,challenge.purpose,userId);
    return {enabled:Boolean(account?.mfa_enabled)};
  }
  async status(userId:string){const account=await this.store.status(userId);if(!account)return this.reject('Conta não encontrada.',404);return {enabled:Boolean(account.mfa_enabled)};}
}
