import {canonical,digest} from './ucs-contract.mjs';
import {modelId} from './acm-adapters.mjs';
import {ensure,validId,count} from './mpr-policy.mjs';
import {routingLedger} from './mpr-ledger.mjs';
import {candidateProfile,observations,pinned,workProfile,updatedCharges} from './epr-facts.mjs';
import {attribute,assess,summarize,cohortReport} from './epr-summary.mjs';

const maxPeriod=366*86400000;
const keys=['runtimeId','productId','projectId','workspaceId','actorId'];
const fields=['engineering','tests','independent','regression','business','acceptance','satisfaction','intervention','rework','configuration'];
const booleanFields=new Set(['engineering','tests','independent','regression','business','acceptance','intervention']);
const id=value=>{ensure(validId(value),'invalid-reference');return value;};
const timestamp=value=>{ensure(count(value)&&value<=8640000000000000,'invalid-timestamp');return value;};
const safeValue=(kind,value)=>{
  if(booleanFields.has(kind))ensure(typeof value==='boolean','expected-verdict');
  if(kind==='rework')ensure(count(value)&&value<=10000,'invalid-rework');
  if(kind==='satisfaction')ensure(count(value)&&value>=1&&value<=5,'invalid-opinion');
  if(kind==='configuration'){
    ensure(modelId(value?.version)&&validId(value?.effort),'invalid-observed-configuration');
    return {version:value.version,effort:value.effort};
  }
  return value;
};
function verifyLog(events){
  let previous=null;
  for(const {hash,...body} of events){
    ensure(body.parent===previous&&digest(body)===hash,'receipt-chain');
    previous=hash;
  }
}
function limits(config){
  const {minimum=8,windowMs=7776000000,maxDelta=0.12,enabled=false,version='cold-v1'}=config;
  ensure(count(minimum)&&minimum>=8&&minimum<=10000&&count(windowMs)&&windowMs>=60000&&windowMs<=maxPeriod&&
    typeof enabled==='boolean'&&Number.isFinite(maxDelta)&&maxDelta>=0&&maxDelta<=0.25&&validId(version),'invalid-learning-grant');
  return Object.freeze({minimum,windowMs,maxDelta,enabled,version});
}

