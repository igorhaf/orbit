import {registeredSchemas} from './ucs-contract.mjs';
import {consumerProfiles} from './ucs-context.mjs';

// The CLI offers schema inspection and an opt-in, fully disposable rehearsal.
// Service hosts must inject their own pool, projections and authority checks.
export async function execute(command,args) {
  if(command!=='ucs'||args.length!==1)throw new Error('Use ucs registry|profiles|demo|cards-demo');
  if(args[0]==='registry')return {schemaVersion:1,types:registeredSchemas()};
  if(args[0]==='profiles')return {schemaVersion:1,consumers:consumerProfiles()};
  if(args[0]==='cards-demo'){
    const {rehearseCardsJson}=await import('./cards-json-fixture.mjs');
    const cleanup=[];
    try {
      return await rehearseCardsJson({after:callback=>cleanup.unshift(callback)});
    } finally {
      for(const close of cleanup)await close();
    }
  }
  if(args[0]!=='demo')throw new Error('Use ucs registry|profiles|demo|cards-demo');
  const {install}=await import('./ucs-fixture.mjs');
  const {recordChange,drainOne,reconcileEvent}=await import('./ucs-ledger.mjs');
  const {samples}=await import('./ucs-examples.mjs');
  const cleanup=[];
  try {
    const {pool,projections,git}=await install({after:callback=>cleanup.unshift(callback)});
    const item=samples().find(row=>row.type==='decision');
    const authorize=body=>body.hash===item.hash;
    const change={eventId:'demo',item,expectedVersion:0,authorize};
    const {key}=await recordChange(pool,change);
    const steps=[];
    async function snapshot(){
      const {status,schema_version,revision,attempts,git_commit,lag_seconds,gaps,desired,unconfirmed}=await reconcileEvent(pool,key,projections,authorize);
      steps.push({status,schemaVersion:schema_version,revision,attempts,commit:git_commit,lagSeconds:Number(lag_seconds),gaps,desired,unconfirmed});
    }
    await snapshot();
    await drainOne(pool,projections,authorize);
    await snapshot();
    await drainOne(pool,{...projections,index(){throw new Error('Fixture outage');}},authorize);
    await snapshot();
    // Advance only this disposable database's scheduled retry.
    await pool.query('UPDATE orbit_ucs.outbox SET available_at=now() WHERE event_key=$1',[key]);
    for(let pass=0;pass<3;pass++)await drainOne(pool,projections,authorize);
    await snapshot();
    const {replayed}=await recordChange(pool,change);
    const {rows:[totals]}=await pool.query(
      'SELECT (SELECT count(*)::int FROM orbit_ucs.artifacts) AS versions,'+
      '(SELECT count(*)::int FROM orbit_ucs.receipts) AS receipts');
    const commits=Number(git('rev-list','--all','--count'));
    const tags=git('tag','--list').split('\n').filter(Boolean).length;
    const ok=steps.at(-1).status==='reconciled' && !steps.at(-1).gaps.length &&
      replayed && commits===1 && tags===1 && totals.versions===1 && totals.receipts===4;
    return {ok,operation:'ucs-isolated-recovery',steps,replayed,commits,tags,...totals};
  } finally {
    for(const close of cleanup)await close();
  }
}
