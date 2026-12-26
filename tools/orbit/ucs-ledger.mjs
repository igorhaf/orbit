import {readFileSync} from 'node:fs';
import {canonical,digest,validateEnvelope} from './ucs-contract.mjs';
import {projectContext} from './ucs-context.mjs';
import {ProjectionConflict} from './ucs-projections.mjs';
import {consistencyReport} from './consistency.mjs';
import {reconcileDesiredState} from './desired-state.mjs';

export const ledgerDDL=readFileSync(new URL('./ucs-ledger.sql',import.meta.url),'utf8');

async function transaction(pool,operation) {
  const client=await pool.connect();
  let discard=false;
  try {
    await client.query('BEGIN');
    const result=await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(()=>{discard=true;});
    throw error;
  } finally {client.release(discard);}
}
const idPattern=/^[a-z0-9][a-z0-9_-]{0,79}$/;
const eventPattern=/^[a-f0-9]{64}$/;
const streamOf = body => digest({scope:body.scope,type:body.type,id:body.id});

// The transaction caller may update the local aggregate using the same client.
// No dispatch (including Git or provider I/O) belongs in this callback.
export async function recordChange(pool,input) {
  return transaction(pool,client=>appendChange(client,input));
}

// A trusted host can append related artifacts and update the corresponding
// domain projection in a single SQL transaction. No Git I/O in the callback.
export async function changeSet(pool,apply){
  return transaction(pool,client=>apply(client,input=>appendChange(client,input)));
}

async function appendChange(client,{eventId,item,expectedVersion,authorize,mutate}){
  const body=validateEnvelope(JSON.parse(canonical(item)));
  if(!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(body.scope.runtimeId) || body.scope.runtimeId==='shared')
    throw new Error('Operational scope requires a physical runtime');
  if(typeof eventId!=='string'||!idPattern.test(eventId) || authorize(body,'record')!==true ||
      !Number.isInteger(expectedVersion)||expectedVersion!==body.version-1)
    throw new Error('UCS write precondition failed');
  const stream=streamOf(body),key=digest({scope:body.scope,eventId});
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[stream]);
  const replay=(await client.query('SELECT digest FROM orbit_ucs.artifacts WHERE event_key=$1',[key])).rows[0];
  if(replay){
    if(replay.digest!==body.hash)throw new Error('Conflicting idempotency key');
    return {key,stream,replayed:true,version:body.version};
  }
  const previous=(await client.query('SELECT revision FROM orbit_ucs.artifacts WHERE stream=$1 ORDER BY revision DESC LIMIT 1',[stream])).rows[0];
  if((previous?.revision??0)!==expectedVersion)throw new Error('Stale operational revision');
  const raw=canonical(body);
  await client.query('INSERT INTO orbit_ucs.artifacts(stream,revision,event_key,digest,body,size_bytes) VALUES($1,$2,$3,$4,$5,$6)',
    [stream,body.version,key,body.hash,raw,Buffer.byteLength(raw)]);
  if(mutate)await mutate(client,body);
  if(body.type==='card' && body.origin.source==='cards'){
    const stored=(await client.query(
      "SELECT snapshot,content_hash,encode(sha256(convert_to(snapshot::text,'UTF8')),'hex') AS actual "+
      'FROM card_revisions WHERE card_id=$1 AND revision=$2',[body.id,body.version])).rows[0];
    if(!stored || stored.content_hash!==stored.actual || stored.snapshot.title!==body.payload.title ||
        stored.snapshot.description!==body.payload.description) throw new Error('Card revision binding failed');
  }
  await client.query('INSERT INTO orbit_ucs.outbox(event_key) VALUES($1)',[key]);
  return {key,stream,replayed:false,version:body.version};
}

export async function persistManifest(pool,{projection,manifest,manifestHash}) {
  if(!projection || digest(projection)!==manifest.composition ||
    canonical(manifest.entries)!==canonical(projection.entries) ||
    canonical(manifest.bodies)!==canonical(projection.bodies.map(body=>digest(body.payload))) ||
    projection.bodies.some(body=>body.hash!==digest(body.payload)))throw new Error('Invalid delivery content');
  if(digest(manifest)!==manifestHash || !manifest.entries.every(entry=>entry.hash && !entry.payload) ||
     !manifest.bodies.every(hash=>/^[a-f0-9]{64}$/.test(hash)))
    throw new Error('Invalid manifest receipt');
  await pool.query('INSERT INTO orbit_ucs.manifests(fingerprint,receipt) VALUES($1,$2) ON CONFLICT DO NOTHING',
    [manifestHash,canonical(manifest)]);
  return manifestHash;
}

