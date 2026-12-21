import {Inject,Injectable,HttpException} from '@nestjs/common';
import {Db} from '../../db';
import {AccessService} from '../../access/access';
import {LabelsUseCases} from '../../application/labels';
import {PostgresLabelStore} from '../../infrastructure/label-store';

export function rejectLabel(message:string,status=400):never{throw new HttpException({message},status)}
@Injectable()
export class LabelsManagerService extends LabelsUseCases {
  constructor(@Inject(Db) db:Db,@Inject(AccessService) access:AccessService){
    super(new PostgresLabelStore(db),{canWrite:(board,user)=>access.boardPermission(board,user,'boards.write'),reject:rejectLabel});
  }
}
