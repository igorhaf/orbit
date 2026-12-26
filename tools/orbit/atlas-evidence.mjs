import {digest} from './ucs-contract.mjs';
import {pin,check} from './feature-plan.mjs';
import {validationObservation} from './architecture-observation.mjs';
import {graphDocument,fromCheckout,applyJourney,projectRuntime} from './project-atlas.mjs';

const freshKey=scope=>digest(['atlas',scope]);
function freeze(input){
  const pending=[input],done=new Set();
  while(pending.length){
    const value=pending.pop();
    if(!value||typeof value!=='object'||done.has(value))continue;
    done.add(value);
    for(const nested of Object.values(value))pending.push(nested);
    Object.freeze(value);
  }
  return input;
}
const sorted=items=>[...new Set(items)].sort();
const fields={
  shape:['kind','label','layer','parent','children','responsibility','customers','capabilities','files','revision'],
  version:['observed','expected','installed','branch','release','updated'],
  contract:['contract','inputs','outputs','criteria','policy'],
  health:['runtime','monitor','telemetry','fitness'],
  evidence:['evidence','reference','proof','changes']
};
function footprint(node,names){
  return digest(names.map(name=>[name,node[name]??null]));
}

export function difference(left,right){
  check(left.key===right.key,'different-scope');
  const before=new Map(left.nodes.map(row=>[row.id,row]));
  const after=new Map(right.nodes.map(row=>[row.id,row]));
  const changes=[];
  for(const id of sorted([...before.keys(),...after.keys()])){
    const a=before.get(id),b=after.get(id);
    if(a&&b&&a.signature===b.signature)continue;
    const reasons=!a?['added']:!b?['removed']:Object.entries(fields).filter(([,names])=>
      footprint(a,names)!==footprint(b,names)).map(([name])=>name);
    const files=new Map((a?.paths??[]).map(item=>[item.path,item.object]));
    const later=new Map((b?.paths??[]).map(item=>[item.path,item.object]));
    const paths=sorted([...files.keys(),...later.keys()]).filter(path=>files.get(path)!==later.get(path))
      .map(path=>({path,from:files.get(path)??null,to:later.get(path)??null}));
    const context=[a,b].filter(Boolean);
    const cards=sorted(context.map(row=>row.card).filter(Boolean));
    changes.push({id,reasons:reasons.length?reasons:['fields'],paths,cards,from:a?.signature??null,to:b?.signature??null});
  }
  const old=new Map(left.edges.map(row=>[row.id,row]));
  const current=new Map(right.edges.map(row=>[row.id,row]));
  const links=[];
  for(const id of sorted([...old.keys(),...current.keys()])){
    const a=old.get(id),b=current.get(id);
    if(!a||!b||digest(a)!==digest(b))links.push({id,from:(a??b).from,to:(a??b).to,kind:(a??b).kind,
      op:a?b?'changed':'removed':'added'});
  }
  const delta={from:left.id,to:right.id,nodes:changes,edges:links};
  return {...delta,proof:digest(delta)};
}

