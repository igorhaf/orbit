import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {topology} from './topology.mjs';
import {git,cleanEnv,verifyVersionManifest} from './generation-baseline.mjs';
import {digest} from './ucs-contract.mjs';
import {check,pin} from './feature-plan.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url));
const packagePath='workspace/app/apps/web/public/architecture-registry.json';

const oid=id=>typeof id==='string'&&/^[a-f0-9]{40}$/.test(id);
const hash=data=>createHash('sha256').update(data).digest('hex');
const unique=collection=>Array.from(new Set(collection)).sort();
const glossary={UI:'Interface do usuário',CLI:'Interface de linha de comando',RAG:'Recuperação aumentada por geração',
  GraphRAG:'Recuperação aumentada por geração por grafo',MCP:'Protocolo de contexto de modelos'};
const table=[
  ['journey','Jornada de funcionalidade','workspace_cards','tools/orbit/feature-goal.mjs','G24'],
  ['feature_approval','Escopo e contrato por origem','journey','tools/orbit/feature-plan.mjs','G24'],
  ['candidate','Manifesto de entrega','git','tools/orbit/feature-release.mjs','G25'],
  ['global_gate','Conciliação global de releases','gate','tools/orbit/global-reconciliation.mjs','G12'],
  ['catalog_dev','Biblioteca de engenharia','agent_registry','tools/orbit/agent-library.mjs','G26'],
  ['evr','Recibo de execução do Card','versioned','tools/orbit/cards-json.mjs','G13'],
  ['continuity','Identidade por tentativa','arp','tools/orbit/agent-continuity.mjs','G17'],
  ['reconciliation','Revisão de conhecimento','oke','tools/orbit/knowledge-reconciliation.mjs','G23'],
  ['atlas','Atlas dinâmico do projeto','architecture','tools/orbit/project-atlas.mjs','G27']
];
const flowTypes=Object.freeze({flow:'Fluxo arquitetural',requires:'Dependência de build',calls:'Chamada em execução',
  data:'Fluxo de dados',authority:'Autoridade',knowledge:'Atualização de conhecimento',deploy:'Implantação',
  contract:'Contrato',proof:'Evidência',tracks:'Rastreabilidade',release:'Dependência de release'});
export {flowTypes};
const sourcePath=path=>typeof path==='string'&&path.length<=350&&!/[\x00-\x1f\\:?<>|]/.test(path)&&
  path.split('/').every(item=>item&&!['.','..','.git','.env'].includes(item)&&!/(?:access|secret|credential)s?\.json$/i.test(item));
const status={implemented:'implementado',partial:'parcial',planned:'planejado',validated:'validado',
  blocked:'bloqueado',inactive:'legado/inativo','not-applicable':'não aplicável'};
const publicFields=['commit','version','tag','release','baseline'];
const absent=()=>Object.fromEntries(publicFields.map(field=>[field,null]));