const selectEvent='SELECT a.*,o.* FROM orbit_ucs.artifacts a JOIN orbit_ucs.outbox o USING(event_key) ';
const lockEvent=selectEvent+'WHERE o.event_key=$1 FOR UPDATE OF o';
const alias = event => ({runtime:event.body.scope.runtimeId,key:'ucs_'+event.digest});

async function observe(client,event,projections) {
  const {body,git_commit:expected,index_hash:indexHash}=event;
  validateEnvelope(body);
  if(streamOf(body)!==event.stream || event.digest!==body.hash || body.version!==event.revision ||
     Buffer.byteLength(canonical(body))!==event.size_bytes) throw new ProjectionConflict();
  const receipts=(await client.query('SELECT destination,fingerprint FROM orbit_ucs.receipts WHERE event_key=$1',[event.event_key])).rows;
  const recorded=new Map(receipts.map(item=>[item.destination,item.fingerprint]));
  const actual=new Map();
  if(body.approval==='approved'){
    const tip=projections.git(event,false);
    actual.set('git',tip?.commit??null);
    const index=tip ? projections.index(event,tip.commit,false) : null;
    actual.set('oke',index);
    for(const role of ['atlas','portal'])
      actual.set(role,index?projections.view(role,event,tip.commit,index,false):null);
    if((expected && tip && expected!==tip.commit)||(indexHash && index && indexHash!==index))throw new ProjectionConflict();
  }
  const gaps=[],unconfirmed=[];
  for(const [destination,observed] of actual){
    const receipt=recorded.get(destination);
    if(receipt && observed && receipt!==observed)throw new ProjectionConflict();
    if(!observed)gaps.push(destination);
    else if(!receipt)unconfirmed.push(destination);
  }
  const pending=gaps.length+unconfirmed.length>0;
  const target=alias(event);
  const records=[{record:{...target,digest:event.digest,revision:event.revision},path:'ucs/'+event.digest,
    status:pending?'stale':'current',sourceObservations:[...actual].map(([path,observedHash])=>({
      path,expectedHash:recorded.get(path)??null,observedHash,status:!observedHash?'unavailable':recorded.has(path)?'current':'changed'}))}];
  const report=consistencyReport(records,null,[target]);
  const desired={schemaVersion:1,authority:'proposal',source:'ucs-artifact-registry',
    sharedPackages:[],runtimes:[{id:target.runtime}],knowledgeRecords:[target]};
  // A scoped operational observation, never a release or live-runtime authorization.
  const psr={schemaVersion:1,operation:'project-state',declaredSharedPackages:[],runtimes:[{id:target.runtime,findings:[]}]};
  const dsr=reconcileDesiredState(desired,psr,report);
  return {gaps,unconfirmed,consistency:report.summary,desired:dsr.state,
    discrepancies:dsr.discrepancies.map(item=>item.kind),actions:dsr.actions.map(item=>item.kind)};
}

async function receipt(client,event,destination,fingerprint){
  const {rows}=await client.query('INSERT INTO orbit_ucs.receipts(event_key,destination,fingerprint) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING fingerprint',
    [event.event_key,destination,fingerprint]);
  if(!rows.length){
    const result=await client.query('SELECT fingerprint FROM orbit_ucs.receipts WHERE event_key=$1 AND destination=$2',[event.event_key,destination]);
    if(result.rows[0]?.fingerprint!==fingerprint)throw new ProjectionConflict();
  }
}

async function deliver(client,event,projections){

  // Read before write, even when the previous process died without an SQL receipt.
  const {commit,ref}=projections.git(event,true);
  await receipt(client,event,'git',commit);
  Object.assign(event,{git_commit:commit,git_ref:ref});
  if(event.status==='pending' || event.status==='failed')return 'written';
  const indexHash=projections.index(event,commit,true);
  await receipt(client,event,'oke',indexHash);
  event.index_hash=indexHash;
  if(event.status==='written')return 'indexed';
  for(const role of ['atlas','portal']){
    const hash=projections.view(role,event,commit,indexHash,true);
    await receipt(client,event,role,hash);
  }
  return 'reconciled';
}

async function update(client,event,status,attempts,error=null){
  const {rows}=await client.query(
    "UPDATE orbit_ucs.outbox SET status=$2, attempts=$3,git_commit=$4,git_ref=$5,index_hash=$6,error_code=$7,"+
    "updated_at=clock_timestamp(), available_at=clock_timestamp()+make_interval(secs=>CASE WHEN $2='failed' THEN (1 << $3::int) ELSE 0 END) "+
    "WHERE event_key=$1 RETURNING event_key,status,attempts,git_commit,index_hash,error_code",
    [event.event_key,status,attempts,event.git_commit,event.git_ref,event.index_hash,error]);
  return rows[0];
}

