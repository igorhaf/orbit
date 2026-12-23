import {createHash} from 'node:crypto';
import {constants,mkdirSync,openSync,closeSync,lstatSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname,join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

export type IntegrationLossReport = {
  id: string;
  observedAt: string;
  overload: number;
  invalid: number;
  shutdown: number;
  unconfirmed: number;
};

/** An immutable local outbox for aggregate losses. Only IDs, times and counts are stored. */
export class IntegrationLossJournal {
  private db: DatabaseSync | undefined;

  constructor(private readonly path: string) {}

  private database(): DatabaseSync {
    if (this.db) return this.db;
    mkdirSync(dirname(this.path), {recursive:true, mode:0o700});
    const fd = openSync(this.path, constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY | (constants.O_NOFOLLOW ?? 0), 0o600);
    closeSync(fd);
    const file = lstatSync(this.path);
    if (!file.isFile() || file.isSymbolicLink() || (file.mode & 0o077) !== 0) throw new Error('Invalid integration loss journal file');
    const db = new DatabaseSync(this.path);
    try {
      db.exec(`PRAGMA busy_timeout=100;
        PRAGMA journal_mode=WAL;
        PRAGMA synchronous=FULL;
        CREATE TABLE IF NOT EXISTS losses (
          id TEXT PRIMARY KEY,
          observed_at TEXT NOT NULL,
          overload INTEGER NOT NULL,
          invalid INTEGER NOT NULL,
          shutdown INTEGER NOT NULL,
          unconfirmed INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS losses_observed_at ON losses(observed_at,id);`);
      this.db = db;
      return db;
    } catch (error) {
      db.close();
      throw error;
    }
  }

  append(report: IntegrationLossReport): void {
    this.database().prepare(`INSERT INTO losses(id,observed_at,overload,invalid,shutdown,unconfirmed)
      VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`).run(report.id,report.observedAt,report.overload,report.invalid,report.shutdown,report.unconfirmed);
  }

  pending(limit: number, since = ''): IntegrationLossReport[] {
    return this.database().prepare(`SELECT id,observed_at AS observedAt,overload,invalid,shutdown,unconfirmed
      FROM losses WHERE observed_at>=? ORDER BY observed_at,id LIMIT ?`).all(since,limit) as IntegrationLossReport[];
  }

  acknowledge(ids: string[]): void {
    if (ids.length) this.database().prepare('DELETE FROM losses WHERE id IN (SELECT value FROM json_each(?))').run(JSON.stringify(ids));
  }

  prune(cutoff: string): void {
    this.database().prepare(`DELETE FROM losses WHERE id IN (SELECT id FROM losses WHERE observed_at<? ORDER BY observed_at,id LIMIT 10000)`).run(cutoff);
  }

  close(): void {
    this.db?.close();
    this.db = undefined;
  }
}

/** Scope the outbox to the runtime and database target, independent of password rotation. */
export function integrationLossJournal(runtime: string): IntegrationLossJournal {
  const connection = process.env.DATABASE_URL;
  let target: string;
  try {
    const url = new URL(connection || 'postgresql://localhost');
    url.password = '';
    url.searchParams.delete('password');
    target = url.toString();
  } catch {
    target = connection || '';
  }
  const scope = createHash('sha256').update(JSON.stringify([target,process.env.PGHOST,process.env.PGPORT,process.env.PGDATABASE,process.env.PGUSER,process.env.PGOPTIONS])).digest('hex');
  const state = process.env.XDG_STATE_HOME || join(homedir(),'.local','state');
  return new IntegrationLossJournal(join(state,'orbit','integration-observation-losses',runtime,`${scope}.sqlite`));
}