function indexAt(commit){
  const env={...cleanEnv,GIT_NO_LAZY_FETCH:'1'};
  const run=(args,options={})=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null',...args],
    {env,cwd:root,maxBuffer:16777216,encoding:'utf8',stdio:['pipe','pipe','pipe'],...options});
  const read=path=>{
    check(sourcePath(path),'unauthorized-file');
    return run(['show',commit+':'+path]);
  };
  const requested=['.orbit/orbit.yaml','orbit.workspace.json','package.json',packagePath,
    'tools/orbit/architecture/registry.mjs','tools/orbit/architecture/component-metadata.mjs',
    ...table.map(row=>row[3]),...table.map(row=>'Data Doc/GOAL_003_CONSOLIDADO/'+row[4]+'_EVIDENCE.json')];
  const input=JSON.parse(read(packagePath));
  check(input.schema==='orbit-architecture-registry/1'&&Array.isArray(input.nodes)&&Array.isArray(input.relations)&&
    Array.isArray(input.views),'atlas-registry-incompatible');
  const files=unique([...requested,...input.nodes.flatMap(row=>[row.evidence,row.ownership?.source,...row.contracts,
    ...row.history.map(entry=>entry.reference),...row.validationEvidence])].filter(sourcePath));
  const output=run(['cat-file','--batch-check=%(objectname) %(objecttype)'],{input:files.map(path=>commit+':'+path+'\n').join('')});
  const revisions=new Map();
  for(const [i,line] of output.trimEnd().split('\n').entries()){
    const [object,kind]=line.split(' ');
    if(oid(object)&&['blob','tree'].includes(kind))revisions.set(files[i],{object,kind});
  }
  // One bounded Git walk. A missing last-change receipt stays unknown.
  const changed=run(['log','--first-parent','--max-count=60','--no-renames','--name-only',
    '--format=@@%H %ct',commit,'--',...files.filter(path=>revisions.has(path))]);
  let revision;
  for(const line of changed.split('\n')){
    if(line.startsWith('@@')){
      const [id,time]=line.slice(2).split(' ');
      revision={commit:id,at:new Date(Number(time)*1000).toISOString()};
    }else if(revision){
      const part=line.split('/');
      for(let i=part.length;i>0;i--){
        const item=revisions.get(part.slice(0,i).join('/'));
        if(item&&!item.commit)Object.assign(item,revision);
      }
    }
  }
  const catalog=JSON.parse(read('orbit.workspace.json'));
  const routes=catalog.runtimes.map(row=>({id:row.id,app:row.app}));
  const refs=git(root,'tag','--points-at',commit).split('\n').filter(tag=>/^[a-z0-9/-]{1,70}\/(?:v)?\d+\.\d+\.\d+[-a-z0-9.]*$/.test(tag));
  const checks=new Map();
  for(const goal of unique(table.map(row=>row[4]))){
    const path='Data Doc/GOAL_003_CONSOLIDADO/'+goal+'_EVIDENCE.json';
    if(!revisions.has(path))continue;
    const card=JSON.parse(read(path));
    if(card.goal!==goal)continue;
    const totals=card.runs?.map(row=>row.pass)??[];
    if(totals.length&&totals.every(Number.isSafeInteger)&&card.runs.every(row=>Array.isArray(row.summary)&&
      row.summary.some(line=>/fail\s+0\b/.test(line))))checks.set(goal,{path,proof:hash(read(path)),
        total:totals.reduce((a,b)=>a+b,0),inputs:card.inputs,location:revisions.get(path).commit??null});
  }
  const cachedVersions=new Map();
  const memo=new Map();
  const version=path=>{
    if(!sourcePath(path))return null;
    if(memo.has(path))return memo.get(path);
    const source=revisions.get(path);
    if(!source)return null;
    const owner=catalog.sharedPackages.find(item=>path===item.path||path.startsWith(item.path+'/'));
    const runtime=routes.find(item=>path===item.app||path.startsWith(item.app+'/'));
    const pkg=owner?.path??(runtime?runtime.app+'/apps/'+(path.includes('/apps/web/')?'web':'api'):
      path.startsWith('tools/orbit/')?'':null);
    const pathToPackage=pkg===null?null:(pkg?pkg+'/':'')+'package.json';
    let declared=null;
    if(pathToPackage){
      if(!cachedVersions.has(pathToPackage)){
        try{cachedVersions.set(pathToPackage,JSON.parse(read(pathToPackage)).version??null);}
        catch{cachedVersions.set(pathToPackage,null);}
      }
      declared=cachedVersions.get(pathToPackage);
    }
    const origin={path,repo:'orbit',object:source.object,kind:source.kind,updated:source.at??null,
      revision:source.commit??null,project:runtime?.id??owner?.id??'platform',module:owner?.id??runtime?.id??'Orbit CLI',
      declared,package:pathToPackage};
    memo.set(path,origin);
    return origin;
  };
  return {commit,at:git(root,'show','-s','--format=%cI',commit),input,revisions,read,version,refs,checks,routes};
}

