import {CardLayoutsService} from '../plugins/card-layouts';
import {HttpException,Inject,Optional,Injectable} from '@nestjs/common';
import type {Request} from 'express';
import {Db} from '../db';
import {FeaturesService} from '../features';
import {assertOrbitFields,orbitArchitecture} from '../orbit-architecture';
import {CardExtensionUseCases} from '../application/card-extensions';
import {PostgresCardExtensionStore} from '../infrastructure/card-extensions-store';
import type {ExtensionReject} from '../ports/card-extensions';

const bad:ExtensionReject=(message,status=400)=>{throw new HttpException({message},status);};
@Injectable()
export class CardExtensionsService extends CardExtensionUseCases {
  constructor(@Inject(Db) db:Db,@Inject(FeaturesService) private readonly features:FeaturesService,@Optional() @Inject(CardLayoutsService) layouts?:CardLayoutsService){
    super(new PostgresCardExtensionStore(db,bad),{
      cardBoard:(cardId,userId)=>features.cardBoard(cardId,userId),
      member:(boardId,userId)=>features.member(boardId,userId),
      record:(userId,boardId,cardId,kind,body)=>features.record(userId,boardId,cardId,kind,body),
      validate:(body,kind)=>assertOrbitFields(body,kind==='customField'?['name','type','options','show_on_card']:orbitArchitecture[kind]),
      childData:layouts?(data)=>layouts.childData(data as Parameters<CardLayoutsService["childData"]>[0]):undefined,
    },bad);
  }
  user(req:Request){return this.features.user(req);}
}
