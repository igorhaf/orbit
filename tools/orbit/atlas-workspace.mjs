import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {digest} from './ucs-contract.mjs';
import {featurePreview,featurePath} from './feature-workspace.mjs';
import {releaseLaboratory} from './feature-release-laboratory.mjs';
import {currentSource,plannedTargets,journeyEvidence,flowTypes} from './project-atlas.mjs';
import {atlasReader,drilldown} from './atlas-evidence.mjs';

const libraries=createRequire(new URL('../../forge/app/package.json',import.meta.url))('tsx/cjs/api');
const {architectureGraph}=libraries.require(fileURLToPath(new URL(
  '../../workspace/app/apps/web/plugins/environment-management/architecture-graph.ts',import.meta.url)),import.meta.url);
export const atlasPath='/workspace/arquitetura/atlas';
const stages={dev:'DEV',homolog:'HOMOLOG',prod:'PROD'};
const escape=value=>String(value).replace(/[&<>"']/g,ch=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[ch]);
const short=value=>value?.slice(0,10);
const labels=values=>[...new Set(values.filter(Boolean))].sort();
const field=(name,value)=>'<input type="hidden" name="'+name+'" value="'+escape(value)+'">';
const select=(label,name,value,options,empty='Todos')=>{
  const option=(id,title)=>'<option value="'+escape(id)+'"'+(id===value?' selected':'')+'>'+escape(title)+'</option>';
  return '<label>'+label+'<select name="'+name+'">'+(empty?option('',empty):'')+
    options.map(row=>Array.isArray(row)?option(...row):option(row,row)).join('')+'</select></label>';
};
const command=(name,value,label)=>'<button name="'+name+'" value="'+escape(value)+'">'+escape(label)+'</button>';
const version=row=>[row.version,row.commit,row.tag,row.release,row.baseline].filter(Boolean).join(' · ')||'desconhecida';
const pair=(label,value)=>'<dt>'+label+'</dt><dd>'+escape(value||'desconhecido')+'</dd>';
const list=values=>values?.join(' · ');
const pageSize=10;

export function diagram(paths,index,edges,zoom){
  if(!paths.length)return '';
  const layout=architectureGraph(paths);
  const lines=layout.edges.map(line=>{
    const kind=edges.get(line.id)??'flow';
    return '<line x1="'+line.x1+'" y1="'+line.y1+'" x2="'+line.x2+'" y2="'+line.y2+
      '" stroke="#386769" stroke-width="2" marker-end="url(#arrow)"><title>'+escape(flowTypes[kind])+'</title></line>';
  }).join('');
  const boxes=layout.nodes.map(({id,x,y})=>{
    const node=index.get(id);
    const detail=node.observed.tag||short(node.observed.commit)||node.observed.version||'versão desconhecida';
    return '<foreignObject x="'+x+'" y="'+y+'" width="176" height="100"><button xmlns="http://www.w3.org/1999/xhtml" '+
      'class="box" name="open" value="'+escape(id)+'" title="'+escape(node.fullName??node.label)+'">'+
      '<strong>'+escape(node.label)+'</strong><small>'+escape(detail)+'</small>'+escape(node.runtime)+'</button></foreignObject>';
  }).join('');
  return '<div class="pan" tabindex="0"><svg role="group" aria-label="Dependências direcionadas" width="'+
    Math.ceil(layout.width*zoom/100)+'" height="'+Math.ceil(layout.height*zoom/100)+'" viewBox="0 0 '+layout.width+' '+layout.height+
    '"><defs><marker id="arrow" orient="auto" refX="8" refY="4" markerWidth="9" markerHeight="8"><path d="M0 0L8 4L0 8Z" fill="#386769"/></marker></defs>'+
    lines+boxes+'</svg></div>';
}

function details(node){
  const facts=[
    ['Identificador',node.id],['Responsável',node.owner??node.responsibility],['Projeto',list(node.projects)],
    ['Repositório',node.repository],['Entradas',list(node.inputs)],['Saídas',list(node.outputs)],
    ['Capacidades',list(node.capabilities)],['Consumidores',list(node.customers)],['Branch',node.branch],
    ['Versão desejada',version(node.expected)],['Versão observada',version(node.observed)],
    ['Versão implantada',version(node.installed)],['Última atualização',node.updated],
    ['Contrato',node.contract],['Referência',node.reference],['Origem',node.origin?.path],
    ['Arquivos',list(node.files)],['Card',node.card],['Execução',node.run]
  ];
  return '<dl>'+facts.filter(([,value])=>value).map(row=>pair(...row)).join('')+'</dl>'+
    ['changes','fitness','observation','monitor','rules','telemetry','proofs','deltas'].filter(name=>node[name]).map(name=>
      '<details><summary>'+({deltas:'Arquivos e diferenças',changes:'Histórico do Card',fitness:'Validação',monitor:'Observação',rules:'Regras',
        observation:'Medições DEV',telemetry:'Instrumentação',proofs:'Evidências'})[name]+'</summary><pre>'+
        escape(JSON.stringify(node[name],null,2))+'</pre></details>').join('');
}

export const styles=`
*{box-sizing:border-box}body{margin:auto;max-width:1180px;padding:clamp(12px,3vw,38px);background:#f3f6fa;color:#19354b;font:15px/1.45 system-ui;overflow-wrap:anywhere}
header,nav,.row{display:flex;align-items:center;flex-wrap:wrap;gap:8px}header{justify-content:space-between}
h1,h2,h3{line-height:1.16;margin:.6em 0}a,small,dt{color:#286466}button,select,input{font:inherit;max-width:100%;border:1px solid #afc6c9;border-radius:7px;padding:7px;background:white;color:#183c52}
button{cursor:pointer}button:hover,button:focus-visible{background:#dbf2e8}.primary{background:#155b51;color:white}.primary:hover,.primary:focus-visible{background:#11463e}
section,article{background:white;border:1px solid #dbe3eb;border-radius:12px;padding:16px;margin:14px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,193px),1fr));gap:10px}
label,small,strong,select,input{display:block}label{min-width:0;font-size:13px}select,input{width:100%;font-size:15px}
dl{display:grid;grid-template-columns:minmax(80px,23%) 1fr;gap:6px}dd{margin:0;min-width:0}
.pan{overflow:auto;max-height:510px}.box{width:174px;height:98px;text-align:left;overflow:hidden;font-size:12px}.box strong{max-height:38px;overflow:hidden}
.cards button{text-align:left;border-left:4px solid #398079}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}summary{cursor:pointer;padding:6px}
code{font-size:13px}.muted{color:#466578}details{margin:.5em 0}
`;
const page=body=>'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>Atlas do projeto · Orbita</title><style>'+styles+'</style><header><a href="'+featurePath+
  '">← Quadro de jornadas</a><span>Workspace · Laboratório DEV</span></header><main><h1>Atlas do projeto</h1>'+body+'</main></html>';

const filterNames=['search','area','project','repository','state','runtime','branch','commit','release','relation'];
const optionValues=(rows,field)=>labels(rows.map(row=>row[field]));
const tab=(title,content)=>'<section><h2>'+escape(title)+'</h2>'+content+'</section>';
function controls(view,ledger,filters,against){
  const rows=view.nodes;
  const options=ledger.map(({id,stage,recorded,source})=>[id,stages[stage]+' · '+recorded+' · '+short(source.commit)+' · '+source.mode]);
  const versions=rows.flatMap(row=>[row.expected,row.observed,row.installed]);
  return '<div class="grid">'+select('Ambiente e data','snapshot',view.id,options,null)+
    select('Comparar com','against',against,options,'Sem comparação')+
    '<label>Pesquisar<input name="search" maxlength="160" value="'+escape(filters.search)+'"></label>'+
    select('Mapa','area',filters.area,view.views.map(row=>[row.id,row.title]),'Hierarquia')+
    select('Projeto ou produto','project',filters.project,labels(rows.flatMap(row=>row.projects)))+
    select('Repositório','repository',filters.repository,optionValues(rows,'repository'))+
    select('Arquitetura','state',filters.state,optionValues(rows,'layer'))+
    select('Operação','runtime',filters.runtime,optionValues(rows,'runtime'))+
    select('Branch','branch',filters.branch,optionValues(rows,'branch'))+
    select('Commit do componente','commit',filters.commit,optionValues(versions,'commit'))+
    select('Tag ou release','release',filters.release,labels(versions.flatMap(row=>[row.tag,row.release])))+
    select('Relação','relation',filters.relation,Object.entries(flowTypes))+
    '</div><p class="row"><button class="primary" name="apply">Aplicar</button><button name="clear">Limpar filtros</button></p>';
}
function comparison(reader,against,view,focus,offset){
  const delta=reader.compare(against,view.id);
  const left=reader.get(against);
  const old=new Map(left.nodes.map(row=>[row.id,row]));
  const current=new Map(view.nodes.map(row=>[row.id,row]));
  const open=id=>command(current.has(id)?'open':'old',id,(current.get(id)??old.get(id)).label);
  const change=delta.nodes.find(item=>item.id===focus);
  const section=change?'<h3>Alterações no elemento</h3>'+
    ['observed','contract','revision','files','changes','installed','runtime'].map(name=>{
      const a=old.get(focus)?.[name],b=current.get(focus)?.[name];
      if(JSON.stringify(a)===JSON.stringify(b))return '';
      return '<pre>'+escape(name+'\n− '+JSON.stringify(a??null)+'\n+ '+JSON.stringify(b??null))+'</pre>';
    }).join('')+change.paths.map(path=>'<p>'+escape(path.path)+'<br><code>'+escape(path.from??'∅')+' → '+escape(path.to??'∅')+
      '</code></p>').join('')+change.cards.map(id=>open('card-'+id)).join(''):'';
  const items=delta.nodes.map(row=>[row.id,row.reasons.join(' · ')]);
  const edges=delta.edges.map(row=>[row.from,row.op+' · '+flowTypes[row.kind],row.to]);
  const all=[...items,...edges];
  return tab('Comparação histórica',escape(stages[left.stage]+' · '+short(left.source.commit)+' → '+
    stages[view.stage]+' · '+short(view.source.commit))+'<p>'+delta.nodes.length+' nós e '+delta.edges.length+' relações com diferenças</p>'+
    section+all.slice(offset,offset+pageSize).map(([id,why,end])=>'<p>'+open(id)+' '+escape(why)+(end?' → '+open(end):'')+'</p>').join('')+
    pagination('diff',offset,all.length)+'<small>Referência '+delta.proof+'</small>');
}
function pagination(name,offset,total){
  if(total<=pageSize)return '';
  return '<nav>'+(offset>0?command(name,offset-pageSize,'Anterior'):'')+
    (offset+1)+'–'+Math.min(offset+pageSize,total)+' de '+total+
    (offset+pageSize<total?command(name,offset+pageSize,'Próxima'):'')+'</nav>';
}
export function atlasPanel(reader,initial,observe=null){
  const render=async({form,token})=>{
    const val=name=>form.getAll(name).at(-1)??'';
    const number=name=>Math.max(0,Math.min(50000,parseInt(val(name),10)||0));
    const changed=val('snapshot')!==val('last');
    const revert=form.has('old');
    const view=reader.get((revert?val('against'):val('snapshot'))||initial);
    const against=revert?val('snapshot'):val('against');
    const focus=val('open')||val('old')||(!changed&&val('selected'))||'ecosystem';
    const readings=observe?.(view);
    const index=new Map(view.nodes.map(row=>[row.id,readings?.has(row.id)?{...row,...readings.get(row.id)}:row]));
    const open=id=>command('open',id,index.get(id).label);
    const reset=form.has('clear')||changed||revert||form.has('open');
    const filters=Object.fromEntries(filterNames.map(name=>[name,reset?'':val(name)]));
    const zoom=Math.max(60,Math.min(number('zoom')||100,180));
    const offset=reset||form.has('apply')?0:number('offset');
    const folded=new Set(reset?[]:val('folded').split(',').filter(Boolean));
    if(form.has('toggle'))folded.has(focus)?folded.delete(focus):folded.add(focus);
    const {node,path,direct,hits,paths,edges}=drilldown(view,focus,{...filters,folded:[...folded]});
    const controlsRow=controls(view,reader.ledger(),filters,against);
    const compact=folded.has(focus);
    const previous=command('zoom',zoom-20,'−')+' '+zoom+'% '+command('zoom',zoom+20,'+');
    const directed=new Map(view.edges.map(row=>[row.from+'>'+row.to,row.kind]));
    const routes=compact?[]:filters.relation||!paths.length?edges.map(edge=>[edge.from,edge.to]):paths;
    const map=diagram(routes.slice(offset,offset+pageSize),index,directed,zoom);
    const children=direct.map(row=>open(row.id)).join('');
    const links=(compact?[]:edges).map(edge=>'<p>'+open(edge.from)+' → '+escape(flowTypes[edge.kind])+' → '+open(edge.to)+
      '<small>'+escape(list(edge.sources))+'</small></p>').join('');
    const keys=labels(edges.map(row=>flowTypes[row.kind]));
    const detail=form.has('detail')?await reader.read({snapshot:view.id,kind:'evidence',id:focus}):null;
    const detailPanel=detail?'<article><h3>Fontes e histórico</h3><pre>'+escape(JSON.stringify(detail,null,2))+'</pre></article>':'';
    const cards=hits.slice(offset,offset+pageSize).map(row=>'<button name="open" value="'+escape(row.id)+'">'+
      '<strong title="'+escape(row.fullName??row.label)+'">'+escape(row.label)+'</strong><small>'+
      escape([row.acronym,row.observed.tag,short(row.observed.commit)||row.observed.version||'versão desconhecida'].filter(Boolean).join(' · '))+
      '</small>'+escape(row.layer+' · '+row.runtime)+'</button>').join('');
    const marker=field('token',token)+field('last',view.id)+field('selected',node.id)+field('folded',[...folded].join(','));
    const full=field('zoom',zoom)+field('offset',offset)+field('diff',number('diff'));
    return page('<form method="post" action="'+atlasPath+'">'+marker+full+tab('Composição',controlsRow+
      '<small>'+escape([stages[view.stage],view.source.mode,view.recorded,view.source.commit,...view.source.labels].join(' · '))+'</small>'+
      '<small>'+escape(view.nodes.length+' elementos · '+view.edges.length+' relações · '+view.views.length+' mapas')+'</small>')+
      '<nav>'+path.map(row=>open(row.id)).join(' / ')+'</nav>'+
      (readings?'<section><a href="/workspace/arquitetura/monitor">Monitor de execuções</a><p>'+
        escape(readings.get(node.id)?.signal??'Sem leitura vinculada a esta versão')+'</p></section>':'')+
      tab(node.label,'<p>'+escape(node.fullName??node.label)+' · '+escape(node.kind)+' · '+escape(node.divergence)+'</p>'+
        '<p>'+escape(node.description)+'</p><p>'+escape(node.layer+' · '+node.runtime)+'</p>'+
        '<div class="row">'+(node.children.length?command('toggle',focus,compact?'Expandir':'Recolher'):'')+
        command('detail',focus,'Abrir evidências')+'</div><p class="row">'+children+'</p>'+detailPanel+details(node))+
      (against?comparison(reader,against,view,focus,form.has('apply')?0:number('diff')):'')+
      tab('Fluxos e dependências','<nav>'+previous+'</nav>'+map+'<p>Origem → destino · '+escape(list(keys)||'sem conexões visíveis')+
        '</p><details><summary>Legenda das relações</summary>'+escape(list(Object.values(flowTypes)))+
        '</details>'+links+pagination('offset',offset,routes.length))+
      tab('Elementos · '+hits.length,'<div class="grid cards">'+cards+'</div>'+pagination('offset',offset,hits.length))+'</form>');
  };
  return {path:atlasPath,render};
}

export async function prepareAtlas(t,lab){
  const host=await releaseLaboratory(t,lab);
  const revision=currentSource();
  const previous=currentSource('HEAD^');
  const planned=plannedTargets();
  const actor='reviewer-dev';
  const scope={project:lab.scope.projectId,board:lab.scope.boardId,acl:digest(lab.scope)};
  // The reviewer owns the isolated lab and has read access to the fixed Git inputs.
  const permitted=view=>view.stage==='dev'||view.nodes.every(node=>!node.lab);
  const reader=atlasReader({scope,actor,targets:planned,verify:()=>false,permitted,
    allow:request=>request.actor===actor&&digest(request.scope)===digest(scope),
    readBinding:({node,view})=>{
      const snapshot=reader.get(view);
      const source=snapshot.source.commit===revision.commit?revision:previous;
      return {commit:source.commit,paths:node.paths??[],files:node.files??[],reference:node.reference,
        history:node.changes,deltas:node.deltas,tests:node.proof,receipts:node.proofs,
        sources:node.evidence.map(path=>({path,object:source.revisions.get(path)?.object??null})),
        links:snapshot.edges.filter(row=>row.from===node.id||row.to===node.id)};
    }});
  const archive=await reader.store({revision:previous,stage:'dev',captured:previous.at});
  const plan=await host.release.prepare();
  const demand=()=>journeyEvidence(lab,host,()=>true);
  const start=await reader.store({stage:'dev',revision,demand:await demand()});
  await host.complete();
  for(const id of plan.targets){
    host.modify(id);
    await host.release.commit(id);
  }
  await host.release.seal();
  const finish=await reader.store({stage:'dev',revision,demand:await demand()});
  const homolog=await reader.store({revision,stage:'homolog'});
  const prod=await reader.store({revision,stage:'prod'});
  return {reader,start,finish,archive,homolog,prod};
}
export async function atlasPreview(){
  return featurePreview({mountAtlas:async(t,lab)=>{
    const data=await prepareAtlas(t,lab);
    return {...atlasPanel(data.reader,data.finish.id),...data};
  }});
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const demo=await atlasPreview();
  console.log('Workspace DEV · '+demo.origin+'/workspace');
  console.log('Código local para esta sessão · '+demo.access);
  process.once('SIGINT',demo.close);
  process.once('SIGTERM',demo.close);
}
