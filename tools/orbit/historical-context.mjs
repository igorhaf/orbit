import {canonical,digest,envelope,validateEnvelope} from './ucs-contract.mjs';
import {recordChange,deliverFromLedger} from './ucs-ledger.mjs';

const sha=/^[a-f0-9]{64}$/;
const key=/^[a-z0-9][a-z0-9_-]{0,79}$/;
const same=(a,b)=>canonical(a)===canonical(b);

export function contextCapabilities({pool,scope,definitions=[],authorize}){
  scope=Object.freeze(structuredClone(scope));
  const registry=new Map();
  for(const input of definitions){
    const rule=structuredClone(input);
    if(!key.test(rule.id)||registry.has(rule.id)||!key.test(rule.entity)||
      !['domain.inventory','decision','rule','contract'].includes(rule.type)||
      typeof rule.purpose!=='string'||!rule.purpose.trim()||typeof rule.authority!=='string'||
      !rule.authority.trim()||rule.schemaVersion!==1||!Array.isArray(rule.fields)||!rule.fields.length||
      rule.fields.some(field=>!key.test(field))||new Set(rule.fields).size!==rule.fields.length||
      !Number.isSafeInteger(rule.retentionDays)||rule.retentionDays<1||rule.retentionDays>3650)
      throw new Error('Invalid context capability');
    registry.set(rule.id,rule);
  }
  const check=(operation,data)=>authorize({operation,scope,data})===true;
  const requireAccess=(operation,data)=>{
    if(!check(operation,data))throw new Error('Context access denied');
  };
  const active=async(id,db=pool,lock=false)=>{
    const {rows:[row]}=await db.query('SELECT definition_hash FROM orbit_ucs.capability_activation '+
      'WHERE scope=$1 AND capability=$2 AND active'+(lock?' FOR SHARE':''),[canonical(scope),id]);
    return registry.has(id)&&row?.definition_hash===digest(registry.get(id));
  };
  const permitted=async(body,operation,db=pool)=>same(body.scope,scope)&&
    check(operation,body)&&(body.origin.source!=='context-capability'||
      (Date.now()<Date.parse(body.expiresAt)&&await active(body.origin.producer,db)));

  async function setActive(id,enabled){
    const rule=registry.get(id);
    if(!rule||typeof enabled!=='boolean')throw new Error('Unknown context capability');
    requireAccess('configure',{id,enabled});
    await pool.query('INSERT INTO orbit_ucs.capability_activation VALUES($1,$2,$3,$4) '+
      'ON CONFLICT(scope,capability) DO UPDATE SET active=excluded.active,definition_hash=excluded.definition_hash',
    [canonical(scope),id,digest(rule),enabled]);
  }

  async function plan(id,{entities,from,to,cursor=null},read){
    const rule=registry.get(id);
    if(!rule||!Array.isArray(entities)||!entities.length||entities.length>100||entities.some(item=>!key.test(item))||
      !Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||Date.parse(from)>=Date.parse(to))
      throw new Error('Invalid backfill selection');
    const selection={scope,entity:rule.entity,entities:[...new Set(entities)].sort(),from,to,cursor,limit:100};
    requireAccess('select',{id,selection});
    const {rows,next}=await read(selection);
    if(!Array.isArray(rows)||rows.length>selection.limit)throw new Error('Backfill exceeds page limit');
    const candidates=[];
    for(const row of rows){
      if(!same(row.scope,scope)||!selection.entities.includes(row.id)||!Number.isFinite(Date.parse(row.at))||
        Date.parse(row.at)<Date.parse(from)||Date.parse(row.at)>=Date.parse(to)||!sha.test(row.sourceHash??''))
        throw new Error('Backfill source outside selection');
      requireAccess('project',{id,row});
      const streamId=digest({capability:id,source:row.id});
      const expiresAt=new Date(Date.parse(row.at)+rule.retentionDays*86400000).toISOString();
      const payload=Object.fromEntries(rule.fields.map(field=>{
        if(!Object.hasOwn(row.values,field))throw new Error('Approved field unavailable');
        return [field,row.values[field]];
      }));
      const authority=[{id:row.id,version:row.sourceVersion,hash:row.sourceHash},...row.authority];
      const item=envelope({id:streamId,version:row.version,scope,
        origin:{producer:id,source:'context-capability'},authority,dependencies:row.dependencies,
        approval:row.approval,observedAt:row.at,expiresAt,visibility:row.visibility},rule.type,payload);
      candidates.push({item,eventId:digest({streamId,version:item.version})});
    }
    return {candidates,next};
  }

  const adapter={
    setActive,
    async status(id){
      requireAccess('inspect',{id});
      return {id,active:await active(id)};
    },
    async backfill(id,selection,read,{dryRun=true}={}){
      if(!dryRun&&!await active(id))throw new Error('Context capability disabled');
      const {candidates,next}=await plan(id,selection,read);
      const receipts=[];
      for(const {item,eventId} of candidates){
        const outcome=dryRun?{}:await recordChange(pool,{eventId,item,expectedVersion:item.version-1,
          authorize:body=>check('record',body),
          mutate:async db=>{
            if(!await permitted(item,'record',db))throw new Error('Context capability disabled or revoked');
          }});
        receipts.push({id:item.id,version:item.version,hash:item.hash,...outcome});
      }
      return {dryRun,receipts,next};
    },
    async authorizeProjection(body){
      return await permitted(body,'publish');
    },
    async invalidate(sourceHash){
      if(!sha.test(sourceHash))throw new Error('Invalid source hash');
      requireAccess('invalidate',{sourceHash});
      // Follow exact edges in this scope. UNION deduplicates even if old data
      // contains a cycle. Historical artifacts and delivery receipts stay intact.
      const {rows}=await pool.query(`
        WITH RECURSIVE affected(hash) AS (
          SELECT $1::text
          UNION
          SELECT a.digest FROM affected p JOIN orbit_ucs.artifacts a
          ON a.body->'scope'=$2::jsonb AND (
            a.body->'dependencies' @> jsonb_build_array(jsonb_build_object('hash',p.hash)) OR
            a.body->'authority' @> jsonb_build_array(jsonb_build_object('hash',p.hash)))
        ), queued AS (
          INSERT INTO orbit_ucs.context_invalidation(scope,source_hash,affected_hash)
          SELECT $2,$1,a.digest FROM affected p JOIN orbit_ucs.artifacts a
          ON a.digest=p.hash AND a.body->'scope'=$2::jsonb
          ON CONFLICT DO NOTHING RETURNING affected_hash
        )
        SELECT affected_hash FROM queued ORDER BY affected_hash
      `,[sourceHash,canonical(scope)]);
      return rows.map(row=>row.affected_hash);
    },
    async current(pins,host,projections){
      if(!same(scope,host.scope))throw new Error('Context scope mismatch');
      if(!Array.isArray(pins)||!pins.length||pins.length>512||pins.some(pin=>!sha.test(pin?.hash)))
        throw new Error('Invalid context pins');
      const allowed=new Set();
      const {rows}=await pool.query(`SELECT body FROM orbit_ucs.artifacts WHERE digest=ANY($1::text[]) AND body->'scope'=$2::jsonb
        AND NOT EXISTS (SELECT 1 FROM orbit_ucs.context_invalidation WHERE scope=$2::jsonb AND affected_hash=digest)`,
        [pins.map(pin=>pin.hash),canonical(scope)]);
      for(const {body} of rows)if(await permitted(body,'current'))allowed.add(body.hash);
      return deliverFromLedger(pool,pins,{...host,authorize:(body,consumer)=>allowed.has(body.hash)&&
        check('current',body)&&host.authorize(body,consumer)},projections);
    },
    async findExecutions({cards,cardId,executionId,from,to}){
      if((from!==undefined&&!Number.isFinite(Date.parse(from)))||
        (to!==undefined&&!Number.isFinite(Date.parse(to)))||
        (from!==undefined&&to!==undefined&&Date.parse(from)>=Date.parse(to)))
        throw new Error('Invalid historical interval');
      requireAccess('resolve-execution',{cardId,executionId,from,to});
      const results=[];
      for(const body of await cards.history(cardId)){
        validateEnvelope(body);
        if(body.type!=='cards.evr'||body.payload.card.id!==cardId||
          (executionId!==undefined&&body.payload.executionId!==executionId)||
          (from!==undefined&&Date.parse(body.observedAt)<Date.parse(from))||
          (to!==undefined&&Date.parse(body.observedAt)>=Date.parse(to))||
          !await permitted(body,'historical-execution'))continue;
        results.push({id:body.payload.executionId,attempt:body.payload.attempt,card:body.payload.card,
          observedAt:body.observedAt,receiptHash:body.hash});
      }
      return results;
    },
    async historicalForExecution({cards,receiptHash,projections}){
      requireAccess('resolve-execution',{receiptHash});
      const {body}=await cards.read(receiptHash);
      validateEnvelope(body);
      if(body.type!=='cards.evr'||body.hash!==receiptHash||!same(body.scope,scope)||
        !await permitted(body,'historical-execution'))throw new Error('Execution receipt unavailable');
      const replay=await adapter.historical(body.payload.contextHash,projections);
      return {...replay,execution:{id:body.payload.executionId,attempt:body.payload.attempt,
        card:body.payload.card,receiptHash}};
    },
    async historicalForGit({cards,selector,commit,metadataTag,projections}){
      const byCommit=typeof commit==='string'&&/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(commit);
      const byTag=typeof metadataTag==='string'&&/^refs\/tags\/orbit-ucs\/[a-f0-9]{64}\/[1-9]\d*$/.test(metadataTag);
      if(byCommit===byTag||(byCommit&&metadataTag!==undefined)||(byTag&&commit!==undefined))
        throw new Error('Expected one exact Git reference');
      requireAccess('resolve-git',{selector,commit,metadataTag});
      const matches=cards.rebuild(selector).filter(row=>row.type==='cards.evr'&&
        (byCommit?row.commit===commit:row.tag===metadataTag));
      if(matches.length!==1)throw new Error('Git execution unavailable or ambiguous');
      return adapter.historicalForExecution({cards,receiptHash:matches[0].receipt,projections});
    },
    async historical(manifestHash,projections){
      if(!sha.test(manifestHash))throw new Error('Invalid historical receipt');
      requireAccess('replay',{manifestHash});
      const {rows:[stored]}=await pool.query('SELECT receipt FROM orbit_ucs.manifests WHERE fingerprint=$1',[manifestHash]);
      const manifest=stored?.receipt;
      if(!manifest||!same(scope,manifest.scope)||digest(manifest)!==manifestHash)
        throw new Error('Historical receipt unavailable');
      const {rows}=await pool.query('SELECT a.*,o.git_commit FROM orbit_ucs.artifacts a '+
        'JOIN orbit_ucs.outbox o USING(event_key) WHERE a.digest=ANY($1::text[]) AND a.body->\'scope\'=$2::jsonb',
        [manifest.entries.map(entry=>entry.hash),canonical(scope)]);
      const byHash=new Map(rows.map(row=>[row.digest,row]));
      const payloads=new Map();
      for(const entry of manifest.entries){
        const row=byHash.get(entry.hash);
        if(!row||!row.git_commit)throw new Error('Pinned historical source unavailable');
        const body=validateEnvelope(row.body);
        if(body.hash!==entry.hash||!await permitted(body,'historical')||
          projections.git(row,false)?.commit!==row.git_commit)throw new Error('Historical source revoked or unverified');
        payloads.set(digest(body.payload),body.payload);
      }
      const projection=Object.fromEntries(['schemaVersion','consumer','scope','policy','entries'].map(field=>[field,manifest[field]]));
      projection.bodies=manifest.bodies.map(hash=>{
        if(!payloads.has(hash))throw new Error('Pinned payload unavailable');
        return {hash,payload:payloads.get(hash)};
      });
      if(digest(projection)!==manifest.composition)throw new Error('Historical composition mismatch');
      return {mode:'historical',manifest,manifestHash,projection};
    }
  };
  return adapter;
}