export function graphDocument({stage,recorded,source,key,authorize}){
  check(['dev','homolog','prod'].includes(stage)&&Number.isFinite(Date.parse(recorded))&&pin(key)&&
    authorize('read',stage)===true,'atlas-forbidden');
  const nodes=new Map(),edges=new Map(),views=new Map();
  const add=(id,label,kind,parent,props={})=>{
    check(typeof id==='string'&&/^[a-z0-9_.-]{1,124}$/.test(id)&&!nodes.has(id)&&
      typeof label==='string'&&label.length>0&&label.length<=256,'invalid-atlas-node');
    const node={id,label,kind,parent,children:[],description:label,responsibility:label,inputs:[],outputs:[],
      capabilities:[],customers:[],project:'platform',repository:null,layer:'planejado',runtime:'desconhecido',
      evidence:[],expected:absent(),observed:absent(),installed:absent(),...props};
    nodes.set(id,node);
    return node;
  };
  function connect(from,to,kind,ref,count=null){
    check(Object.hasOwn(flowTypes,kind)&&typeof ref==='string'&&ref.length>0&&
      (count===null||Number.isSafeInteger(count)&&count>=0),'invalid-edge-kind');
    const id=from+'>'+to+'#'+kind,prior=edges.get(id);
    if(prior){prior.sources=unique([...prior.sources,ref]);return;}
    edges.set(id,{id,from,to,kind,sources:[ref],count});
  }
  const group=(id,title,paths)=>{
    check(!views.has(id)&&Array.isArray(paths)&&paths.every(path=>path.length>0),'invalid-view');
    views.set(id,{id,title,paths:structuredClone(paths)});
  };
  const root=add('ecosystem','Ecossistema Orbita','ecosystem',null,{layer:'não aplicável'});
  const branch=add('stage-'+stage,stage.toUpperCase(),'environment',root.id,{layer:'não aplicável'});
  function finish(){
    for(const node of nodes.values()){
      const visited=new Set([node.id]);
      for(let parent=node.parent;parent;parent=nodes.get(parent).parent){
        check(nodes.has(parent)&&!visited.has(parent),'invalid-hierarchy');
        visited.add(parent);
      }
      if(node.parent)nodes.get(node.parent).children.push(node.id);
    }
    for(const edge of edges.values()){
      check(nodes.has(edge.from)&&nodes.has(edge.to),'unresolved-relation');
      if(edge.kind==='requires')nodes.get(edge.to).customers.push(edge.from);
    }
    for(const {paths} of views.values())for(const path of paths)for(const id of path)check(nodes.has(id),'invalid-atlas-view');
    const records=Array.from(nodes.values(),row=>{
      row.children=unique(row.children);
      row.customers=unique(row.customers);
      row.projects=unique([row.project,...(row.targets??[])]);
      const installed=row.installed.commit,expected=row.expected.commit,observed=row.observed.commit;
      row.divergence=expected&&observed&&expected!==observed||installed&&observed&&installed!==observed?'divergente':
        installed&&expected?(installed===expected?'alinhado':'divergente'):'indeterminado';
      return {...row,signature:digest(row)};
    });
    const projection={schema:'orbit-project-atlas/1',key,stage,recorded,source,nodes:records,
      edges:[...edges.values()],views:[...views.values()]};
    return {...projection,id:digest(projection)};
  }
  return {add,connect,group,finish,nodes,edges,views,branch};
}
const meanings={...glossary,CLI:'Interface de linha de comando',CLI_DEV:'Interface de linha de comando DEV',
  MR:'Model Router',TBM:'Token Budget Manager',CP:'Context Compactor',CB:'Codex Bridge',MCP:'Protocolo de contexto de modelos'};