function gates(graph,source){
  for(const [id,checkId] of [['forge','global_gate'],['core','global_gate'],['global_gate','global_gate']]){
    const target=graph.nodes.get(id);
    const code=graph.nodes.get(checkId);
    const reports=new Map();
    for(const node of graph.nodes.values()){
      if(!node.proof)continue;
      if(node.id===checkId)reports.set(node.proof.hash,node.proof);
    }
    // An archived run is only retrospective and must point to the exact
    // reviewed file. Neither a health sample nor a test run is a promotion.
    target.fitness={component:id,source:'historical-receipts',authority:false,
      proofs:[...reports.values()],decision:'desconhecido',baseline:source.commit,observedAt:null};
    if(code.proof)target.fitness.lastVerifiedCode=code.proof.hash;
  }
}
function operational(graph,value,recorded){
  if(!value?.candidate)return;
  const id='matrix-'+value.goal;
  const gate=graph.nodes.get(id);
  const time=new Date(value.at).toISOString();
  const result=validationObservation({ok:true,verificationStatus:'passed',
    checks:value.candidate.components.map(row=>({id:row.repository,key:row.commit,status:'passed',evidenceHash:row.artifact}))});
  const metrics={component:result.component,source:'OAM',reference:result.referenceHash,
    captured:time,recorded,status:result.status,counters:result.counters,unit:'verificações',lab:true};
  gate.observation=metrics;
  gate.fitness={projection:value.candidate.matrix,component:'global_gate',checks:result.counters.validationChecksExecuted,
    worker:'forge',status:result.status,operationalAuthority:false,tree:value.candidate.gate};
  graph.connect('validation',gate.id,'proof',metrics.reference);
  graph.connect(gate.id,'oam','data',metrics.reference);
  graph.group('validation_dev','Entrega e validação',[['journey','candidate','global_gate','validation',id,'oam','atlas']]);
}
function linkDocs(graph,revision){
  const known=new Map();
  for(const node of [...graph.nodes.values()]){
    if(node.kind==='contract'||node.kind==='evidence')continue;
    for(const path of node.evidence){
      if(!path.endsWith('.md')&&!path.endsWith('_EVIDENCE.json'))continue;
      const source=revision.revisions.get(path);
      if(!source?.object||source.kind!=='blob')continue;
      const id='reference-'+digest(path).slice(0,21);
      if(!known.has(id)){
        known.set(id,path);
        graph.add(id,path.split('/').at(-1),'reference','reconciliation',{layer:'implementado',
          project:'platform',repository:'orbit',responsibility:'Referência de versão fixa para consulta autorizada',
          inputs:['Fonte registrada'],outputs:['Metadados de publicação'],description:'Conhecimento · referência versionada',
          reference:source.object,updated:source.at??null,evidence:[path],
          observed:{commit:source.commit??null,version:null,tag:null,release:null,baseline:null}});
        graph.connect('reconciliation',id,'knowledge',path);
      }
      graph.connect(id,node.id,'knowledge',path);
    }
  }
  if(known.size)graph.group('history_docs','Conhecimento e fontes',Array.from(known.keys(),id=>['reconciliation',id]));
}

export function atlasReader({scope,actor,allow,permitted,targets,verify,readBinding,clock=Date.now}){
  check(scope?.project&&scope?.board&&pin(scope.acl)&&actor&&
    [allow,permitted,readBinding,verify].every(item=>typeof item==='function'),'atlas-access-required');
  scope=structuredClone(scope);
  const key=freshKey({...scope,actor});
  const authorize=(operation,target)=>allow({operation,actor,scope:structuredClone(scope),target})===true;
  const report=new Map();
  function get(id){
    const ticket=report.get(id);
    check(ticket&&authorize('read',ticket.stage),'forbidden-snapshot');
    const {snapshot}=ticket;
    check(snapshot.key===key&&snapshot.id===id&&Object.isFrozen(snapshot)&&permitted(snapshot)===true,'expired-visibility');
    return snapshot;
  }
  const ledger=()=>[...report.keys()].filter(id=>authorize('read',report.get(id).stage)&&permitted(report.get(id).snapshot)===true).map(id=>{
    const projection=get(id);
    return {id,stage:projection.stage,recorded:projection.recorded,source:projection.source};
  });
  async function store({revision,stage,demand=null,runtime=[],captured=new Date(clock()).toISOString()}){
    check(authorize('capture',stage)&&Date.parse(captured)<=clock()&&Number.isSafeInteger(Date.parse(captured))&&
      (!demand||stage==='dev'&&authorize('linked-demand',demand.goal)),'invalid-snapshot');
    const graph=graphDocument({stage,recorded:captured,key,authorize,source:{commit:revision.commit,
      labels:revision.refs,recorded:revision.at,version:revision.input.schema,registry:revision.revisions.get(
        'workspace/app/apps/web/public/architecture-registry.json').object,mode:demand?'DEV · dados sintéticos':'Git · somente leitura'}});
    fromCheckout(revision,graph,targets);
    applyJourney(graph,demand);
    linkDocs(graph,revision);
    gates(graph,revision);
    operational(graph,demand,captured);
    await projectRuntime(graph,{stage,telemetry:runtime,verify,now:Date.parse(captured)});
    const payload=graph.finish();
    check(permitted(payload)===true&&authorize('read',stage),'atlas-denied');
    if(report.has(payload.id))return get(payload.id);
    const {id,...sealed}=payload;
    // Verify once on admission. Every nested entry stays immutable and
    // visibility is checked again for each operation, even on a cache hit.
    const snapshot=freeze(structuredClone(payload));
    check(digest(sealed)===id,'corrupt-atlas');
    report.set(id,{stage,snapshot});
    return get(id);
  }
  function compare(before,after){
    const left=get(before),right=get(after);
    check(authorize('compare',left.stage)&&authorize('compare',right.stage),'atlas-comparison-forbidden');
    return difference(left,right);
  }
  async function read({snapshot,kind,id}){
    const view=get(snapshot);
    const node=view.nodes.find(row=>row.id===id);
    check(node&&authorize('detail',id)&&['file','revision','evidence','link'].includes(kind),'atlas-not-found');
    const answer=await readBinding({kind,node:structuredClone(node),view:view.id,scope:structuredClone(scope)});
    check(allow({operation:'detail',actor,scope,target:id})===true&&get(snapshot)===view,'atlas-forbidden');
    return answer;
  }
  return Object.freeze({store,compare,get,ledger,read});
}

