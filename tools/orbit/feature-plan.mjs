import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {canonical,digest,envelope} from './ucs-contract.mjs';
import {compileUniversalContext} from './ucs-context.mjs';

const require=createRequire(new URL('../../forge/app/package.json',import.meta.url));
const {require:load}=require('tsx/cjs/api');
const {analyzeCardDependencies}=load(fileURLToPath(new URL(
  '../../packages/orbit-cards/src/card-dependency-graph.ts',import.meta.url)),import.meta.url);
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const valid=value=>typeof value==='string'&&uuid.test(value);
export const pin=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const check=(condition,code='invalid-demand')=>{if(!condition)throw Error(code);};
export const equal=(a,b)=>canonical(a)===canonical(b);
export const ticket=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9_-]{0,62}$/.test(value);
const unique=data=>[...new Set(data)].sort();
const token=value=>typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,60}$/.test(value);
const blocking=link=>['mandatory','execution'].includes(link.kind);
const byId=(a,b)=>a.id.localeCompare(b.id,'en');
const asCriterion=(id,item)=>({key:item.key,required:item.required,origin:id,ref:item.ref});

export function selection(input){
  const {feature,primary,members}=input;
  check(ticket(feature)&&Array.isArray(members)&&members.length>0&&members.length<=48&&members.every(valid)&&
    members.includes(primary)&&members.length===new Set(members).size,'invalid-selection');
  return {feature,primary,members:unique(members)};
}

async function graph({db,scope,seed,loadCard,permit}){
  const nodes=new Map(),links=[];
  let queue=unique(seed);
  while(queue.length){
    check(nodes.size+queue.length<=256,'graph-limit');
    const {rows}=await db.query(`SELECT c.id,c.card_revision AS revision,c.title,c.list_id,c.ai_project_id,
      c.kind,c.archived_at,r.content_hash,s.revision AS set_version,
      encode(sha256(convert_to(r.snapshot::text,'UTF8')),'hex') AS expected
      FROM cards c JOIN card_revisions r ON r.card_id=c.id AND r.revision=c.card_revision
      LEFT JOIN card_dependency_sets s ON s.card_id=c.id WHERE c.id=ANY($1::uuid[]) ORDER BY c.id FOR SHARE OF c,r`,[queue]);
    check(rows.length===queue.length,'inaccessible-linked-card');
    for(const item of rows){
      check(permit('read-card',{card:item.id,revision:item.revision})&&item.content_hash===item.expected&&
        item.kind==='normal'&&!item.archived_at&&item.ai_project_id===scope.projectId,'inaccessible-linked-card');
      const state=await loadCard({db,scope:structuredClone(scope),card:structuredClone(item)});
      check(state?.board===scope.boardId&&state.project===scope.projectId&&state.repository===scope.repositoryId&&
        state.acl===scope.acl&&ticket(state.feature)&&pin(state.meaning)&&pin(state.related)&&pin(state.validity)&&
        Array.isArray(state.decisions)&&state.decisions.every(pin)&&Array.isArray(state.criteria)&&state.criteria.length<=32&&
        state.criteria.length>0&&state.criteria.every(entry=>ticket(entry.key)&&typeof entry.required==='boolean'&&pin(entry.ref))&&
        new Set(state.criteria.map(entry=>entry.key)).size===state.criteria.length&&state.criteria.some(entry=>entry.required)&&
        token(state.area)&&pin(state.context)&&Array.isArray(state.paths)&&state.paths.length<=32&&
        state.paths.every(path=>typeof path==='string'&&path.length<=300&&/^[a-zA-Z0-9./_-]+$/.test(path)&&
          !path.split('/').some(element=>['.','..','','.git'].includes(element))),'unauthorized-material');
      const sourcePin={id:item.id,titleHash:digest(item.title),revision:item.revision,hash:item.content_hash,setVersion:item.set_version??0,
        placement:digest([item.list_id,state.board,state.project]),feature:state.feature,context:state.context,
        semantic:state.meaning,related:state.related,decisions:unique(state.decisions),validity:state.validity,
        criteria:state.criteria.map(rule=>asCriterion(item.id,rule)).sort((a,b)=>a.key.localeCompare(b.key,'en')),
        area:state.area,paths:unique(state.paths)};
      nodes.set(item.id,{pin:sourcePin,title:item.title,external:state.external??null});
    }
    const {rows:edges}=await db.query(`SELECT card_id AS "cardId",depends_on_card_id AS "dependsOnCardId",
      kind,captured_revision AS "capturedRevision" FROM card_dependencies
      WHERE card_id=ANY($1::uuid[]) OR depends_on_card_id=ANY($1::uuid[])
      ORDER BY card_id,depends_on_card_id FOR SHARE`,[queue]);
    const batch=new Set(queue),next=new Set();
    for(const edge of edges){
      const {cardId:a,dependsOnCardId:b}=edge;
      if(!nodes.has(a))next.add(a);
      if(!nodes.has(b))next.add(b);
      if(batch.has(a)&&!batch.has(b)&&nodes.has(b)||batch.has(b)&&!batch.has(a)&&nodes.has(a))continue;
      links.push(edge);
    }
    check(links.length<=768,'graph-limit');
    queue=unique([...next]);
  }
  return {nodes,links:links.sort((a,b)=>canonical(a).localeCompare(canonical(b),'en'))};
}

