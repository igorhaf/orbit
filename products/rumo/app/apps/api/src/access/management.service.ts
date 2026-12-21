import {HttpException,Inject,Injectable} from '@nestjs/common';
import {Db} from '../db';
import {AccessService,id,text} from './access';
import {AccessAdministrationUseCases} from '../application/access-administration';
import {PostgresAccessAdministrationStore} from '../infrastructure/access-administration-store';

@Injectable()
export class AccessManagement extends AccessAdministrationUseCases {
  constructor(@Inject(Db) db:Db,@Inject(AccessService) access:AccessService){
    super(new PostgresAccessAdministrationStore(db),{
      require:(actor,permission)=>access.require(actor,permission),catalog:()=>access.catalog(),privilegeCatalog:()=>access.privilegeCatalog(),
      account:user=>access.account(user),validateId:id,validateName:text,revoke:user=>access.revoke(user),
      audit:(actor,action,target)=>access.audit(actor,action,target),reject:(message,status)=>{throw new HttpException(message,status)},
    });
  }
}
