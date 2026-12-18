import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {Pool,PoolClient} from 'pg';
import {acceptsAppliedMigrationChecksumReplacement,findAppliedEquivalentMigration} from './migration-equivalence';

/** Allows a verified data conversion and its schema upgrade to commit atomically. */
export async function applyVersionedMigrations(client:PoolClient,directory=resolve(__dirname,'../sql/migrations')) {
  await client.query("SELECT set_config('search_path', quote_ident(current_schema()), true)");
  await client.query('SELECT pg_advisory_xact_lock(72641025)');
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations(version text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())');
  // The full filename is the migration identity; numeric prefixes may be shared
  // when downstream branches have independently allocated migrations.
  for(const version of (await readdir(directory)).filter(x=>/^\d+_[\w-]+\.sql$/.test(x)).sort()){
    const sql=await readFile(resolve(directory,version),'utf8');
    const checksum=createHash('sha256').update(sql).digest('hex');
    const existing=(await client.query('SELECT checksum FROM schema_migrations WHERE version=$1',[version])).rows[0];
    if(existing){if(existing.checksum!==checksum&&!acceptsAppliedMigrationChecksumReplacement(version,existing.checksum,checksum))throw new Error(`Migration changed after application: ${version}`);continue;}
    const equivalent=await findAppliedEquivalentMigration(client,version,checksum);
    if(equivalent){await client.query('INSERT INTO schema_migrations(version,checksum) VALUES($1,$2)',[version,checksum]);continue;}
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations(version,checksum) VALUES($1,$2)',[version,checksum]);
  }
}

export async function migrateVersions(pool:Pool) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await applyVersionedMigrations(client);
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
}
