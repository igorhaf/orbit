import {readFileSync} from 'node:fs';
import {digest,canonical,fromReviewedRecord,validateEnvelope} from './ucs-contract.mjs';
import {changeSet,reconcileEvent} from './ucs-ledger.mjs';
import {contextCapabilities} from './historical-context.mjs';
import {buildKnowledgeRecord} from './knowledge-reconciliation.mjs';
import {registryRules,capture,requireFact as check,hash,key,sources} from './oke-sources.mjs';
import lexical from '../../packages/orbit-core/src/execution/knowledge-lexical.js';

export const knowledgeDDL=readFileSync(new URL('./oke.sql',import.meta.url),'utf8');
const pin=item=>({id:item.id,version:item.version,hash:item.hash});
const reviewPin=record=>({id:record.key,version:record.revision,hash:record.digest});
const same=(a,b)=>canonical(a)===canonical(b);
const sql=`SELECT k.*,a.body,o.status,o.git_commit,a.event_key,EXISTS(
  SELECT 1 FROM orbit_ucs.context_invalidation x WHERE x.scope=k.scope AND x.affected_hash=a.digest
  ) AS stale FROM orbit_ucs.oke_revision k JOIN orbit_ucs.artifacts a ON a.digest=k.artifact
  JOIN orbit_ucs.outbox o USING(event_key) WHERE k.scope=$1::jsonb `;
const streamId=(scope,id)=>'oke_'+digest([scope,id]);
const sorted=list=>[...new Set(list)].sort();
const currentTime=()=>new Date().toISOString();

function verified(row,scope){
  if(!row)return null;
  const body=validateEnvelope(row.body);
  const record=JSON.parse(row.reviewed);
  check(same(body.scope,scope)&&body.id===streamId(scope,row.subject)&&body.version===row.revision&&
    row.artifact===body.hash&&record.delivery.subject===row.subject&&
    record.delivery.scope===digest(scope),'corrupt-knowledge-link');
  const {type,payload,hash:unused,schemaVersion,...meta}=body;
  const expected=fromReviewedRecord(record,reviewPin(record),meta);
  check(same(expected,body),'corrupt-knowledge-link');
  return {...row,record,body};
}

// Use G15's queue inside the same commit that replaces the authoritative
// revision. Follow exact dependency and authority pins, including outside OKE.
async function invalidateGraph(db,scope,roots){
  if(!roots.length)return [];
  const {rows}=await db.query(`WITH RECURSIVE graph(root,node) AS (
    SELECT id,id FROM unnest($2::text[]) id
    UNION
    SELECT g.root,a.digest FROM graph g JOIN orbit_ucs.artifacts a ON a.body->'scope'=$1::jsonb AND (
      a.body->'dependencies' @> jsonb_build_array(jsonb_build_object('hash',g.node))
      OR a.body->'authority' @> jsonb_build_array(jsonb_build_object('hash',g.node)))
  ) INSERT INTO orbit_ucs.context_invalidation(scope,source_hash,affected_hash)
    SELECT $1,g.root,g.node FROM graph g JOIN orbit_ucs.artifacts a ON a.digest=g.node
    WHERE a.body->'scope'=$1::jsonb ON CONFLICT DO NOTHING RETURNING affected_hash`,[canonical(scope),roots]);
  return sorted(rows.map(row=>row.affected_hash));
}