export function fromCheckout(revision,graph,targets){
  const {input,version,checks}=revision;
  const {nodes,add,connect,group,branch}=graph;
  function code(id,source,contracts,tests,notes=[]){
    const item=version(source);
    const files=unique([source,...contracts].filter(sourcePath));
    const refs=files.map(location=>({path:location,object:revision.revisions.get(location)?.object??null,
      commit:revision.revisions.get(location)?.commit??null}));
    const known=refs.filter(row=>row.object);
    let proof=null;
    for(const [goal,receipt] of checks)if(receipt.inputs?.[source]&&item?.kind==='blob'&&
      receipt.inputs[source]===hash(revision.read(source)))proof={id:goal,hash:receipt.proof,tests:receipt.total,path:receipt.path};
    const documents=unique([...tests,...notes].filter(path=>sourcePath(path)&&revision.revisions.has(path)));
    return {origin:item,paths:refs,contract:digest(refs.map(({path,object})=>({path,object}))),proof,
      project:item?.project??'platform',repository:item?.repo??null,
      expected:{...absent(),version:item?.declared??null},
      observed:{...absent(),commit:item?.revision??null,version:item?.declared??null},
      installed:absent(),evidence:[...known.map(file=>file.path),...documents],updated:item?.updated??null};
  }
  for(const row of input.nodes){
    const owner=row.ownership;
    const evidence=code(row.id,row.evidence,row.contracts,row.validationEvidence,row.history.map(entry=>entry.reference));
    const label=row.label,acronym=row.acronym??null;
    const fullName=meanings[acronym]??(row.id==='graph'?'Recuperação aumentada por geração usando grafo':
      row.id==='hybrid'?'Recuperação aumentada por geração híbrida':label);
    add(row.id,label,row.parent?'component':'module',row.parent??branch.id,{...evidence,
      acronym,fullName,responsibility:row.responsibility,description:row.responsibility,
      inputs:[row.interface.input],outputs:[row.interface.output],capabilities:[row.responsibility],targets:owner.projectedTo??[],
      owner:owner.module,declared:row.status,layer:status[row.status]??'desconhecido',
      telemetry:{mode:row.instrumentation?.mode??'unknown',channels:row.instrumentation?.components??[]},
      historical:{source:row.codeDependencyEvidence?.sourceFingerprint??null,at:row.codeDependencyEvidence?.capturedAt??null},
      rules:row.fundamentalRules});
  }
  for(const row of input.relations)connect(row.from,row.to,'flow',row.id);
  for(const item of input.nodes){
    for(const name of item.dependencies)if(nodes.has(name)&&name!==item.id)connect(item.id,name,'requires','contrato declarado');
    for(const observed of item.codeDependencyEvidence?.componentDependencies??[]){
      if(observed.componentIds.length!==1)continue;
      const dependency=observed.componentIds[0];
      if(dependency!==item.id&&nodes.has(dependency))connect(item.id,dependency,'requires',observed.kind,observed.count);
    }
    for(const source of item.contracts){
      const ref=revision.revisions.get(source);
      const key='io-'+digest([item.id,source]).slice(0,28);
      if(nodes.has(key))continue;
      add(key,source.split('/').at(-1),'contract',item.id,{...code(key,source,[],[],[]),
        description:'Interface declarada por '+item.label,project:nodes.get(item.id).project,
        layer:ref?'implementado':'planejado',inputs:[item.interface.input],outputs:[item.interface.output]});
      connect(item.id,key,'contract',source);
    }
  }
  for(const view of input.views)group(view.id,view.title,view.paths);
  for(const [id,name,parent,path,goal] of table){
    const receipt=checks.get(goal);
    const extra=code(id,path,[],receipt?[receipt.path]:[]);
    add(id,name,'component',parent,{...extra,project:'workspace',owner:'Orbit DEV',
      layer:extra.proof?'validado':extra.origin?'implementado':'planejado',
      responsibility:'Implementação incremental da etapa '+goal,description:'Contrato '+goal+' · '+name,
      inputs:['Vínculos de escopo, versões e permissões'],outputs:['Projeção versionada e evidências']});
    if(extra.proof){
      const idProof='check-'+id;
      add(idProof,extra.proof.id+' · '+extra.proof.tests+' testes no ensaio','evidence',id,{project:'workspace',
        layer:'validado',contract:extra.proof.hash,evidence:[extra.proof.path],reference:extra.proof.hash});
      connect(id,idProof,'proof',extra.proof.path);
    }
  }
  for(const target of targets.filter(item=>item.stage===branch.label.toLowerCase())){
    const id='deployment-'+target.component;
    const eligible=nodes.has(target.component)?target.component:null;
    const env=add(id,target.component+' · '+target.branch,'delivery',branch.id,{
      project:target.component,repository:target.repository,layer:'planejado',branch:target.branch,
      description:'Destino da topologia · '+target.policy,responsibility:'Exibir o destino aprovado e sua referência',
      expected:{...absent(),commit:target.desired??null,baseline:target.baseline??null,tag:target.tag??null,version:target.version??null},
      installed:absent(),runtime:target.kind==='validation'?'não aplicável':'desconhecido',
      evidence:['tools/orbit/topology.mjs'],deploymentScope:target.id});
    if(eligible)connect(eligible,env.id,'deploy','tools/orbit/topology.mjs');
  }
  for(const [from,to,kind,ref] of [
    ['workspace_cards','journey','data','G24'],['journey','feature_approval','contract','G24'],
    ['journey','catalog_dev','calls','resolveScope'],['catalog_dev','arp','calls','resolveExecutionAgent'],
    ['journey','evr','data','checkpoint'],['journey','candidate','release','G25'],
    ['candidate','global_gate','authority','G12'],['global_gate','validation','requires','Forge e Core'],
    ['oke','reconciliation','knowledge','KR'],['oam','atlas','data','observações autorizadas'],
    ['atlas','architecture','requires','Goal 001']
  ])connect(from,to,kind,ref);
  group('trace','Jornada e versões',[['workspace_cards','journey','candidate','global_gate','validation'],
    ['journey','catalog_dev','arp'],['journey','evr'],['oke','reconciliation'],['oam','atlas']]);
  group('environments_atlas','Ambientes e destinos',[...nodes.values()].filter(row=>row.kind==='delivery').map(item=>[item.id]));
}