// Each pass owns a single row and a bounded stage. Losing the connection releases
// the lock. Older revisions fence their successors, even when awaiting review.
export async function drainOne(pool,projections,authorize) {
  return transaction(pool,async client=>{
    const {rows}=await client.query(selectEvent+
      "WHERE o.status NOT IN ('manual','reconciled','operational') AND o.available_at<=clock_timestamp() AND NOT EXISTS ("+
      "SELECT 1 FROM orbit_ucs.artifacts b JOIN orbit_ucs.outbox p USING(event_key) "+
      "WHERE b.stream=a.stream AND b.revision<a.revision AND p.status NOT IN ('reconciled','operational')) "+
      "ORDER BY o.available_at,o.event_key LIMIT 1 FOR UPDATE OF o SKIP LOCKED");
    if(!rows.length)return null;
    const event=rows[0];
    validateEnvelope(event.body);
    if(event.body.approval!=='approved')return update(client,event,'operational',0);
    const current=Date.now();
    if(!event.body.visibility.consumers.includes('OKE') || await authorize(event.body,'project')!==true || current<Date.parse(event.body.observedAt) ||
        current>=Date.parse(event.body.expiresAt))return update(client,event,'manual',event.attempts,'AUTHORITY');
    const prior={...event};
    await client.query('SAVEPOINT projection');
    try {
      const status=await deliver(client,event,projections);
      return await update(client,event,status,event.attempts);
    }catch(error){
      await client.query('ROLLBACK TO SAVEPOINT projection');
      const attempts=event.attempts+1;
      const conflict=error instanceof ProjectionConflict;
      return update(client,prior,conflict||attempts>=4?'manual':'failed',attempts,conflict?'CONFLICT':'RETRY');
    }
  });
}

// Inspection never changes a ref. Repair only requeues provably rebuildable work.
export async function reconcileEvent(pool,key,projections,authorize,{repair=false}={}) {
  if(!eventPattern.test(key))throw new Error('Bad event key');
  return transaction(pool,async client=>{
    const event=(await client.query(lockEvent,[key])).rows[0];
    if(!event || authorize(event.body,repair?'repair':'inspect')!==true)throw new Error('Unavailable event');
    const {rows:[row]}=await client.query('SELECT * FROM orbit_ucs.registry WHERE event_key=$1',[key]);
    try{
      const observation=await observe(client,event,projections);
      const changed=observation.gaps.length>0 || observation.unconfirmed.length>0;
      if(repair && changed && event.status==='reconciled')
        await update(client,event,'pending',0);
      return {...row,...observation,requeued:repair && changed && event.status==='reconciled'};
    }catch(error){
      if(!(error instanceof ProjectionConflict))throw error;
      if(repair)await update(client,event,'manual',event.attempts,'CONFLICT');
      return {...row,desired:'MANUAL_REVIEW',requeued:false};
    }
  });
}

// Fetch current pinned material only. Historical views need a separate review
// authority. This read path never treats a stale index as an access grant.
export async function deliverFromLedger(pool,pins,host,projections) {
  if(!Array.isArray(pins) || pins.length===0 || pins.length>512 || pins.some(pin=>!eventPattern.test(pin.hash)))
    throw new Error('Invalid delivery pins');
  return transaction(pool,async client=>{
    await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    const {rows}=await client.query(selectEvent+
      'WHERE a.digest = ANY($1::text[]) AND a.body->\'scope\'=$2::jsonb AND NOT EXISTS ('+
      'SELECT 1 FROM orbit_ucs.artifacts later WHERE later.stream=a.stream AND later.revision>a.revision)',
      [pins.map(pin=>pin.hash),canonical(host.scope)]);
    const byHash=new Map(rows.map(row=>[row.digest,row]));
    const selected=pins.map(pin=>{
      const event=byHash.get(pin.hash);
      if(!event||event.status!=='reconciled'||event.body.id!==pin.id||event.revision!==pin.version)
        throw new Error('Current approved reference unavailable');
      return event.body;
    });
    const result=projectContext(selected,{...host,retrievalSource:'git-approved',at:new Date().toISOString()});
    for(const entry of result.manifest.entries){
      const event=byHash.get(entry.hash);
      // Git is the authority for the approved snapshot. The local artifact
      // is usable only while it is byte-equivalent to that exact Git revision.
      if(!event.git_commit || projections.git(event,false)?.commit!==event.git_commit)
        throw new Error('Approved Git version unavailable');
    }
    await persistManifest(client,result);
    return result;
  });
}
