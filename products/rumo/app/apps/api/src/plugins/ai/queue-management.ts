import {Injectable,Inject,HttpException} from '@nestjs/common';
import {Db} from '../../db';
import {AccessService} from '../../access/access';
import {enforceCodexQuota} from '../../codex-limits';
import {QueueManagementUseCases} from '../../application/queue-management';
import {PostgresQueueStore} from '../../infrastructure/queue-store';
export type {QueueSettings} from '../../ports/queue-management';

@Injectable()
export class QueueManagement extends QueueManagementUseCases {
  constructor(@Inject(Db) db:Db,@Inject(AccessService) access:AccessService){
    super(new PostgresQueueStore(db),{
      isRootForAuthorization:actor=>access.isRootForAuthorization(actor),
      audit:(actor,action,target)=>access.audit(actor,action,target),
      enforceQuota:()=>enforceCodexQuota(db),
      reject:(message,status)=>{throw new HttpException(message,status)},
    });
  }
}
