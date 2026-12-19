import {HttpException} from '@nestjs/common';
import {readFileSync} from 'node:fs';
import {parse} from 'dotenv';
import {beginIntegrationObservation,type IntegrationObserver} from '../integration-observation';

export type TrelloBoard={id:string;name:string;closed?:boolean;url?:string};
export type TrelloList={id:string;name:string;closed?:boolean;pos?:number;idBoard?:string};
export type TrelloCard={id:string;name:string;desc?:string;due?:string|null;closed?:boolean;dateLastActivity?:string;pos?:number;idList?:string};
export class TrelloRequestError extends HttpException {
  constructor(message:string,readonly outcome:'rejected'|'unknown',status=502){super({message},status);}
}
export function trelloId(value:unknown,label:string):string{
  if(typeof value!=='string'||!/^[A-Za-z0-9]{1,64}$/.test(value))throw new HttpException({message:`${label} inválido.`},400);
  return value;
}

/** Credentials are host-owned. Explicit external config is read without mutating process.env. */
export class TrelloClient {
  private file?:Record<string,string>;
  constructor(private readonly env:NodeJS.ProcessEnv=process.env,private readonly transport:typeof fetch=(...args)=>fetch(...args),private readonly observer?:IntegrationObserver){}
  private credentials(){
    if(this.file===undefined){
      this.file={};
      if(this.env.TRELLO_CONFIG_PATH&&(!this.env.TRELLO_KEY||!this.env.TRELLO_TOKEN)){
        try{this.file=parse(readFileSync(this.env.TRELLO_CONFIG_PATH));}
        catch{/* Missing configuration is reported without exposing the path. */}
      }
    }
    const key=this.env.TRELLO_KEY||this.file.TRELLO_KEY;
    const token=this.env.TRELLO_TOKEN||this.file.TRELLO_TOKEN;
    if(!key||!token)throw new TrelloRequestError('A integração do Trello não está configurada no servidor.','rejected',503);
    return {key,token};
  }
  assertConfigured(){this.credentials();}
  configured(){try{this.credentials();return true;}catch{return false;}}
  async request<T>(path:string,method:'GET'|'POST'|'PUT'|'DELETE'='GET',data:Record<string,string>={}):Promise<T>{
    const credentials=this.credentials();
    // Paths are built only from validated IDs and fixed resource names.
    if(!/^[A-Za-z0-9]+(?:\/[A-Za-z0-9]+)*$/.test(path))throw new TrelloRequestError('Recurso Trello inválido.','rejected',400);
    const query=new URLSearchParams({...(method==='GET'?data:{}),...credentials});
    const body=method==='POST'||method==='PUT'?new URLSearchParams(data):undefined;
    const finish=beginIntegrationObservation(this.observer,'trello',method,body?Buffer.byteLength(body.toString()):0);
    let response:Response;
    try{
      response=await this.transport(`https://api.trello.com/1/${path}?${query}`,{
        method,redirect:'error',signal:AbortSignal.timeout(15_000),
        headers:{...(method==='POST'||method==='PUT'?{'content-type':'application/x-www-form-urlencoded'}:{}),'X-Trello-Client-Identifier':'orbit-trello-sync'},
        body,
      });
    }catch{finish(null,null,true);throw new TrelloRequestError('Não foi possível conectar ao Trello.','unknown');}
    if(!response.ok){finish(response.status,null,true);throw new TrelloRequestError(
      response.status===404?'Recurso do Trello não encontrado.':'O Trello recusou a sincronização.',
      [400,401,403,404,422].includes(response.status)?'rejected':'unknown',
    );}
    let responseBytes:number|null=null;
    try{
      const bytes=await response.arrayBuffer();responseBytes=bytes.byteLength;
      const result=JSON.parse(new TextDecoder().decode(bytes)) as T;
      finish(response.status,responseBytes,false);return result;
    }catch{finish(response.status,responseBytes,true);throw new TrelloRequestError('Resposta inválida do Trello.','unknown');}
  }
}
