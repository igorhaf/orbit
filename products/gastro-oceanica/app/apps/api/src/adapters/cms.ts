import { Injectable, Inject, HttpException } from '@nestjs/common';
import { Db } from '../db';
import { CmsCases } from '../application/cms';
import { PostgresCmsStore } from '../infrastructure/cms';
const fail = (message: string, status = 400): never => {
  throw new HttpException({ message }, status);
};
@Injectable()
export class CmsService extends CmsCases {
  constructor(@Inject(Db) db: Db) {
    super(new PostgresCmsStore(db, fail), fail);
  }
}
