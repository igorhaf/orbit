import {Injectable,HttpException,Inject,Logger} from '@nestjs/common';
import {createHash,randomBytes} from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import {Db} from '../db';
import {AccessService} from '../access/access';
import type {AuthMailer} from '../access/auth-mailer';
import {AccountAuthLifecycleUseCases} from '../application/account-auth-lifecycle';
import {AccountEmailChangeUseCases} from '../application/account-email-change';
import {PostgresAccountAuthStore} from '../infrastructure/account-auth-store';
import type {AccountAuthCrypto} from '../ports/account-auth';

const crypto:AccountAuthCrypto={
  digest:value=>createHash('sha256').update(value).digest('hex'),
  token:()=>randomBytes(32).toString('base64url'),
  temporaryPassword:()=>bcrypt.hash(randomBytes(48).toString('base64url'),12),
  hashPassword:value=>bcrypt.hash(value,12),
  comparePassword:(value,hash)=>bcrypt.compare(value,hash),
};
const reject=(message:string,status:number):never=>{throw new HttpException(message,status);};
const webBase=()=>(process.env.WEB_ORIGIN||'http://localhost:3000').replace(/\/$/,'');
@Injectable()
export class AuthLifecycle extends AccountAuthLifecycleUseCases {
  constructor(@Inject(Db) db:Db,@Inject('AUTH_MAILER') mailer:AuthMailer,@Inject(AccessService) access:AccessService){
    const logger=new Logger(AuthLifecycle.name);
    super(new PostgresAccountAuthStore(db),access,crypto,{
      send:(email,purpose,token)=>mailer.send(email,purpose==='recover'?'Recuperação de senha Orbita':'Convite e verificação de conta Orbita',`${webBase()}/auth/${purpose==='recover'?'recover':'verify'}?token=${encodeURIComponent(token)}`),
      warnRecoveryFailure:()=>logger.warn('Falha no envio de mensagem de recuperação.'),
      isUnavailable:error=>error instanceof HttpException&&error.getStatus()===503,
    },(email,token)=>mailer.send(email,'Confirmação de novo e-mail Orbita',`${webBase()}/auth/change-email?token=${encodeURIComponent(token)}`),reject);
  }
}
export class AuthEmailChangeService extends AccountEmailChangeUseCases {
  constructor(db:Db,access:AccessService,limit:(email:string)=>Promise<boolean>,sendLink:(email:string,token:string)=>Promise<void>){
    super(new PostgresAccountAuthStore(db),access,crypto,limit,sendLink,reject);
  }
}
