import type {IntegrationReject} from '../ports/external-integration';

export function integrationId(value:unknown,label:string,reject:IntegrationReject){
  if(typeof value!=='string'||!(/^[0-9a-f-]{36}$/i.test(value)))return reject(`${label} inválido.`,400);
  return value;
}
export function dropboxText(input:unknown,label:string,max:number,reject:IntegrationReject){
  if(typeof input!=='string'||!input.trim()||input.trim().length>max)return reject(`${label} inválido.`,400);
  return input.trim();
}
export function dropboxPath(input:unknown,required:boolean,reject:IntegrationReject){
  if(input===undefined||input===null||input===''){if(required)return reject('Caminho inválido.',400);return '';}
  const result=dropboxText(input,'Caminho',4096,reject);
  if(!result.startsWith('/'))return reject("Caminho Dropbox deve começar com '/'.",400);
  return result;
}
export function githubText(input:unknown,label:string,max:number,reject:IntegrationReject){
  if(typeof input!=='string'||!input.trim()||input.length>max)return reject(`${label} inválido.`,400);
  return input.trim();
}
export function githubRepository(input:unknown,reject:IntegrationReject){
  const result=githubText(input,'Repositório',300,reject);
  if(!(/^[\w.-]+\/[\w.-]+$/.test(result)))return reject('Repositório inválido.',400);
  return result;
}
export function githubNumber(input:unknown,label:string,reject:IntegrationReject){
  const result=Number(input);
  if(!Number.isInteger(result)||result<1)return reject(`${label} inválido.`,400);
  return result;
}
