import {canonical,compileContext,consumers,defaultContextCompilerPolicy,digest,hashText,validateEnvelope} from './ucs-contract.mjs';

const fields = {
  PCR:[], CE:['card','execution','decision','conversation','result','memory'],
  CC:['card','decision','rule','evidence','contract','test','diff'],
  RAG:['card','decision','evidence','memory','contract','component','domain.inventory'],
  DA:['component','diff','contract'], PCE:['rule','diff','contract','test','evidence'],
  DSR:['rule','diff','contract','test','evidence'], ARP:['profile','contract','component'],
  MPR:['model','profile'], OKE:['cards.snapshot','cards.evr','artifact','decision','rule','evidence','tool','test','result','domain.inventory'],
};
const profilePolicy = {
  PCR:['scope + ids + relations','pinned references'],
  CE:['execution + rules + clock','execution context'],
  CC:['required instructions + evidence + budget','compiler input and receipt'],
  RAG:['scoped query + version + relevance','cited fragments and confidence'],
  DA:['components + typed dependencies + diff','graph input'],
  PCE:['rules + impact + tests','consistency evidence'],
  DSR:['current and declared contracts + evidence','reconciliation input'],
  ARP:['capabilities + profiles','eligible candidate descriptions'],
  MPR:['capacity + availability + budget','routing inputs'],
  OKE:['reviewed events + artifacts + origin','versioned knowledge material'],
};
export function consumerProfiles(){
  return consumers.map(consumer=>({consumer,revision:1,types:[...fields[consumer]],inputs:profilePolicy[consumer][0],
    output:profilePolicy[consumer][1],permission:'scope + actor + product + consumer + host authority',fallback:'block-required-or-defer'}));
}
const byteLength = value => Buffer.byteLength(canonical(value));
const mandatory = item => item.type==='rule' || item.payload.essential===true;
const receipt = item => ({id:item.id,type:item.type,version:item.version,hash:item.hash,origin:item.origin,
  observedAt:item.observedAt,expiresAt:item.expiresAt,authority:item.authority,dependencies:item.dependencies});

