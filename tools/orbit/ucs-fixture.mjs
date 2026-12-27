import {execFileSync} from 'node:child_process';
import {coreSource} from './host-sources.mjs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {isolatedPostgres,createCardFixture} from './pg16-fixture.mjs';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {ledgerDDL} from './ucs-ledger.mjs';
import {localProjections} from './ucs-projections.mjs';

export async function install(t){
  const pool=await isolatedPostgres(t);
  await createCardFixture(pool);
  await pool.query(readFileSync(join(coreSource,'../sql/migrations/157_card_revisions.sql'),'utf8'));
  await pool.query(ledgerDDL);
  const dir=mkdtempSync(join(tmpdir(),'orbit-ucs-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8'}).trim();
  git('init','--bare','--quiet');
  const projections=localProjections(dir,dir);
  return {pool,dir,git,projections};
}
