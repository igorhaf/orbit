import type {Pool,QueryResultRow} from 'pg';

/** The application owns the database access contract. The host supplies its implementation. */
export const DATABASE_PORT=Symbol.for('orbit.database');
export interface DatabasePort {
  pool:Pool;
  query<T extends QueryResultRow=QueryResultRow>(sql:string,parameters?:unknown[]):Promise<T[]>;
  one<T extends QueryResultRow=QueryResultRow>(sql:string,parameters?:unknown[]):Promise<T|null>;
  onModuleDestroy():Promise<void>;
}