// The caller owns the authenticated principal, retrieval grants and required pins.
// Never infer permission from the visibility field of a self-signed document.
export function projectContext(items,host) {
  const {scope,consumer,actorId,product,at,authorize,required=[],previous=[],maxBytes,reportedTokens}=host;
  if (!consumers.includes(consumer) || !Number.isSafeInteger(maxBytes) || maxBytes<1 || maxBytes>2_000_000 ||
      !Array.isArray(items) || !Array.isArray(previous) || previous.length>512 || !Array.isArray(required) ||
      !Number.isFinite(Date.parse(at)) || typeof authorize!=='function' || items.length>512)
    throw new Error('Invalid host policy');
  const policy=digest({scope,consumer,actorId,product,acl:host.aclVersion,revision:1,
    query:consumer==='RAG'?host.retrieval?.queryHash??null:null});
  const candidates=new Map(), mandatoryIds=new Set(required);
  if (!['direct','search','graph','git-approved','authorized-host-input'].includes(host.retrievalSource??'authorized-host-input'))
    throw new Error('Unknown retrieval origin');
  const atTime=Date.parse(at);
  for(const input of items) {
    const item=validateEnvelope(JSON.parse(canonical(input)));
    if(canonical(item.scope)!==canonical(scope))throw new Error('Cross-scope context');
    if(candidates.has(item.id)) {
      if(candidates.get(item.id).hash!==item.hash) throw new Error('Conflicting source versions');
      continue;
    }
    const visibility=item.visibility;
    if (!visibility.products.includes(product)||!visibility.consumers.includes(consumer)||!visibility.actors.includes(actorId)
      || item.approval!=='approved'||Date.parse(item.observedAt)>atTime||Date.parse(item.expiresAt)<=atTime
      || authorize(item,consumer)!==true) throw new Error('Unauthorized or stale context');
    candidates.set(item.id,item);
    if(mandatory(item))mandatoryIds.add(item.id);
  }
  const visited=new Set(),active=new Set(),ordered=[];
  function resolve(id) {
    const item=candidates.get(id);
    if(!item || active.has(id))throw new Error('Unavailable or cyclic reference');
    if(visited.has(id))return;
    active.add(id);
    for(const dependency of item.dependencies){
      const target=candidates.get(dependency.id);
      if(target?.hash!==dependency.hash || target.version!==dependency.version)throw new Error('Stale pinned dependency');
      resolve(dependency.id);
    }
    active.delete(id);
    visited.add(id);
    ordered.push(item);
  }
  for(const id of [...mandatoryIds].sort())resolve(id);
  const requiredClosure=new Set(visited);
  for(const id of [...candidates.keys()].sort())resolve(id);
  const seen=new Set(), delivered=new Set(), entries=[], bodies=[], deferred=[];
  const projection={schemaVersion:1,consumer,scope:JSON.parse(canonical(scope)),policy,entries,bodies};
  let bytes=byteLength(projection);
  const reusable=new Set(previous.filter(pin=>pin.policy===policy).map(pin=>pin.hash+'/'+pin.payloadHash));
  for(const item of ordered){
    const essential=requiredClosure.has(item.id);
    const send=essential || fields[consumer].includes(item.type);
    const entry={...receipt(item),reason:essential?'required':send?'profile':'reference'};
    const payloadHash=digest(item.payload);
    const reuse=send && reusable.has(item.hash+'/'+payloadHash);
    const add=send && !reuse && !seen.has(payloadHash);
    if(send)entry.payloadHash=payloadHash;
    if(reuse)entry.reason='already-delivered';
    if(consumer==='DA'){
      entry.edges=item.dependencies.map(ref=>({kind:'depends-on',target:ref.hash}));
      entry.change=previous.some(pin=>pin.policy===policy && pin.id===item.id)
        ?previous.some(pin=>pin.policy===policy && pin.hash===item.hash)?'unchanged':'updated':'added';
    }
    if(consumer==='RAG'){
      const score=host.retrieval?.scores?.[item.hash];
      if(!/^[a-f0-9]{64}$/.test(host.retrieval?.queryHash) || !Number.isFinite(score) || score<0 || score>1)
        throw new Error('Missing scoped retrieval evidence');
      entry.citation={queryHash:host.retrieval.queryHash,confidence:score,source:item.origin.source};
    }
    const body=add?{hash:payloadHash,payload:item.payload}:null;
    const increment=byteLength(entry)+Number(entries.length>0)+(add?byteLength(body)+Number(bodies.length>0):0);
    if(bytes+increment>maxBytes || item.dependencies.some(ref=>!delivered.has(ref.hash))){
      if(essential)throw new Error('Mandatory context exceeds budget');
      deferred.push(item.hash);
      continue;
    }
    entries.push(entry);
    delivered.add(item.hash);
    bytes+=increment;
    if(add)bodies.push(body);
    if(add)seen.add(payloadHash);
  }
  const deliveredBytes=byteLength(projection);
  if(deliveredBytes>maxBytes)throw new Error('Insufficient envelope budget');
  if(reportedTokens!=null && (!Number.isSafeInteger(reportedTokens)||reportedTokens<0))throw new Error('Invalid provider receipt');
  const manifest={...projection,bodies:bodies.map(body=>body.hash),composition:digest(projection),deferred,
    retrieval:host.retrievalSource??'authorized-host-input',selectedAt:new Date(at).toISOString(),
    accounting:{maxBytes,deliveredBytes,fullBytes:byteLength(items),tokens:reportedTokens??deliveredBytes,
      method:reportedTokens==null?'utf8-bytes-upper-bound/1':'provider',estimated:reportedTokens==null}};
  return {projection,manifest,manifestHash:digest(manifest)};
}

