import {createHash,timingSafeEqual} from 'node:crypto';
import {HttpException} from '@nestjs/common';
import type {Request} from 'express';

export function authorizeSpiderOperations(request:Request):boolean{
  if(!/^\/spider-operations(?:\/|$)/.test(request.path))return false;
  const expected=process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN?.trim();
  if(!expected||expected.length<32)throw new HttpException({message:'A credencial operacional de rastreio não está configurada.'},503);
  const supplied=String(request.headers.authorization||'').replace(/^Bearer\s+/i,'').trim();
  const expectedHash=createHash('sha256').update(expected).digest();
  const suppliedHash=createHash('sha256').update(supplied).digest();
  if(!supplied||!timingSafeEqual(expectedHash,suppliedHash))throw new HttpException({message:'Credencial operacional inválida.'},401);
  if(!['GET','HEAD','POST'].includes(request.method))throw new HttpException({message:'Método não permitido.'},405);
  return true;
}