/** Plan a content restoration using same-scope verified snapshots from Cards JSON.
 * The host edit port must enforce authorization, CAS and audit atomically. */
export async function previewCardRestore({cards,previous,current,authorize,dependents}){
  const before=(await cards.read(current,true)), after=(await cards.read(previous,true));
  if(before.body.type!=='cards.snapshot'||after.body.type!=='cards.snapshot'||
    !same(before.body.scope,after.body.scope)||before.body.payload.card.id!==after.body.payload.card.id||
    after.body.payload.card.version>=before.body.payload.card.version)
    throw new Error('Invalid restoration snapshots');
  const cardId=before.body.payload.card.id;
  if(authorize('preview',cardId)!==true)throw new Error('Restoration denied');
  const fields={};
  for(const field of ['title','description']){
    const value=after.content[field];
    if(value!==null&&typeof value!=='string')throw new Error('Invalid historical content');
    if(before.content[field]!==value)fields[field]=value;
  }
  const impact=await dependents({cardId,version:before.body.payload.card.version});
  return {cardId,expectedRevision:before.body.payload.card.version,sourceRevision:after.body.payload.card.version,
    previous,current,fields,impact};
}

export async function restoreCardContent(dependencies,previewHash){
  const plan=await previewCardRestore(dependencies);
  if(digest(plan)!==previewHash||dependencies.authorize('restore',plan.cardId)!==true)
    throw new Error('Restoration preview or authorization changed');
  if(plan.impact.issues?.some(issue=>['unknown-card','execution-cycle','self-dependency'].includes(issue.code)))
    throw new Error('Card dependencies require review');
  if(!Object.keys(plan.fields).length)return {changed:false,revision:plan.expectedRevision};
  return dependencies.editCard({cardId:plan.cardId,expectedRevision:plan.expectedRevision,fields:plan.fields,
    receipt:{previewHash,from:plan.sourceRevision,baseline:plan.expectedRevision,scope:'card-content',impact:plan.impact}});
}