export function currentSource(ref='HEAD'){
  check(ref==='HEAD'||ref==='HEAD^'||oid(ref),'immutable-git-reference-required');
  const commit=git(root,'rev-parse','--verify',ref+'^{commit}');
  return indexAt(commit);
}
export const plannedTargets=()=>topology().targets.map(({component,repository,stage,branch,baseline,version,tag,policy,kind,id,desired})=>
  ({id,component,repository,stage,branch,desired:desired??null,baseline:baseline??null,version:version??null,tag:tag??null,policy,kind}));
export function checkoutAtlas({revision,stage,targets,key,authorize,recorded=revision.at,decorate}){
  const graph=graphDocument({stage,recorded,source:{commit:revision.commit,registered:revision.input.schema,labels:revision.refs,
    origin:'git',baseline:revision.revisions.get(packagePath).object},key,authorize});
  fromCheckout(revision,graph,targets);
  if(decorate)decorate(graph);
  return graph.finish();
}

const dimensions={dev:'DEV',homolog:'Homologação',prod:'Produção'};
const maxAge=60000;
function safeValue(value){
  return typeof value==='string'&&/^[a-z0-9][a-z0-9._/-]{0,127}$/i.test(value)&&!value.includes('..')?value:null;
}
// This port is supplied by a trusted host with a target-specific, authorized
// receipt. A topology plan or a candidate is never evidence of an active release.
export async function projectRuntime(graph,{stage,telemetry,verify,now=Date.now()}){
  check(graph.branch.label===stage.toUpperCase()&&Array.isArray(telemetry)&&telemetry.length<=128,'invalid-runtime-contract');
  const {nodes,connect}=graph;
  const seen=new Set();
  for(const event of telemetry){
    if(event.stage!==stage)continue;
    const row=nodes.get(event.node);
    const time=Date.parse(event.observedAt);
    check(typeof event.observedAt==='string'&&Number.isSafeInteger(time)&&
      new Date(time).toISOString()===event.observedAt,'invalid-observation-date');
    check(row&&row.kind==='delivery'&&event.target===row.deploymentScope&&event.repository===row.repository&&
      !seen.has(event.target)&&Number.isSafeInteger(time)&&time<=now&&pin(event.proof)&&
      await verify(structuredClone(event))===true,'invalid-binding');
    seen.add(event.target);
    const allowed=new Set(['operational','degraded','unavailable','stopped','unmonitored','unknown']);
    check(allowed.has(event.status)&&(!event.source||oid(event.source))&&
      (event.calls==null||Number.isSafeInteger(event.calls)&&event.calls>=0),'invalid-runtime-observation');
    const fresh=now-time<=maxAge;
    const states={operational:'operacional',degraded:'degradado',unavailable:'indisponível',
      stopped:'não iniciado',unmonitored:'não instrumentado',unknown:'desconhecido'};
    row.runtime=fresh?states[event.status]:'desconhecido';
    row.updated=event.observedAt;
    row.monitor={source:'OAM',proof:event.proof,observedAt:event.observedAt,fresh,calls:event.calls??null,
      billing:event.usageType==='measured'?'medido':event.usageType==='estimated'?'estimado':'desconhecido'};
    row.observed={...absent(),commit:fresh?event.source??null:null};
    if(event.release){
      const installed=event.release;
      check(oid(installed.commit)&&pin(installed.manifest)&&safeValue(installed.tag)&&safeValue(installed.version)&&
        installed.target===row.deploymentScope&&installed.stage===stage&&installed.active===true,'invalid-deployment');
      if(fresh)row.installed={...absent(),commit:installed.commit,version:installed.version,
        release:installed.manifest,tag:installed.tag};
      row.lastReceipt=installed.manifest;
    }
    const proof='observed-'+row.id;
    graph.add(proof,'Leitura de '+row.label,'evidence',row.id,{layer:'validado',project:row.project,
      updated:event.observedAt,description:'Observação autorizada · '+dimensions[stage],reference:event.proof});
    connect(row.id,proof,'proof','OAM');
  }
}
function candidateProof(lab,record,component){
  const repo=record.repo(component.repository);
  const root=record.work(component.repository);
  const actual=git(root,'rev-parse','HEAD');
  check(actual===component.commit&&oid(actual)&&git(root,'rev-parse','HEAD^{tree}')===component.tree&&
    git(repo.path,'rev-parse','refs/tags/'+lab.tag+'^{commit}')===actual&&
    git(repo.path,'tag','-l',lab.tag,'--format=%(contents)').endsWith('Feature-Manifest: '+lab.candidate),'atlas-git-drift');
  const output=git(root,'diff','--raw','--no-abbrev','--no-renames',component.base,component.commit);
  return output.split('\n').map(line=>{
    const [meta,name]=line.split('\t');
    const [,,from,to,op]=meta.split(' ');
    const path='lab/'+repo.id+'/'+name;
    check(name&&sourcePath(path)&&oid(from)&&oid(to)&&['A','D','M','T'].includes(op),'invalid-feature-scope');
    return {path,from,to,op};
  });
}
const handles=value=>String(value).slice(0,8);

