import { HttpException, Inject, Injectable } from '@nestjs/common';
import { Db } from '../../db';
import { decodeDocument } from '../records/documents';
import { catalogRules } from '../../domain/rumo-olx-catalog';
import { OlxCatalog } from '../../application/rumo-olx-catalog';
import { PostgresOlxCatalog } from '../../infrastructure/rumo-olx-catalog';
const fail = (message: string, code = 400): never => {
  throw new HttpException({ message }, code);
};

export const { validateProduct, validateListing } = catalogRules(fail);
@Injectable()
export class RumoOlxService extends OlxCatalog {
  constructor(@Inject(Db) db: Db) {
    super(new PostgresOlxCatalog(db, fail), decodeDocument, fail);
  }
}
