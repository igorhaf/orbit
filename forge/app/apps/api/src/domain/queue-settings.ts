export function queueSettings(preferences:Record<string,unknown>|null) {
  return {paused:preferences?.codexQueuePaused===true};
}
export function queueUpdate(actor:string,body:Record<string,unknown>,reject:(message:string,status:number)=>never){
  if(!body||Object.keys(body).some(key=>!['paused','userId'].includes(key))||typeof body.paused!=='boolean')return reject('Configuração da fila inválida.',400);
  if(body.userId!==undefined&&(typeof body.userId!=='string'||! /^[0-9a-f-]{36}$/i.test(body.userId)))return reject('Usuário inválido.',400);
  return {owner:body.userId===undefined?actor:String(body.userId),changes:{codexQueuePaused:body.paused}};
}
