import {vaultConstants as credentialConstants} from '../credential-store';
import {AccessService,type AccessRequest} from '../access/access';
import {HttpException,Inject,Injectable,Optional} from '@nestjs/common';
import type {Request} from 'express';
import * as jwt from 'jsonwebtoken';
import {orbitContextRuntime} from '../runtime-identity';
import {Db} from '../db';
import {OrbitEvents} from '../orbit-events';
import {searchCards,searchCardsAdvanced,listSavedCardSearches,saveCardSearch,deleteSavedCardSearch} from '../plugins/cards-search';
import {featureId} from '../domain/features-policy';
import {FeaturesUseCases} from '../application/features';
import {PostgresFeaturesStore} from '../infrastructure/features-store';

// Retained public compatibility constant used by the existing inbound email routes.
export const SINGLE_EMAIL = 'igorhaf@gmail.com';
export const featureBad=(message:string,status=400):never=>{throw new HttpException({message},status);};
const bad=featureBad;

@Injectable()
export class FeaturesService extends FeaturesUseCases<AccessService> {
  constructor(@Inject(Db) db:Db,@Optional() @Inject(OrbitEvents) events?:OrbitEvents,@Optional() @Inject(AccessService) access?:AccessService){
    const searchHost={includeIdentity:String(orbitContextRuntime)==='prod',query:(sql:string,args?:unknown[])=>db.query(sql,args),one:(sql:string,args?:unknown[])=>db.one(sql,args),validateId:(id:string)=>featureId(id,bad),invalid:bad};
    super(new PostgresFeaturesStore(db,bad),{
      credentialConstants:user=>credentialConstants(db,user),
      search:(user,term)=>searchCards(searchHost,user,term),
      advancedSearch:(user,filters)=>searchCardsAdvanced(searchHost,user,filters),
      savedSearches:user=>listSavedCardSearches(searchHost,user),
      saveSearch:(user,body)=>saveCardSearch(searchHost,user,body),
      deleteSavedSearch:(user,id)=>deleteSavedCardSearch(searchHost,user,id),
    },bad,events,access);
  }
  user(req: Request): string {
    if((req as AccessRequest).orbitUser)return (req as AccessRequest).orbitUser!;
    const token = req.headers.authorization?.replace(/^Bearer /i, '');
    if (!token) bad('Faça login para continuar.', 401);
    try {
      const payload = jwt.verify(token!, process.env.JWT_SECRET!) as { sub: string; email?: string };
      if(typeof payload.sub!=='string')bad('Sessão inválida.',401);
      return payload.sub;
    } catch { return bad('Sessão expirada. Entre novamente.', 401); }
  }

}
