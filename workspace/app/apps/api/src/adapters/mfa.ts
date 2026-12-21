import {createHmac,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import {HttpException,Inject,Injectable} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import type {AuthMailer} from '../access/auth-mailer';
import {Db} from '../db';
import {MfaUseCases} from '../application/mfa';
import {PostgresMfaStore} from '../infrastructure/mfa-store';

@Injectable()
export class MfaService extends MfaUseCases {
  constructor(@Inject(Db) db:Db,@Inject('AUTH_MAILER') mailer:AuthMailer){
    super(new PostgresMfaStore(db),mailer,{
      challengeId:randomUUID,
      code:()=>randomInt(0,1_000_000).toString().padStart(6,'0'),
      digest:(id,code)=>createHmac('sha256',process.env.JWT_SECRET||'').update(`${id}\0${code}`).digest('hex'),
      matches:(expected,actual)=>{
        const a=Buffer.from(expected,'hex'),b=Buffer.from(actual,'hex');
        return a.length===b.length&&timingSafeEqual(a,b);
      },
      comparePassword:(value,hash)=>bcrypt.compare(value,hash),
    },(message,status)=>{throw new HttpException(message,status);});
  }
}