export function knowledgeEngine({pool,scope,actor,product,catalog,authorize,resolve,confirm,projections,
  policies=[],clock=currentTime}){
  scope=structuredClone(scope);
  check(key(actor)&&key(scope.runtimeId)&&key(product)&&scope.runtimeId!=='shared'&&scope.projectId&&scope.repositoryId&&scope.environment&&
    typeof authorize==='function'&&typeof resolve==='function'&&typeof confirm==='function','host-required');
  const encoded=canonical(scope);
  const {definitions,reverse,order}=registryRules(catalog);
  const allowed=(operation,data)=>authorize({operation,actor,product,scope:structuredClone(scope),data:structuredClone(data)})===true;
  const grant=(operation,data)=>check(allowed(operation,data),'knowledge-denied');
  const access=contextCapabilities({pool,scope,definitions:policies,authorize:({operation,data})=>allowed(operation,data)});
  const permission=(body,operation)=>same(body.scope,scope)&&body.visibility.actors.includes(actor)&&
    body.visibility.products.includes(product)&&body.visibility.consumers.includes('OKE')&&allowed(operation,body);
  const lookup=async(db,id,version=null)=>{
    check(key(id),'invalid-subject');
    const result=await db.query(sql+'AND k.subject=$2 AND ($3::integer IS NULL OR k.revision=$3) ORDER BY k.revision DESC LIMIT 1',
      [encoded,id,version]);
    return verified(result.rows[0],scope);
  };
  const readSource=async(rule,db,inputs)=>{
    grant('resolve',rule);
    const raw=await resolve({scope:structuredClone(scope),rule:structuredClone(rule),db,inputs:structuredClone(inputs)});
    return capture(rule,raw,scope);
  };
  async function closure(db,targets,operation,{historical=false,projected=true}={}){
    const found=new Map(),active=new Set();
    async function walk(id,version=null,expected=null){
      const rule=definitions.get(id);
      check(rule&&!active.has(id),'missing-or-cyclic-knowledge');
      const row=await lookup(db,id,version);
      check(row&&(!expected||row.body.hash===expected)&&permission(row.body,operation),'unavailable-knowledge');
      const {body,record}=row;
      if(found.has(id)){check(found.get(id).body.hash===body.hash,'mixed-revisions');return;}
      check(found.size+active.size<96,'knowledge-budget');
      if(projected)check(row.status==='reconciled'&&row.git_commit&&
        projections.git({...row,digest:body.hash,revision:body.version,stream:digest({scope,type:body.type,id:body.id})},false)?.commit===row.git_commit,
        'unconfirmed-knowledge');
      if(!historical)check(!row.stale&&Date.parse(body.expiresAt)>Date.parse(clock())&&
        record.baseline.rule===digest(rule),'stale-knowledge');
      active.add(id);
      const refs=record.baseline.depends;
      check(refs.length===body.dependencies.length&&refs.every((ref,i)=>ref.hash===body.dependencies[i].hash&&
        body.dependencies[i].id===streamId(scope,ref.subject)),'inconsistent-graph');
      for(const ref of refs)await walk(ref.subject,historical?ref.version:null,ref.hash);
      const proof=record.baseline.origin;
      check(await confirm({operation,rule:structuredClone(rule),scope:structuredClone(scope),db,historical,
        origin:structuredClone(proof),body:structuredClone(body),review:record.delivery.approval})===true,'revoked-source');
      active.delete(id);found.set(id,row);
    }
    for(const {subject,version} of targets)await walk(subject,historical?version:null);
    return found;
  }

  async function publish(event){
    event=structuredClone(event);
    check(event&&typeof event==='object'&&same(Object.keys(event).sort(),['at','cause','id','kind','scope','subjects'])&&
      same(event.scope,scope)&&Object.hasOwn(sources,event.kind)&&hash(event.id)&&hash(event.cause)&&
      typeof event.at==='string'&&new Date(event.at).toISOString()===event.at&&event.at<=clock()&&
      Array.isArray(event.subjects)&&event.subjects.length&&event.subjects.length<=64&&
      event.subjects.every(id=>definitions.get(id)?.kind===event.kind)&&same(event.subjects,sorted(event.subjects)),
      'invalid-knowledge-event');
    grant('event',event);
    return changeSet(pool,async(db,append)=>{
      const input=digest(event);
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,123))',[encoded]);
      const receipt=await db.query('SELECT input_hash,outcome FROM orbit_ucs.oke_operation WHERE scope=$1 AND operation=$2',
        [encoded,event.id]);
      if(receipt.rowCount){
        const prior=receipt.rows[0];
        check(prior.input_hash===input,'conflicting-knowledge-event');
        for(const ref of prior.outcome.affected){
          const stored=await lookup(db,ref.subject,ref.version);
          check(stored?.body.hash===ref.hash&&permission(stored.body,'receipt'),'knowledge-denied');
        }
        grant('receipt',prior.outcome);
        return {...prior.outcome,replayed:true};
      }
      const queued=new Set(event.subjects);
      const tentative=new Set();
      const result={event:event.id,cause:event.cause,affected:[],unchanged:[],proposals:[],invalidated:[],replayed:false};
      const replaced=[];
      for(const id of order){
        if(!queued.has(id))continue;
        const rule=definitions.get(id);
        if(rule.depends.some(parent=>tentative.has(parent))){
          tentative.add(id);
          continue;
        }
        grant('subject',{event,id});
        const previous=await lookup(db,id);
        if(previous)check(permission(previous.body,'replace'),'knowledge-denied');
        const parents=await closure(db,rule.depends.map(subject=>({subject})),'link',{projected:false});
        const dependencies=rule.depends.map(parent=>({subject:parent,...pin(parents.get(parent).body)}));
        const context=rule.depends.map(parent=>parents.get(parent).record.statements);
        const captured=await readSource(rule,db,context);
        check(await confirm({operation:'capture',rule:structuredClone(rule),actor,db,scope:structuredClone(scope),
          source:structuredClone(captured),event:structuredClone(event)})===true,'unconfirmed-origin');
        const {facts,...origin}=captured;
        const material=digest({rule,projection:origin.projection,pins:origin.pins,dependencies});
        if(previous){
          const old=previous.record.baseline.origin;
          check(origin.version>=old.version&&(origin.version>old.version||origin.authority==='derived'||
            (origin.evidence===old.evidence&&origin.projection===old.projection)),'stale-or-ambiguous-source');
        }
        if(previous?.record.baseline.material===material&&!previous.stale&&
          Date.parse(previous.body.expiresAt)>Date.parse(clock())){
          check(await confirm({operation:'reuse',rule:structuredClone(rule),scope:structuredClone(scope),db,historical:false,
            origin:structuredClone(previous.record.baseline.origin),body:structuredClone(previous.body),
            review:previous.record.delivery.approval})===true,'revoked-source');
          result.unchanged.push(id);continue;
        }
        const revision=(previous?.revision??0)+1;
        const proposal={subject:id,revision,kind:rule.kind,scope:structuredClone(scope),cause:event.cause,
          partition:rule.partition,material,origin,dependencies,facts};
        const fingerprint=digest(proposal);
        const approval=await confirm({operation:rule.semantic?'review':'publish',rule,scope:structuredClone(scope),
          proposal:structuredClone(proposal),fingerprint,actor,db,event:structuredClone(event)});
        if(rule.semantic&&approval?.status==='proposed'){
          grant('propose',proposal);
          tentative.add(id);
          result.proposals.push({subject:id,fingerprint,evidence:[origin.evidence,...origin.pins.map(pin=>pin.hash)]});
          // A pending interpretation cannot be used as a fresh executable rule.
          if(previous)replaced.push(previous.artifact);
          continue;
        }
        check(approval?.status==='approved'&&approval.fingerprint===fingerprint&&hash(approval.receipt)&&
          approval.classification==='approved-facts'&&approval.schema===rule.schema&&key(approval.reviewer)&&
          Array.isArray(approval.actors)&&approval.actors.includes(actor)&&
          (rule.partition==='platform'||same(approval.products,[product]))&&approval.products.includes(product)&&
          (!rule.semantic||approval.reviewer!==actor)&&Date.parse(approval.expiresAt)>Date.parse(clock())&&
          Date.parse(approval.expiresAt)>Date.parse(event.at),'unapproved-fact');
        grant('publish',{proposal,approval});
        const subject=streamId(scope,id);
        const record=buildKnowledgeRecord({runtime:scope.runtimeId,key:subject,category:rule.kind==='contract'?'architectural':
          rule.kind==='domain'?'functional':'engineering',
          delivery:{scope:digest(scope),event:event.id,subject:id,kind:rule.kind,approval:approval.receipt,
            reviewer:approval.reviewer,cause:event.cause,classification:approval.classification,partition:rule.partition},
          baseline:{material,rule:digest(rule),origin,depends:dependencies},
          sources:[{path:'authority/'+rule.kind+'/'+id,hash:origin.evidence}],
          context:dependencies.map(entry=>({path:'ucs/'+entry.subject,hash:entry.hash})),
          statements:Object.entries(facts).map(([name,value])=>name+' = '+String(value))
        },previous?.record??null,event.at);
        check(record.revision===revision,'reused-revision');
        const bound=reviewPin(record);
        const body=fromReviewedRecord(record,bound,{id:subject,version:revision,scope,
          origin:{producer:scope.runtimeId,source:'oke'},authority:[bound,...origin.pins],
          dependencies:dependencies.map(({id,version,hash})=>({id,version,hash})),
          approval:'approved',observedAt:event.at,expiresAt:approval.expiresAt,
          visibility:{actors:approval.actors,products:approval.products,consumers:['OKE']}});
        const stored=await append({item:body,eventId:digest([event.id,id]),expectedVersion:revision-1,
          authorize:envelope=>permission(envelope,'write')});
        check(!stored.replayed,'unexpected-replay');
        await db.query('INSERT INTO orbit_ucs.oke_revision(scope,subject,revision,artifact,reviewed) VALUES ($1,$2,$3,$4,$5)',
          [encoded,id,revision,body.hash,JSON.stringify(record)]);
        if(previous)replaced.push(previous.body.hash);
        result.affected.push({subject:id,...pin(body),key:stored.key,record:bound.hash});
        for(const dependent of reverse.get(id)??[])queued.add(dependent);
      }
      result.invalidated=await invalidateGraph(db,scope,replaced);
      await db.query('INSERT INTO orbit_ucs.oke_operation VALUES ($1,$2,$3,$4)',[encoded,event.id,input,canonical(result)]);
      return result;
    });
  }
  async function inspect(subject,version=null){
    grant('inspect',{subject,version});
    const row=await lookup(pool,subject,version);
    check(row&&permission(row.body,'inspect'),'unavailable-knowledge');
    if(version!=null)await closure(pool,[{subject,version}],'inspect',{historical:true});
    const stale=await closure(pool,[{subject}],'inspect').then(items=>items.get(subject).body.hash!==row.body.hash,
      error=>{if(/stale-knowledge|revoked-source|unconfirmed-knowledge/.test(error.message))return true;throw error;});
    return {subject,...pin(row.body),stale,status:row.status,approval:row.record.delivery.approval,
      record:row.record.digest,previous:row.record.previousDigest,origin:row.record.baseline.origin,
      dependencies:row.record.baseline.depends,commit:row.git_commit,source:row.record.delivery.cause};
  }
  async function reconcile(subject,{repair=false}={}){
    const row=await lookup(pool,subject);
    check(row&&permission(row.body,repair?'repair':'inspect'),'unavailable-knowledge');
    return reconcileEvent(pool,row.event_key,projections,(body,operation)=>permission(body,operation),{repair});
  }
  async function slice(targets,host,{historical=null,purpose='execution',query='',maxBytes=16384}={}){
    check(Array.isArray(targets)&&targets.length&&targets.length<=32&&targets.every(key)&&
      new Set(targets).size===targets.length&&host.actorId===actor&&host.product===product&&same(scope,host.scope)&&
      host.consumer==='OKE'&&typeof host.authorize==='function'&&typeof query==='string'&&query.length<=256&&
      ['execution','planning','export'].includes(purpose)&&Number.isSafeInteger(maxBytes)&&maxBytes>=1&&maxBytes<=65536,
      'invalid-knowledge-request');
    grant(purpose,{targets,historical});
    const old=historical!=null;
    let delivery,rows;
    if(!old){
      rows=await closure(pool,targets.map(subject=>({subject})),purpose);
      const pins=[...rows.values()].map(entry=>pin(entry.body));
      delivery=await access.current(pins,{...host,required:pins.map(pin=>pin.id),previous:[],
        maxBytes:Math.min(host.maxBytes,2000000)},projections);
      check(delivery.manifest.entries.length===pins.length,'incomplete-composition');
    }else{
      delivery=await access.historical(historical,projections);
      const manifest=delivery.manifest;
      check(manifest.consumer==='OKE'&&manifest.policy===digest({scope,consumer:'OKE',actorId:actor,product,acl:host.aclVersion,revision:1,query:null}),'different-audience');
      const requested=targets.map(subject=>{
        const entry=manifest.entries.find(row=>row.id===streamId(scope,subject));
        check(entry,'unpinned-subject');
        return {subject,version:entry.version};
      });
      rows=await closure(pool,requested,purpose,{historical:true});
      check([...rows.values()].every(row=>manifest.entries.some(entry=>entry.hash===row.body.hash)),'incomplete-history');
    }
    const items=[];
    for(const row of rows.values()){
      const {record,body}=row;
      check(permission(body,purpose)&&host.authorize(body,'OKE')===true&&
        (!old||body.visibility.actors.includes(actor)),'revoked-knowledge');
      const entry=delivery.manifest.entries.find(item=>item.hash===body.hash);
      check(entry?.payloadHash===digest(body.payload),'omitted-knowledge');
      const origin=record.baseline.origin;
      items.push({subject:row.subject,statements:record.statements,revision:row.revision,authority:origin.authority,
        origin:origin.evidence,commit:row.git_commit,cause:record.delivery.cause,hash:row.artifact,
        dependencies:record.baseline.depends.map(ref=>ref.hash)});
    }
    if(query){
      const ranked=lexical.rankLexical(query,items.map(row=>({id:row.subject,text:row.statements.join('\n')})));
      const matches=new Set(ranked.map(row=>row.document.id));
      const included=new Set();
      for(const row of items.toReversed())if(matches.has(row.subject)||included.has(row.hash)){
        included.add(row.hash);
        for(const target of row.dependencies)included.add(target);
      }
      for(let i=items.length-1;i>=0;i--)if(!included.has(items[i].hash))items.splice(i,1);
    }
    const data={format:'orbit-oke/1',scope:digest(scope),purpose,mode:old?'historical':'current',
      manifest:delivery.manifestHash,query:query?digest(query):null,items};
    const result={...data,hash:digest(data)};
    check(Buffer.byteLength(canonical(result))<=maxBytes,'knowledge-budget');
    return result;
  }
  // The OCL host resolves its own approved context receipts. Raw context
  // fingerprints cannot be treated as UCS authority pins without a binding.
  async function invalidate(notification,resolveContexts){
    const notice=structuredClone(notification);
    check(notice?.scope?.runtimeId===scope.runtimeId&&notice.scope.projectId===scope.projectId&&
      notice.scope.workspaceId===scope.workspaceId&&['regression','failed-validation'].includes(notice.reason)&&
      hash(notice.revision)&&Array.isArray(notice.contexts)&&notice.contexts.length>0&&notice.contexts.length<=128&&
      notice.contexts.every(hash)&&typeof resolveContexts==='function','invalid-feedback');
    grant('invalidate',notice);
    return changeSet(pool,async db=>{
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,123))',[encoded]);
      const refs=await resolveContexts({db,scope:structuredClone(scope),notice:structuredClone(notice)});
      check(Array.isArray(refs)&&refs.length<=128&&refs.every(hash),'invalid-context-pins');
      if(!refs.length)return [];
      const {rows}=await db.query("SELECT body FROM orbit_ucs.artifacts WHERE body->'scope'=$1::jsonb AND digest=ANY($2::text[])",
        [encoded,sorted(refs)]);
      check(rows.length===new Set(refs).size&&rows.every(row=>permission(validateEnvelope(row.body),'invalidate')),
        'foreign-feedback');
      return invalidateGraph(db,scope,sorted(refs));
    });
  }
  return Object.freeze({publish,inspect,reconcile,slice,invalidate});
}
