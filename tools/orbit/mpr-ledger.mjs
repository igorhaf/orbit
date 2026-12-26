import {digest} from './ucs-contract.mjs';
import {count,ensure,validId} from './mpr-policy.mjs';

// One private journal per authority. Define caps for the same accounting period
// at the host. Never keep a transaction open over an asynchronous operation.
export function routingLedger(db,scope,limits,clock){
  for(const key of ['runtimeId','productId','projectId','workspaceId','actorId'])ensure(validId(scope[key]));
  const environment=digest([scope.runtimeId,scope.productId]);
  const project=digest([environment,scope.projectId,scope.workspaceId]);
  const owner=digest(scope);
  const shared=[];
  for(const [name,binding] of [['environment',environment],['project',project]]){
    const cap=limits[name];
    if(!cap)continue;
    ensure(validId(cap.period)&&count(cap.tokens)&&count(cap.micros)&&count(cap.attempts));
    shared.push({name,...cap,key:digest([binding,cap.period])});
  }
  db.exec(`
    PRAGMA busy_timeout=2500;
    CREATE TABLE IF NOT EXISTS mpr_log(
      seq INTEGER PRIMARY KEY,owner TEXT NOT NULL,job TEXT NOT NULL,kind TEXT NOT NULL,
      stamp INTEGER NOT NULL,body TEXT NOT NULL, fingerprint TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS mpr_history ON mpr_log(owner,job,seq);
    CREATE TABLE IF NOT EXISTS mpr_holds(
      binding TEXT NOT NULL, request TEXT NOT NULL,tokens INTEGER NOT NULL,
      micros INTEGER NOT NULL,calls INTEGER NOT NULL,PRIMARY KEY(binding,request)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS mpr_facts(
      binding TEXT NOT NULL, receipt TEXT NOT NULL,ok INTEGER NOT NULL,
      elapsed INTEGER NOT NULL,retry INTEGER NOT NULL,PRIMARY KEY(binding,receipt)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS mpr_circuit(binding TEXT PRIMARY KEY, untilMs INTEGER NOT NULL,reason TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS mpr_cache(binding TEXT PRIMARY KEY, receipt TEXT NOT NULL, expires INTEGER NOT NULL) STRICT;
  `);
  function atomic(fn){
    db.exec('BEGIN IMMEDIATE');
    try{
      const result=fn();
      db.exec('COMMIT');
      return result;
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  const append=db.prepare('INSERT INTO mpr_log(owner,job,kind,stamp,body,fingerprint) VALUES(?,?,?,?,?,?)');
  const read=db.prepare('SELECT seq,body,fingerprint FROM mpr_log WHERE owner=? AND job=? ORDER BY seq');
  const used=db.prepare('SELECT coalesce(sum(tokens),0) AS tokens,coalesce(sum(micros),0) AS micros,coalesce(sum(calls),0) AS calls FROM mpr_holds WHERE binding=?');
  const hold=db.prepare('INSERT INTO mpr_holds VALUES(?,?,?,?,?)');
  const bill=db.prepare('UPDATE mpr_holds SET tokens=?,micros=? WHERE binding=? AND request=?');
  const observed=db.prepare('SELECT count(*) AS attempts,sum(ok) AS successes,sum(retry) AS retries,avg(elapsed) AS elapsedMs FROM mpr_facts WHERE binding=?');
  const trip=db.prepare('INSERT INTO mpr_circuit VALUES(?,?,?) ON CONFLICT(binding) DO UPDATE SET untilMs=max(excluded.untilMs,untilMs),reason=excluded.reason');
  const circuit=db.prepare('SELECT reason,untilMs FROM mpr_circuit WHERE binding=? AND untilMs>?');
  const save=db.prepare('INSERT INTO mpr_facts VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING');
  const cached=db.prepare('SELECT receipt FROM mpr_cache WHERE binding=? AND expires>?');
  const remember=db.prepare('INSERT INTO mpr_cache VALUES(?,?,?) ON CONFLICT(binding) DO UPDATE SET receipt=excluded.receipt,expires=excluded.expires');
  const slotKey=row=>digest([environment,row.connection,row.connectionVersion]);
  function history(job){
    const events=[];
    let prior=null;
    for(const {body,fingerprint} of read.all(owner,job)){
      const event=JSON.parse(body);
      ensure(event.parent===prior&&digest(event)===fingerprint,'invalid-receipt');
      events.push({...event,hash:fingerprint});
      prior=fingerprint;
    }
    return events;
  }
  function record(job,events,kind,data){
    const tail=history(job).at(-1)?.hash??null;
    ensure(tail===(events.at(-1)?.hash??null),'stale-attempt');
    const event={parent:tail,kind,at:clock(),data};
    const fingerprint=digest(event);
    append.run(owner,job,kind,event.at,JSON.stringify(event),fingerprint);
    return {...event,hash:fingerprint};
  }
  const account=row=>digest([environment,row.quotaKey,row.quotaVersion]);
  function check(row){
    const open=circuit.get(slotKey(row),clock());
    if(open)return {reason:'circuit-open',until:open.untilMs};
    const remainingQuota=row.quotaLimit-used.get(account(row)).calls;
    if(remainingQuota<1)return {reason:'quota-exhausted',remainingQuota};
    for(const cap of shared){
      const prior=used.get(cap.key);
      if(prior.tokens+row.tokens>cap.tokens||prior.micros+(row.micros??0)>cap.micros||prior.calls>=cap.attempts)
        return {reason:cap.name+'-budget'};
    }
    return {remainingQuota};
  }
  return Object.freeze({
    history,
    note(job,events,kind,data){return atomic(()=>record(job,events,kind,data));},
    circuit(row){return circuit.get(slotKey(row),clock())??null;},
    check,
    reserve(job,events,summary){
      return atomic(()=>{
        const row=summary.selected;
        const result=check(row);
        ensure(!result.reason&&result.remainingQuota===row.remainingQuota,'budget-changed');
        const event=record(job,events,'dispatch',summary);
        for(const cap of shared)hold.run(cap.key,event.hash,row.tokens,row.micros??0,1);
        hold.run(account(row),event.hash,0,0,1);
        return event;
      });
    },
    conclude(job,events,event,row,data){
      return atomic(()=>{
        const final=record(job,events,'outcome',data);
        for(const cap of shared)bill.run(data.chargedTokens,data.chargedMicros??0,cap.key,event.hash);
        if(data.openUntil!==null)trip.run(slotKey(row),data.openUntil,data.code);
        return final;
      });
    },
    stats(key){return observed.get(digest([owner,key]));},
    learn(key,receipt,success,elapsed,retry){
      ensure(count(elapsed)&&typeof success==='boolean'&&typeof retry==='boolean');
      return save.run(digest([owner,key]),receipt,Number(success),elapsed,Number(retry)).changes;
    },
    cached(key){return cached.get(digest([owner,key]),clock())?.receipt??null;},
    remember(key,receipt,expires){remember.run(digest([owner,key]),receipt,expires);}
  });
}
