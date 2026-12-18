import {createHash,timingSafeEqual} from 'node:crypto';
import {HttpException} from '@nestjs/common';
import type {Request} from 'express';

const isSpiderOperationRoute=(path:string)=>/^\/spider-operations(?:\/|$)/.test(path);
const isSpiderOperationMethod=(method:string)=>['GET','HEAD','POST'].includes(method);
export function spiderOperationsRoutePolicy(path:string,method:string){
  if(!isSpiderOperationRoute(path))return null;
  return {admission:isSpiderOperationMethod(method)?'host-service-credential':'method-not-allowed',configured:(process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN?.trim().length??0)>=32};
}
export function authorizeSpiderOperations(request:Request):boolean{
  if(!isSpiderOperationRoute(request.path))return false;
  const expected=process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN?.trim();
  if(!expected||expected.length<32)throw new HttpException({message:'A credencial operacional de rastreio não está configurada.'},503);
  const supplied=String(request.headers.authorization||'').replace(/^Bearer\s+/i,'').trim();
  const expectedHash=createHash('sha256').update(expected).digest();
  const suppliedHash=createHash('sha256').update(supplied).digest();
  if(!supplied||!timingSafeEqual(expectedHash,suppliedHash))throw new HttpException({message:'Credencial operacional inválida.'},401);
  if(!isSpiderOperationMethod(request.method))throw new HttpException({message:'Método não permitido.'},405);
  return true;
}