function executionOrder(members,links){
  const left=new Set(members),order=[];
  while(left.size){
    const available=[...left].filter(id=>!links.some(row=>blocking(row)&&row.cardId===id&&left.has(row.dependsOnCardId)));
    check(available.length,'execution-cycle');
    for(const id of available){order.push(id);left.delete(id);}
  }
  return order;
}

function diff(node,before){
  if(!before)return ['new-reference'];
  return Object.keys(node).filter(key=>!equal(before[key],node[key]));
}
const proofFields=['semantic','related','decisions','criteria','context','area','paths','placement','validity','feature'];
const mustReview=(fields)=>fields.some(key=>proofFields.includes(key));

export async function preparePlan({db,scope,actor,input,prior,loadCard,permit,resolveScope}){
  const selected=selection(input);
  const {primary,members,feature}=selected;
  const seed=unique([...members,...(prior?.watched??[])]);
  const {nodes,links}=await graph({db,scope,seed,loadCard,permit});
  const workspace=await resolveScope({db,actor,scope:structuredClone(scope),selection:structuredClone(selected),
    cards:members.map(id=>nodes.get(id).pin)});
  check(ticket(workspace.agent)&&ticket(workspace.instance)&&pin(workspace.definition)&&pin(workspace.policy)&&
    pin(workspace.objective)&&pin(workspace.components)&&pin(workspace.git)&&pin(workspace.contracts)&&
    pin(workspace.rules)&&pin(workspace.impact)&&pin(workspace.recovery)&&pin(workspace.validation)&&
    pin(workspace.configuration)&&Number.isSafeInteger(workspace.budget)&&workspace.budget>=0&&workspace.budget<=12&&
    Array.isArray(workspace.collaborators)&&workspace.collaborators.every(ticket)&&
    new Set(workspace.collaborators).size===workspace.collaborators.length&&!workspace.collaborators.includes(workspace.agent),
    'missing-feature-contract');
  const shared=Object.fromEntries(['agent','instance','definition','policy','objective','components','git','contracts',
    'rules','impact','recovery','validation','configuration','budget','collaborators'].map(key=>[key,workspace[key]]));
  check(members.every(id=>nodes.get(id).pin.feature===feature)&&(!prior||
    prior.primary===primary&&prior.feature===feature&&prior.members.every(id=>members.includes(id))),'incompatible-group');
  const duplicates=await db.query('SELECT card FROM orbit_ucs.feature_member WHERE card=ANY($1::uuid[]) AND goal IS DISTINCT FROM $2',
    [members,prior?.goal??null]);
  check(!duplicates.rowCount,'already-grouped');
  const inspected=[...nodes.values()].sort((a,b)=>byId(a.pin,b.pin));
  const previous=new Map(prior?.pins.map(pin=>[pin.id,pin])??[]);
  const changed=new Map();
  const semantic=new Set();
  for(const {pin} of inspected){
    const fields=diff(pin,previous.get(pin.id));
    if(!fields.length)continue;
    changed.set(pin.id,fields);
    if(mustReview(fields)||!previous.has(pin.id))semantic.add(pin.id);
  }
  const stale=links.filter(link=>link.capturedRevision!==nodes.get(link.dependsOnCardId).pin.revision);
  const roots=unique([...changed.keys(),...stale.filter(link=>!prior?.links.some(old=>equal(old,link)))
    .map(link=>link.dependsOnCardId)]);
  const analysis=analyzeCardDependencies(inspected.map(({pin})=>({id:pin.id,revision:pin.revision})),links,roots);
  check(analysis.issues.every(issue=>issue.code==='stale-reference'),'invalid-dependency-graph');
  const order=executionOrder(members,links);
  const upstream=new Set(members);
  for(const card of upstream)for(const link of links.filter(edge=>edge.cardId===card&&blocking(edge)))upstream.add(link.dependsOnCardId);
  const gate=[];
  for(const card of upstream)if(!members.includes(card)){
    const {pin:source,external}=nodes.get(card);
    check(external?.revision===source.revision&&pin(external.receipt)&&external.status==='verified'&&
      permit('external-evidence',{source,external}),'prerequisite-unverified');
    gate.push({id:card,revision:source.revision,receipt:external.receipt});
  }
  const requests=[];
  const impacted=new Map(analysis.affected.map(item=>[item.cardId,item]));
  const sharedChanged=prior&&!equal(prior.governance,shared);
  const edits=links.filter(link=>!prior?.links.some(old=>equal(old,link)));
  for(const {pin} of inspected){
    const id=pin.id;
    const affected=impacted.get(id);
    const fields=changed.get(id)??[];
    const causes=affected?.changedSources??[];
    const review=Boolean((prior&&semantic.has(id))||sharedChanged&&members.includes(id)||
      (affected?.reviewRequired&&causes.some(source=>semantic.has(source)))||
      (prior&&edits.some(link=>link.cardId===id&&blocking(link)))||
      stale.some(link=>link.cardId===id&&blocking(link)&&causes.includes(link.dependsOnCardId)));
    if(!fields.length&&!affected&&!(sharedChanged&&members.includes(id))&&!edits.some(row=>row.cardId===id))continue;
    const body={card:id,version:pin.revision,previous:previous.get(id)?.revision??null,fields,
      mode:review?'human':affected?.noticeOnly?'notice':affected?.contextRefreshRequired?'refresh':'verify',
      propagation:affected?.kinds??[],causes:causes.map(source=>({card:source,revision:nodes.get(source).pin.revision,
        changes:changed.get(source)??['pinned-link']})),reference:pin.hash,
      before:previous.has(id)?digest(previous.get(id)):null,after:digest(pin),
      proof:digest([pin,causes.map(source=>nodes.get(source).pin),shared,affected?.causes??[]])};
    requests.push({...body,id:digest([scope,feature,body])});
  }
  const contexts={};
  for(const card of order){
    const required=new Set([card]);
    for(const id of required)for(const link of links)if(link.cardId===id&&link.kind!=='informative')required.add(link.dependsOnCardId);
    const relied=inspected.map(item=>item.pin).filter(pin=>required.has(pin.id));
    // Receipts pin factual effects. Informative references cannot change
    // execution policy. Revisions alone are excluded from semantic comparison.
    const work=relied.map(({id,revision,hash,setVersion,titleHash,...rest})=>({id,...rest}));
    const edges=links.filter(edge=>required.has(edge.cardId)&&edge.kind!=='informative')
      .map(({capturedRevision,...edge})=>edge);
    const content=digest({scope,card,work,edges,shared,gate:gate.filter(row=>required.has(row.id))});
    const row=nodes.get(card).pin;
    contexts[card]={content,refs:relied.map(({id,revision,hash})=>({id,revision,hash})),
      contract:digest([row.criteria,shared.contracts,content]),needs:edges.filter(edge=>edge.cardId===card&&blocking(edge))
        .map(edge=>edge.dependsOnCardId).filter(parent=>members.includes(parent))};
  }
  const manifest={version:1,kind:'feature-goal',scope,feature,primary,members,order,
    pins:inspected.map(row=>row.pin),links,watched:inspected.map(row=>row.pin.id),governance:shared,
    gate:gate.sort(byId),contexts,objective:shared.objective,requests,branch:null,release:null};
  const bindingHash=digest({...manifest,requests:[]});
  return {manifest,hash:bindingHash,requests,impact:analysis.affected,selected,workspace,
    cards:inspected.map(({pin,title})=>({id:pin.id,revision:pin.revision,title,layer:pin.area,
      member:members.includes(pin.id),criteria:pin.criteria,scope:pin.paths}))};
}

