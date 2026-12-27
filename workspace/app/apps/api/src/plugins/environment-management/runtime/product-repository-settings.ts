import {BadRequestException,Inject,Injectable} from '@nestjs/common';
import {Db} from '../../../db';
import type {QueryResultRow} from 'pg';

export type RepositorySettings={component_id:string;project_environment_id:string;checkout_path:string;remote_url:string|null;dev_branch:string;hom_branch:string;prod_branch:string;updated_at:string};
const components=new Set(['workspace','forge','core','gastro-oceanica','rumo']);
const branchPattern=/^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/;
function validBranch(value:unknown){return typeof value==='string'&&branchPattern.test(value)&&!value.includes('..')&&!value.includes('//')&&!value.includes('@{')&&value.split('/').every(part=>!part.startsWith('.')&&!part.toLowerCase().endsWith('.lock'))&&!value.endsWith('.')&&!value.endsWith('/')&&!value.startsWith('-')}
function validRemote(value:unknown):value is string|null{
  if(value===null||value==='')return true;
  if(typeof value!=='string'||value.length>512||/\s/.test(value))return false;
  if(/^git@[A-Za-z0-9.-]+:[A-Za-z0-9._/-]+(?:\.git)?$/.test(value))return !value.includes('..');
  try{const parsed=new URL(value);return ['https:','ssh:','git:'].includes(parsed.protocol)&&Boolean(parsed.hostname)&&!parsed.username&&!parsed.password&&!parsed.search&&!parsed.hash&&!value.includes('..')}catch{return false}
}
export function validateRepositorySettings(id:string,input:unknown){
  if(!components.has(id)||!input||typeof input!=='object'||Array.isArray(input))throw new BadRequestException('Repositório inválido.');
  const body=input as Record<string,unknown>;
  if(Object.keys(body).sort().join(',')!=='devBranch,homBranch,prodBranch,remoteUrl'||
    !validBranch(body.devBranch)||!validBranch(body.homBranch)||!validBranch(body.prodBranch)||
    new Set([body.devBranch,body.homBranch,body.prodBranch]).size!==3||!validRemote(body.remoteUrl))
    throw new BadRequestException('Remote ou branches inválidos. URLs não podem conter credenciais.');
  return {remoteUrl:body.remoteUrl===''?null:body.remoteUrl,devBranch:body.devBranch,homBranch:body.homBranch,prodBranch:body.prodBranch};
}

@Injectable()
export class ProductRepositorySettingsService{
  constructor(@Inject(Db) private db:Db){}
  list(){return this.db.query<RepositorySettings & QueryResultRow>('SELECT component_id,project_environment_id,checkout_path,remote_url,dev_branch,hom_branch,prod_branch,updated_at FROM workspace_product_repositories ORDER BY component_id')}
  async update(id:string,input:unknown,actor:string){
    const value=validateRepositorySettings(id,input);
    const rows=await this.db.query<RepositorySettings & QueryResultRow>(`UPDATE workspace_product_repositories SET remote_url=$2,dev_branch=$3,hom_branch=$4,prod_branch=$5,updated_by=$6,updated_at=now() WHERE component_id=$1 RETURNING component_id,project_environment_id,checkout_path,remote_url,dev_branch,hom_branch,prod_branch,updated_at`,[id,value.remoteUrl,value.devBranch,value.homBranch,value.prodBranch,actor]);
    if(!rows[0])throw new BadRequestException('Repositório ausente no manifesto.');
    return rows[0];
  }
}
