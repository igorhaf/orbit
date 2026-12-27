import {BadRequestException,Inject,Injectable} from '@nestjs/common';
import {Db} from '../../../db';
import {isDevRepositoryTarget} from '../../../execution/forge-run-contract';
import type {PoolClient,QueryResultRow} from 'pg';

export type RepositorySettings={component_id:string;project_environment_id:string;checkout_path:string;remote_url:string|null;dev_branch:string;hom_branch:string;prod_branch:string;updated_at:string};
const components=new Map([['workspace','orbit'],['forge','orbit-dev'],['core','core'],['gastro-oceanica','gastro-oceanica'],['rumo','rumo']]);
const branchPattern=/^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/;
function validBranch(value:unknown){return typeof value==='string'&&branchPattern.test(value)&&value!=='HEAD'&&!value.includes('..')&&!value.includes('//')&&!value.includes('@{')&&value.split('/').every(part=>!part.startsWith('.')&&!part.toLowerCase().endsWith('.lock'))&&!value.endsWith('.')&&!value.endsWith('/')&&!value.startsWith('-')}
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
    !isDevRepositoryTarget({componentId:id,projectEnvironmentId:components.get(id),checkoutPath:`products/dev/${id}`,stage:'dev',branch:body.devBranch})||!validBranch(body.homBranch)||!validBranch(body.prodBranch)||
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

export async function repositoryTarget(client:PoolClient,boardId:string){
  const {rows}=await client.query<RepositorySettings>(`SELECT r.component_id,r.project_environment_id,r.checkout_path,r.dev_branch,r.hom_branch,r.prod_branch
    FROM boards b JOIN workspace_product_repositories r ON r.project_environment_id=b.project_environment_id
    WHERE b.id=$1 FOR SHARE OF r`,[boardId]);
  const row=rows[0];
  if(rows.length!==1||components.get(row.component_id)!==row.project_environment_id||row.checkout_path!==`products/${row.component_id}`||
     row.dev_branch===row.hom_branch||row.dev_branch===row.prod_branch)throw new BadRequestException('Destino DEV ausente ou ambíguo.');
  const target={componentId:row.component_id,projectEnvironmentId:row.project_environment_id,checkoutPath:`products/dev/${row.component_id}`,stage:'dev',branch:row.dev_branch};
  if(!isDevRepositoryTarget(target))throw new BadRequestException('Destino DEV inválido.');
  return target;
}
export function repositoryDispatchHost(){
  const mode=process.env.ORBIT_PRODUCT_REPOSITORY_DISPATCH;
  if(mode===undefined||mode==='disabled')return {};
  if(mode!=='enabled')throw new Error('Modo de despacho de repositórios inválido.');
  return {repositoryTarget};
}