// Authenticated G24 history, checkpoint and G25 composition. The visible
// version is specific to its worktree. The monorepo hash is never a substitute.
export async function journeyEvidence(lab,host,allow){
  const {service,selection,scope}=lab;
  check(allow('journey',scope)===true,'atlas-forbidden');
  const current=await service.preview(selection);
  check(current.goal&&current.stable&&current.order.every(id=>allow('card',id)===true),'atlas-forbidden');
  const {manifest,receipts}=await service.history({feature:selection.feature,version:current.version});
  const latest=receipts.at(-1);
  check(current.expected===latest.hash&&manifest.goal===current.goal&&manifest.scope.environment==='dev'&&digest(current.runs)===digest(latest.body.runs),'changed-atlas-scope');
  const rows=[];
  for(const id of manifest.order){
    const source=manifest.pins.find(row=>row.id===id);
    const run=current.runs[id];
    const events=receipts.filter(row=>row.body.card===id&&row.body.runs[id].executionId);
    const card={id,revision:source.revision,hash:source.hash,criteria:source.criteria.map(rule=>rule.key),
      files:source.paths.filter(sourcePath),events:events.map(item=>({sequence:item.seq,kind:item.op,
        at:item.at,hash:item.hash,state:item.body.runs[id].state,revision:item.body.runs[id].revision})),run:null};
    if(run?.state==='verified'&&allow('execution',id)===true){
      const checkpoint=await lab.runner.read(run.executionId);
      check(await lab.host.verify({kind:'reuse',value:run})&&digest(checkpoint)===run.esv,'unverified-execution');
      card.run={id:run.executionId,revision:run.revision,manifest:run.manifest,contract:run.contract,
        commit:checkpoint.candidate.code,attempt:run.attempt,gate:run.gate,artifact:run.candidate,
        evr:run.evr,esv:run.esv,receipt:run.agentReceipt,proofs:run.proofs.map(row=>({
          evidence:row.evidence,criterion:row.criterion,kind:row.kind})),at:events.at(-1)?.at??null};
    }
    rows.push(card);
  }
  const status=await host.release.status();
  let candidate=null;
  if(status.candidate&&allow('candidate',status.candidate)===true){
    const file=join(host.home,current.goal,status.candidate+'.json');
    const signed=JSON.parse((await import('node:fs')).readFileSync(file,'utf8'));
    check(verifyVersionManifest(signed)&&signed.manifestSha256===status.candidate&&
      signed.payload.objective.goal===current.goal&&signed.payload.objective.version===current.version&&signed.payload.featureReceipt===latest.hash&&
      signed.payload.components.length===signed.payload.reconciliation.body.payload.matrix.length&&
      signed.payload.published!==true&&status.published===false,'atlas-candidate-mismatch');
    const payload=signed.payload;
    check(rows.every(row=>row.run)&&status.published===false&&signed.payload.stage==='dev'&&
      signed.payload.operation==='candidate-only'&&signed.payload.context&&signed.payload.runs.length===rows.length,
      'incomplete-release-access');
    const versions=payload.changes.map(item=>{
      const repo=host.repo(item.repository);
      const deltas=candidateProof(status,host,item);
      const tag=git(repo.path,'tag','-l',status.tag,'--format=%(contents)');
      const covered=payload.runs.filter(run=>rows.some(row=>row.id===run.card&&row.run?.id===run.execution&&row.run?.evr===run.evr));
      check(covered.length===rows.length&&digest(covered)===digest(payload.runs)&&
        git(repo.path,'rev-parse','--verify',item.base+'^{commit}')===item.base,'partial-candidate-read');
      return {repository:item.repository,base:item.base,commit:item.commit,artifact:item.artifact,deltas,tagHash:hash(tag)};
    });
    candidate={id:status.candidate,branch:status.branch,tag:status.tag,baseline:status.baseline,
      version:payload.version,components:versions,reuse:payload.components.filter(row=>!versions.some(change=>change.repository===row.id))
        .map(row=>({repository:row.id,commit:row.release.commit,version:row.version})),
      gate:payload.reconciliation.body.payload.gate,matrix:payload.reconciliation.body.payload.matrixHash,
      promotion:status.promotion,at:new Date(latest.at).toISOString(),published:false};
  }
  const next=await service.preview(selection);
  check(current.expected===next.expected&&current.summary===next.summary&&next.stable&&allow('journey',scope)===true,
    'changed-journey-scope');
  const crew=manifest.governance;
  return {scopeProof:digest(scope),goal:current.goal,version:current.version,order:manifest.order,links:manifest.links,
    primary:manifest.primary,feature:manifest.feature,receipt:latest.hash,at:latest.at,policy:crew.policy,context:digest(manifest),
    principal:{agent:crew.agent,definition:crew.definition,reviewers:crew.collaborators},
    project:scope.projectId,rows,candidate,status:current.status};
}
export function applyJourney(graph,value){
  const {add,connect,group}=graph;
  if(!value)return;
  check(graph.branch.label==='DEV','wrong-atlas-stage');
  const id='goal-'+value.goal;
  const shared={project:'workspace',repository:'dev-journey',lab:true,updated:new Date(value.at).toISOString()};
  add(id,'Goal '+value.feature+' · v'+value.version,'feature','journey',{...shared,
    layer:value.status==='verified'?'validado':'parcial',contract:value.context,reference:value.receipt,
    description:'Goal de ensaio · '+value.goal,inputs:['Cards aprovados no mesmo quadro'],outputs:['Recibos, composição e revisões'],
    cards:value.order,principal:value.primary,release:value.candidate?.id??null});
  connect('journey',id,'tracks','G24');
  const cards=new Map();
  for(const [index,card] of value.rows.entries()){
    const key='card-'+card.id;
    const name='Card '+(index+1)+' · '+handles(card.id);
    add(key,name,'card',id,{...shared,layer:card.run?'validado':'parcial',contract:card.hash,
      reference:card.hash,revision:card.revision,card:card.id,principal:card.id===value.primary,
      changes:card.events,files:card.files,inputs:['Revisão '+card.revision],outputs:card.criteria});
    cards.set(card.id,key);
    connect(id,key,'tracks','Card · versão capturada');
    if(card.run){
      const run=card.run;
      const attempt='execution-'+run.id;
      add(attempt,'Execução '+handles(run.id),'execution',key,{...shared,layer:'validado',
        observed:{...absent(),commit:run.commit},reference:run.evr,contract:run.contract,
        description:'Tentativa '+run.attempt+' · laboratório DEV',run:run.id,updated:new Date(run.at).toISOString(),
        agent:value.principal.agent,policy:value.policy,inputs:[run.manifest],outputs:[run.evr],proofs:run.proofs});
      connect(key,attempt,'calls','execution-checkpoint');
      connect(attempt,'evr','data','cards-json');
      connect(attempt,'catalog_dev','authority','definição e política');
      const proof='proof-'+run.id;
      add(proof,'EVR · '+handles(run.evr),'evidence',attempt,{...shared,layer:'validado',reference:run.evr,
        contract:run.esv,inputs:['Critérios por origem'],outputs:[run.gate],description:'Execution Verification Record · '+run.proofs.length+' provas locais'});
      connect(attempt,proof,'proof',run.evr);
    }
  }
  for(const row of value.links)if(cards.has(row.cardId)&&cards.has(row.dependsOnCardId)){
    connect(cards.get(row.cardId),cards.get(row.dependsOnCardId),'requires',row.kind);
  }
  const paths=value.order.map(key=>{
    const card=cards.get(key);
    const run=value.rows.find(row=>row.id===key).run;
    return run?[id,card,'execution-'+run.id,'proof-'+run.id]:[id,card];
  });
  if(value.candidate){
    const entry=value.candidate;
    const branch='branch-'+value.goal,release='release-'+value.goal;
    add(branch,'Branch de desenvolvimento','branch',id,{...shared,branch:entry.branch,reference:value.context,
      layer:'implementado',description:'Uma identidade em '+entry.components.length+' repositórios'});
    add(release,'Candidata DEV','candidate',branch,{...shared,layer:'validado',branch:entry.branch,reference:entry.id,
      observed:{...absent(),tag:entry.tag,version:entry.version,release:entry.id,baseline:entry.baseline},
      description:'Promoção '+(entry.promotion==='simulated'?'simulada em DEV':'aguardando homologação'),
      inputs:value.rows.map(row=>row.run.evr),outputs:[entry.id],published:false});
    connect(id,branch,'tracks','G25');
    connect(branch,release,'release','manifesto local');
    for(const card of value.rows)connect('execution-'+card.run.id,release,'release',card.run.evr);
    for(const item of entry.components){
      const target='part-'+item.repository;
      add(target,item.repository+' · delta rastreado','repository',branch,{...shared,repository:item.repository,layer:'validado',
        branch:entry.branch,files:item.deltas.map(row=>row.path),deltas:item.deltas,reference:item.artifact,
        expected:{...absent(),commit:item.base},observed:{...absent(),commit:item.commit,baseline:item.base,tag:entry.tag,release:entry.id},
        description:'Diferença da branch sobre a referência DEV conciliada'});
      connect(target,release,'release',item.artifact);
      paths.push([id,branch,target,release]);
    }
    for(const ref of entry.reuse){
      const target='part-'+ref.repository;
      add(target,ref.repository+' · versão reutilizada','repository',branch,{...shared,repository:ref.repository,
        layer:'implementado',observed:{...absent(),commit:ref.commit,version:ref.version},description:'Componente sem alteração de código'});
      connect(target,release,'release',entry.id);
      paths.push([target,release]);
    }
    const proof='matrix-'+value.goal;
    add(proof,'Validação da composição','evidence',release,{...shared,acronym:'GRG',fullName:'Global Reconciliation Gate',
      layer:'validado',reference:entry.matrix,contract:entry.gate,
      description:'Gates de integração e controle DEV · aprovação local de composição'});
    connect(release,proof,'proof','G25');
    connect(proof,'global_gate','authority','GRG');
    paths.push([id,branch,release,proof,'global_gate']);
  }
  group('journey_dev','Cards e entrega DEV',paths);
}