export function compileFeature({manifest,card,visibility,metadata,identity,host,knowledge=[]}){
  const {scope:{boardId,acl,...scope},contexts}=manifest;
  const local=manifest.pins.find(row=>row.id===card);
  const relation=contexts[card];
  const cardData=metadata.content;
  check(identity.cardId===card&&identity.cardRevision===local.revision&&digest(cardData.title)===local.titleHash&&digest(cardData.criteria)===digest(local.criteria),
    'changed-criterion');
  const lines=[cardData.description, ...cardData.criteria.map(rule=>rule.key+' '+rule.ref),
    'Context '+relation.content,'Objective '+manifest.objective];
  const origin={producer:scope.runtimeId,source:'feature-goal'};
  const item=envelope({...metadata.envelope,id:card,version:local.revision,scope,visibility,origin,
    dependencies:[],approval:'approved'},'card',{title:cardData.title,description:lines.join('\n')});
  const entries=[item,...knowledge];
  const compilation=compileUniversalContext(entries,{...host,scope,actorId:identity.actorId,product:scope.runtimeId,consumer:'CC',
    previous:[],required:entries.map(item=>item.id)},identity);
  check(compilation.result.status==='ready'&&!compilation.manifest.deferred.length,'context-incomplete');
  return {hash:compilation.manifestHash,manifest:compilation.manifest,packet:compilation.result.text,
    selector:relation.refs,origins:local.criteria};
}