// The host supplies attestations and authorizes each read, including the
// individual observations in an aggregate. Same private database as G20.
// Ingestion is a pull from durable records, safe to repeat after a crash.
export function performanceRegistry({db,scope,principal,registry,authorize,verify,describe,source,
  learning={},clock=Date.now}){
  ensure(keys.every(key=>validId(scope?.[key]))&&['operational','laboratory'].includes(source)&&
    typeof authorize==='function'&&typeof verify==='function'&&typeof describe==='function','host-required');
  scope=Object.fromEntries(keys.map(key=>[key,scope[key]]));
  ensure(source==='laboratory'||registry?.authorityMode==='prod','operational-proof-required');
  const owner=digest([source,scope]);
  const policy=limits(learning);
  const connection=scope.projectId;
  const ledger=routingLedger(db,scope,{},clock);
  db.exec(`
    CREATE TABLE IF NOT EXISTS epr_runs(
      owner TEXT NOT NULL, id TEXT NOT NULL, stamp INTEGER NOT NULL, family TEXT, cohort TEXT,
      body TEXT NOT NULL, root TEXT NOT NULL, PRIMARY KEY(owner,id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS epr_period ON epr_runs(owner,stamp,id);
    CREATE INDEX IF NOT EXISTS epr_binding ON epr_runs(owner,cohort,stamp);
    CREATE TABLE IF NOT EXISTS epr_evidence(
      seq INTEGER PRIMARY KEY, owner TEXT NOT NULL, id TEXT NOT NULL, channel TEXT NOT NULL,
      version INTEGER NOT NULL, stamp INTEGER NOT NULL, body TEXT NOT NULL, fingerprint TEXT NOT NULL,
      UNIQUE(owner,id,channel,version), UNIQUE(owner,fingerprint),
      FOREIGN KEY(owner,id) REFERENCES epr_runs(owner,id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS epr_claims(
      owner TEXT NOT NULL, binding TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY(owner,binding)
    ) STRICT;
  `);
  const find=db.prepare('SELECT body,root FROM epr_runs WHERE owner=? AND id=?');
  const scan=db.prepare('SELECT body,root FROM epr_runs WHERE owner=? AND stamp>? AND stamp<=? ORDER BY stamp,id LIMIT 10001');
  const cohort=db.prepare('SELECT body,root FROM epr_runs WHERE owner=? AND cohort=? AND stamp>? AND stamp<=? ORDER BY stamp,id LIMIT 10001');
  const add=db.prepare('INSERT INTO epr_runs VALUES(?,?,?,?,?,?,?)');
  const append=db.prepare('INSERT INTO epr_evidence(owner,id,channel,version,stamp,body,fingerprint) VALUES(?,?,?,?,?,?,?)');
  const previous=db.prepare('SELECT body,fingerprint FROM epr_evidence WHERE owner=? AND id=? AND stamp<=? ORDER BY seq');
  const withdrawn=db.prepare("SELECT 1 FROM epr_evidence WHERE owner=? AND id=? AND channel='void' LIMIT 1");
  const claim=db.prepare('INSERT INTO epr_claims VALUES(?,?,?) ON CONFLICT DO NOTHING');
  const assigned=db.prepare('SELECT id FROM epr_claims WHERE owner=? AND binding=?');
  const permit=(operation,context)=>authorize({principal,operation,source,scope:structuredClone(scope),
    ...structuredClone(context)})===true;
  const allowed=(operation,context={})=>ensure(permit(operation,context),'epr-forbidden');
  function attested(operation,context){
    ensure(verify({principal,operation,source,scope:structuredClone(scope),...structuredClone(context)})===true,
      'evidence-required');
  }
  function atomic(fn){
    db.exec('BEGIN IMMEDIATE');
    try{const result=fn();db.exec('COMMIT');return result;}
    catch(error){db.exec('ROLLBACK');throw error;}
  }
  function project(job,policyHash,identity=null){
    const metadata=describe({scope:structuredClone(scope),principal,job:structuredClone(job),policy:policyHash});
    const work=workProfile(job,{...metadata,origin:identity??metadata.origin});
    ensure(work.policy===policyHash&&work.source===source,'profile-mismatch');
    return {...work,project:connection,actor:digest(scope.actorId)};
  }
  function assertBinding(proof,work){
    ensure(proof&&proof.executionId===work.execution&&proof.card?.id===work.card&&proof.card.version===work.revision&&
      pinned(proof.hash)&&pinned(proof.route)&&pinned(proof.definition)&&proof.definition===work.agentDefinition&&
      proof.scopeHash===digest(scope)&&proof.acl===work.acl,'invalid-card-link');
  }
  function view(row,asOf){
    const run=JSON.parse(row.body);
    ensure(digest(run)===row.root,'corrupt-record');
    const access={work:run.work,receipt:row.root};
    if(!permit('inspect',access))return null;
    // Withdrawal is retroactive, even for a report sliced before that review.
    if(withdrawn.get(owner,run.work.execution))return null;
    const entries=previous.all(owner,run.work.execution,asOf);
    const reviews={},history=[];
    let last=row.root;
    for(const record of entries){
      const fact=JSON.parse(record.body);
      ensure(fact.parent===last&&digest(fact)===record.fingerprint,'corrupt-proof');
      last=record.fingerprint;
      if(fact.channel==='void')return null;
      // Limit compliance learning to the most recent verified statement.
      reviews[fact.channel]={...fact,receipt:record.fingerprint};
      history.push(reviews[fact.channel]);
    }
    if(reviews.settlement){
      for(const {attempt,charges} of reviews.settlement.value){
        const snapshot=run.attempts[attempt-1];
        ensure(snapshot,'unbound-price');
        snapshot.economic=charges;
      }
    }
    const current=reviews.configuration?.value;
    for(const attempt of run.attempts){
      if(current&&run.attempts.every(item=>item.cohort===attempt.cohort)){
        attempt.actualEffort=current.effort;
        attempt.actualVersion=current.version;
      }
    }
    return {run,reviews,history,receipt:row.root,revision:last,quality:assess(run,reviews)};
  }
  function read(execution,asOf=clock()){
    allowed('read',{execution:id(execution)});
    const row=find.get(owner,execution);
    ensure(row,'missing-execution');
    const item=view(row,timestamp(asOf));
    ensure(item&&item.run.ended<=asOf,'epr-forbidden');
    return item;
  }
  function recordReview(item,channel,value,provenance,expected){
    const {run}=item;
    const stamp=timestamp(clock()),execution=run.work.execution;
    ensure(item.history.length<512,'evidence-limit');
    const row={parent:expected,execution,channel,value,subject:run.tail,source:provenance.source,
      reviewer:digest(provenance.actor),evidence:provenance.evidence,measuredAt:timestamp(provenance.at),recordedAt:stamp};
    ensure(stamp>=run.ended&&row.measuredAt>=run.ended&&row.measuredAt<=stamp&&pinned(row.evidence)&&
      validId(row.source)&&validId(provenance.actor),'invalid-assessment');
    return atomic(()=>{
      ensure(stamp>=(item.history.at(-1)?.recordedAt??run.ended),'non-monotone-review');
      const current=view(find.get(owner,execution),stamp);
      ensure(current&&current.revision===expected&&expected===item.revision,'stale-review');
      if(channel!=='settlement')reserveClaim(['attestation',row.evidence],execution);
      if(channel==='settlement')for(const row of value){
        if(row.charges.actual)reserveClaim(['invoice',row.charges.actual.reference],execution);
        if(row.charges.quota)reserveClaim(['quota',row.charges.quota.receipt],execution);
      }
      const revision=(current.reviews[channel]?.version??0)+1;
      const body={...row,version:revision};
      const hash=digest(body);
      append.run(owner,execution,channel,revision,stamp,canonical(body),hash);
      return hash;
    });
  }
  function reserveClaim(binding,execution){
    const fingerprint=digest(binding);
    const inserted=claim.run(owner,fingerprint,execution);
    ensure(inserted.changes===1||assigned.get(owner,fingerprint).id===execution,'duplicate-attribution');
  }
  function ingest(job){
    job=structuredClone(job);
    allowed('ingest',{job});
    const events=ledger.history(digest([scope,id(job.executionId)]));
    verifyLog(events);
    const policyHash=events[0]?.data.policy;
    ensure(pinned(policyHash),'missing-routing');
    // Pre-G21 histories require an explicit host check of the original G20 identity.
    if(events[0].data.jobHash)ensure(events[0].data.jobHash===digest(job),'changed-execution');
    else attested('historic-job',{job,identity:events[0].data.identity});
    const work=project(job,policyHash,events[0].data.identity);
    const prior=find.get(owner,work.execution);
    if(prior){
      const current=read(work.execution);
      ensure(current.run.tail===events.at(-1).hash&&digest(current.run.work)===digest(work),'execution-diverged');
      return current.receipt;
    }
    const run=observations(work,events,(row,link)=>registry.history(principal,row.connection,row.connectionVersion,link));
    const proof=verify({principal,source,operation:'bind',scope:structuredClone(scope),job,work:structuredClone(work),
      root:run.root,tail:run.tail,receipts:run.attempts.map(entry=>entry.agentReceipt),routes:run.attempts.map(entry=>entry.origin)});
    assertBinding(proof,work);
    ensure(proof.route===run.tail&&run.ended<=timestamp(clock()),'stale-host-proof');
    run.cardEvidence=proof.hash;
    run.scope=digest(scope);
    const receipt=digest(run);
    const first=run.attempts[0];
    return atomic(()=>{
      for(const a of run.attempts){
        if(a.decision)reserveClaim(['decision',a.decision],work.execution);
        if(a.economic.actual)reserveClaim(['invoice',a.economic.actual.reference],work.execution);
        if(a.economic.quota)reserveClaim(['quota',a.economic.quota.receipt],work.execution);
      }
      const old=find.get(owner,work.execution);
      if(old){ensure(old.root===receipt,'execution-diverged');return receipt;}
      add.run(owner,work.execution,run.ended,first?.family??null,first?.cohort??null,canonical(run),receipt);
      return receipt;
    });
  }

  function attest(execution,{channel,value,source:origin,actor,at,evidence,expected}){
    const item=read(execution);
    const {work}=item.run;
    allowed('review',{channel,work});
    ensure(fields.includes(channel)||channel==='void','unrecognized-channel');
    if(channel==='configuration')ensure(item.run.attempts.length&&
      item.run.attempts.every(attempt=>attempt.cohort===item.run.attempts[0].cohort),'mixed-configuration');
    if(channel==='independent')ensure(actor!==scope.actorId&&actor!==work.agent&&actor!==work.agentInstance,'self-approval');
    if(channel==='void')ensure(value===true&&permit('withdraw',{work}),'withdrawal-denied');
    const fact=safeValue(channel,value);
    attested('attest',{channel,value:fact,source:origin,actor,at,evidence,expected,run:execution,receipt:item.receipt,tail:item.run.tail});
    return recordReview(item,channel,fact,{source:origin,actor,at,evidence},expected);
  }

  function reconcile(execution,expected){
    const item=read(execution);
    allowed('reconcile',{work:item.run.work});
    const charges=[];
    for(const attempt of item.run.attempts){
      if(!attempt.decision)continue;
      const {connection,connectionVersion}=attempt.model;
      const {decision,receipt}=registry.history(principal,connection,connectionVersion,attempt.decision);
      ensure(decision?.id===attempt.decision&&attempt.profile&&decision.snapshot.table?.revision===(attempt.economic.tariff??undefined),
        'missing-rate-reference');
      if(receipt)charges.push({attempt:attempt.attempt,charges:updatedCharges(attempt,decision,receipt)});
    }
    ensure(charges.length,'no-new-receipt');
    const proof=digest(charges);
    if(item.reviews.settlement?.evidence===proof)return item.revision;
    ensure(typeof principal==='string'&&validId(principal),'invalid-billing-actor');
    return recordReview(item,'settlement',charges,{source:'dmr',actor:principal,at:clock(),evidence:proof},expected);
  }
  function window({from,to},population){
    ensure(count(from)&&count(to)&&from<to&&to-from<=maxPeriod&&to<=clock(),'invalid-period');
    const rows=population?cohort.all(owner,population.cohort,from,to):scan.all(owner,from,to);
    ensure(rows.length<=10000,'reduce-report-window');
    return rows.flatMap(row=>{
      const item=view(row,to);
      return item?[item]:[];
    });
  }
  function report({from,to,by=null}){
    allowed('report',{from,to,by});
    const items=window({from,to});
    return {source,from,to,by,scope:digest(scope),registrations:items.length,
      rows:by?attribute(items,by):summarize(items),fingerprint:digest(items.map(i=>i.revision))};
  }
  function cohortFor(job,policyHash,row,release=null){
    allowed('compare',{job});
    const work=project(job,policyHash);
    const population=candidateProfile(work,row);
    const asOf=timestamp(clock());
    const items=window({from:Math.max(0,asOf-policy.windowMs),to:asOf},population);
    const historical=items.filter(item=>item.run.work.execution!==job.executionId);
    const report=cohortReport(historical,{population,minimum:policy.minimum,windowMs:policy.windowMs,asOf,release});
    return {...report,source,material:population.material,binding:population.model};
  }
  function authorizedStats(job,study,row){
    const abstain=reason=>({attempts:0,successes:null,retries:null,elapsedMs:null,registry:'epr-v1',reason});
    if(!policy.enabled||policy.maxDelta===0||!permit('learn',{job,policy:policy.version}))return abstain('disabled');
    if(!study.sufficient)return {...abstain('small-sample'),sample:study.quality.samples,receipt:study.fingerprint};
    const distribution=study.quality;
    const confidence=distribution.samples/(distribution.samples+8);
    const shift=confidence*(distribution.fraction-row.fit);
    const bounded=Math.min(policy.maxDelta,Math.abs(shift));
    // Quality is fed to the existing APE through its count interface. Limit the
    // sample's influence rather than manufacturing successful observations.
    const weight=shift?bounded/Math.abs(shift):1;
    return {attempts:distribution.samples,successes:distribution.successes,retries:study.retries,
      elapsedMs:study.duration.mean,registry:'epr-v1',version:policy.version,origin:study.source,
      cohort:study.cohort,receipt:study.fingerprint,validFrom:study.asOf-policy.windowMs,asOf:study.asOf,
      interval95:distribution.interval95,confidenceScale:weight};
  }
  function statistics(job,policyHash,row){
    if(!policy.enabled||!policy.maxDelta)return {attempts:0,successes:null,retries:null,elapsedMs:null,registry:'epr-v1',reason:'disabled'};
    return authorizedStats(job,cohortFor(job,policyHash,row),row);
  }
  function calibration(job,policyHash,row){
    const study=cohortFor(job,policyHash,row);
    return {study,stats:authorizedStats(job,study,row)};
  }
  return Object.freeze({ingest,read,attest,reconcile,report,cohortFor,statistics,calibration,
    source,scopeHash:digest(scope),principalHash:digest(principal)});
}