// A host loads exactly the pins it can still read. Pagination and reuse never
// authorize a fetch. A stale or revoked source invalidates a previous receipt.
export function resolveReference(item,ref,host,dependencies=[]) {
  if(!item || item.id!==ref.id || item.version!==ref.version || item.hash!==ref.hash)throw new Error('Reference invalidated');
  return projectContext([...dependencies,item],{...host,previous:[],required:[item.id]}).projection;
}

export function compileUniversalContext(items,host,identity,policy=defaultContextCompilerPolicy(),compiler=compileContext) {
  if(host.consumer!=='CC'||identity.runtimeId!==host.product||identity.actorId!==host.actorId||
    identity.projectId!==host.scope.projectId||identity.workspaceId!==host.scope.workspaceId)
    throw new Error('Mismatched compiler identity');
  const {projection,manifest}=projectContext(items,{...host,previous:[]});

  const scope={runtimeId:identity.runtimeId,projectId:identity.projectId,actorId:identity.actorId,workspaceId:identity.workspaceId};
  const sources=projection.entries.map(entry=>({schemaVersion:1,id:entry.id,type:entry.type,origin:entry.origin.source,
    resourceId:entry.id,ownerId:scope.projectId,scope,version:String(entry.version),contentHash:entry.hash,
    availability:'available',required:entry.reason==='required',selectionReason:entry.reason,
    dependencies:entry.dependencies.map(ref=>ref.id),trust:'documental',observedAt:entry.observedAt}));
  const blocks=projection.bodies.map(({hash,payload},index)=>{
    const refs=projection.entries.filter(row=>row.payloadHash===hash);
    return {id:'ucs-'+index,section:refs.some(row=>row.type==='rule')?'rules':'technical',kind:'structured',
      sourceIds:refs.map(row=>row.id),required:refs.some(row=>row.reason==='required'),text:canonical(payload)};
  });
  const result=compiler({identity,sources,blocks,policy});
  const compiled={...manifest,compiler:{fingerprint:result.fingerprint,status:result.status,
    decisions:result.decisions,metrics:result.metrics,textHash:hashText(result.text)}};
  return {result,projection,manifest:compiled,manifestHash:digest(compiled)};
}

// Return one deterministic page plus resumable references. Clients may only
// resume against the same host selection, purpose and exact source versions.
export function readPage(items,host,{limit=16,cursor}={}) {
  if (!Number.isSafeInteger(limit)||limit<1||limit>128) throw new Error('Invalid UCS page size');
  const full=projectContext(items,{...host,maxBytes:2_000_000});
  const ids=full.manifest.entries.filter(row=>row.reason!=='required').map(row=>row.id);
  const snapshot=digest({policy:full.projection.policy,selection:full.manifest.entries.map(row=>row.hash),
    required:host.required??[],budget:host.maxBytes,consumer:host.consumer});
  if(full.manifest.deferred.length || cursor && (cursor.snapshot!==snapshot || !Number.isSafeInteger(cursor.offset) ||
      cursor.offset<0||cursor.offset>=ids.length))throw new Error('Unavailable page or invalid cursor');
  const offset=cursor?.offset??0;
  const pageIds=new Set(ids.slice(offset,offset+limit));
  const byId=new Map(items.map(item=>[item.id,item]));
  const include=id=>{
    for(const dep of byId.get(id).dependencies)if(!pageIds.has(dep.id)){
      pageIds.add(dep.id);
      include(dep.id);
    }
  };
  for(const id of pageIds)include(id);
  for(const entry of full.manifest.entries)if(entry.reason==='required')pageIds.add(entry.id);
  const page=projectContext(items.filter(row=>pageIds.has(row.id)),host);
  if(page.manifest.deferred.length)throw new Error('Reduce page size or review budget');
  const next=offset+limit;
  return {...page,next:next<ids.length?{offset:next,snapshot}:null};
}