export function drilldown(snapshot,focus,{folded=[],area=null,relation=null,search='',project='',repository='',state='',
  runtime='',branch='',commit='',release=''}={}){
  const map=new Map(snapshot.nodes.map(row=>[row.id,row]));
  const node=map.get(focus);
  check(node&&Array.isArray(folded)&&folded.every(id=>map.has(id))&&typeof search==='string'&&search.length<=160,'unknown-node');
  const path=[node];
  while(path.at(-1)?.parent)path.push(map.get(path.at(-1).parent));
  const selected=area?snapshot.views.find(view=>view.id===area):null;
  check(!area||selected,'missing-layer');
  const visited=new Set([focus]);
  const queue=[focus];
  let start=0;
  while(start<queue.length){
    const current=queue[start++];
    if(folded.includes(current))continue;
    for(const child of map.get(current).children)if(!visited.has(child)){
      visited.add(child);
      queue.push(child);
    }
  }
  const inView=selected?new Set(selected.paths.flat()):visited;
  const normalize=label=>String(label).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const needle=normalize(search.trim());
  const nearby=snapshot.edges.filter(row=>row.from===focus||row.to===focus);
  const ids=new Set(nearby.flatMap(row=>[row.from,row.to]));
  const matching=snapshot.nodes.filter(row=>{
    const versions=[row.expected,row.observed,row.installed];
    if(!row.projects.includes(project)&&project||repository&&row.repository!==repository||state&&row.layer!==state||
      runtime&&row.runtime!==runtime||branch&&row.branch!==branch||commit&&!versions.some(value=>value.commit===commit)||
      release&&!versions.some(value=>value.tag===release||value.release===release))return false;
    return (!needle||normalize([row.id,row.label,row.fullName,row.acronym,row.description,row.assignee,row.responsibility,
      row.project,row.repository,...row.evidence,row.origin?.path,row.card,row.goal].join(' ')).includes(needle));
  });
  const visible=new Set(matching.map(row=>row.id));
  const hits=matching.filter(row=>inView.has(row.id));
  const adjacent=nearby.filter(row=>!relation||row.kind===relation);
  const criteria=hits.filter(row=>row.id!==focus&&row.parent===focus);
  const paths=selected?selected.paths.filter(route=>route.some(id=>visible.has(id))).flatMap(route=>{
    const filtered=[];
    let part=[];
    for(const id of route){
      if(!visible.has(id)){if(part.length)filtered.push(part);part=[];continue;}
      part.push(id);
      if(folded.includes(id))break;
    }
    return [...filtered,...(part.length?[part]:[])];
  }):[];
  return {node,path:path.reverse(),direct:criteria,hits,paths,
    edges:adjacent.filter(row=>visible.has(row.from===focus?row.to:row.from)),
    neighbors:[...ids].filter(id=>visible.has(id)).map(id=>map.get(id))};
}
