import {HttpException} from '@nestjs/common';
import {forgeGatewayRequest} from './transport';

export async function callForgeCodex(payload:Record<string,unknown>,timeoutMs=35_000):Promise<unknown>{
  const secret=process.env.ORBIT_FORGE_CODEX_SECRET||'';
  const origin=process.env.ORBIT_FORGE_CODEX_ORIGIN||'';
  const allowLoopback=process.env.ORBIT_ENV==='development'&&process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP==='1';
  const unavailable=()=>new HttpException('O gateway Codex do Forge está indisponível.',503);
  let response:Response;
  try{response=await fetch(forgeGatewayRequest(origin,allowLoopback,secret,payload,timeoutMs));}
  catch{throw unavailable();}
  if(!response.ok){
    await response.body?.cancel().catch(()=>undefined);
    if([400,403,404,409,429].includes(response.status)){
      throw new HttpException('O Forge recusou a operação solicitada.',response.status);
    }
    throw unavailable();
  }
  try{return await response.json();}
  catch{throw unavailable();}
}
