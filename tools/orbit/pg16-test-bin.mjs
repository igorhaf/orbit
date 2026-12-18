import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join,resolve} from 'node:path';

export function pg16TestBin(){
  return resolve(process.env.ORBIT_TEST_PG16_BIN||'/usr/lib/postgresql/16/bin');
}

export function assertPostgres16TestBin(bin=pg16TestBin()){
  const postgres=join(bin,'postgres');
  if(!existsSync(postgres))throw new Error('Native PostgreSQL 16 binaries are required; ORBIT_TEST_PG16_BIN may point only to a PostgreSQL 16 build.');
  const version=execFileSync(postgres,['--version'],{encoding:'utf8',timeout:5000}).trim();
  if(!/^postgres \(PostgreSQL\) 16\./.test(version))throw new Error('PostgreSQL test binaries must be major version 16; no DATABASE_URL fallback is permitted.');
}
