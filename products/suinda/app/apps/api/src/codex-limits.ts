import type { Db } from './db';

const cleanupByDatabase=new WeakMap<Db,Promise<void>>();

/** Retires old automatic quota pauses. It never starts Codex or reads account limits. */
export async function enforceCodexQuota(db:Db):Promise<void>{
  let pending=cleanupByDatabase.get(db);
  if(!pending){
    pending=db.query(`UPDATE users SET preferences=(COALESCE(preferences,'{}'::jsonb)-'codexQuotaKey'-'codexQueueAutoPaused'-'codexQueueAutoResume') ||
      CASE WHEN COALESCE(preferences->>'codexQueueAutoPaused','false')='true' THEN '{"codexQueuePaused":false}'::jsonb ELSE '{}'::jsonb END
      WHERE COALESCE(preferences->>'codexQueueAutoPaused','false')='true' OR COALESCE(preferences->>'codexQuotaKey','')<>''`).then(()=>undefined);
    cleanupByDatabase.set(db,pending);
  }
  try{await pending}catch(error){cleanupByDatabase.delete(db);throw error}
}
