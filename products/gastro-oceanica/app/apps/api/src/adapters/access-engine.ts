import {HttpException,Inject,Injectable} from '@nestjs/common';
import {AsyncLocalStorage} from 'node:async_hooks';
import type {Request} from 'express';
import type {QueryResultRow} from 'pg';
import * as jwt from 'jsonwebtoken';
import * as bcrypt from 'bcryptjs';
import {Db} from '../db';
import {AccessAuthority} from '../application/access-engine';
import {PostgresAccessStore} from '../infrastructure/access-engine-store';
import {accessId,accessText} from '../domain/access-engine-policy';
import {accessHostPolicy} from '../access/access-host-policy';
import {isInventoryRoute} from '../access/environment-inventory-auth';
import {simulatedDemoContext} from '../access/profile-simulation-core';
import {withProfileSimulationPluginExamples} from '../access/profile-simulation-plugins';
import {orbitProductName} from '../orbit-architecture';
import type {ContextQueryClient} from '../execution/context-manifest';
import {corePrivileges,permissionForRoute} from '../access/privileges';
import type {AccessSimulation,AccessAuthorityHost} from '../ports/access-engine';

export const permissions=corePrivileges.map(p=>p.id);
export type AccessRequest=Request & {orbitActor?:string;orbitUser?:string;orbitSessionVersion?:number;orbitDemoUser?:unknown};
export function deny(message='Acesso não autorizado.',status=403):never{throw new HttpException({message},status);}
export function text(value:unknown,max=120){return accessText(value,max,deny);}
export function id(value:unknown){return accessId(value,deny);}
export function allowed(root:boolean,granted:string[],permission:string){return root||granted.includes(permission);}
export const routePermission=permissionForRoute;

@Injectable()
export class AccessService extends AccessAuthority {
 constructor(@Inject(Db) db:Db){
  const storage=new AsyncLocalStorage<{profileSimulation?:AccessSimulation}>();
  const host:AccessAuthorityHost={
   ...accessHostPolicy,isInventoryRoute,
   verifySession(token){try{return jwt.verify(token,process.env.JWT_SECRET!) as jwt.JwtPayload as {sub:unknown;version:unknown};}catch{return deny('Sessão expirada.',401);}},
   hashPassword:password=>bcrypt.hash(password,12),
   demo:(profile,effective,plugins)=>withProfileSimulationPluginExamples(simulatedDemoContext(profile,[...effective],orbitProductName),plugins,{roleId:profile.id,roleName:profile.name,permissions:effective}),
  };
  super(new PostgresAccessStore(db,deny),{run:callback=>storage.run({},callback),current:()=>storage.getStore()},host,deny);
 }
 async editorialPermissions(db:ContextQueryClient,user:string){
  const query=async<T extends QueryResultRow>(sql:string,parameters:unknown[]=[]):Promise<T[]>=>{
   const result:unknown=await db.query(sql,parameters);
   if(Array.isArray(result))return result;
   if(result&&typeof result==='object'&&'rows' in result&&Array.isArray(result.rows))return result.rows;
   throw new Error('Resultado SQL de autorização editorial inválido.');
  };
  return this.editorialPermissionsFromStore(new PostgresAccessStore({query,one:async<T extends QueryResultRow>(sql:string,parameters:unknown[]=[]):Promise<T|null>=>(await query<T>(sql,parameters))[0]??null},deny),user);
 }
}
