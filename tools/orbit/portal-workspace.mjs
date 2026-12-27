import {execFileSync} from 'node:child_process';
import {digest} from './ucs-contract.mjs';
import {fileURLToPath} from 'node:url';
import {featurePreview,featurePath} from './feature-workspace.mjs';
import {knowledgeLaboratory} from './oke-laboratory.mjs';
import {mountLibrary} from './agent-library-laboratory.mjs';
import {prepareAtlas,atlasPanel,atlasPath,styles} from './atlas-workspace.mjs';
import {knowledgePortal,portalAnnotations} from './knowledge-portal.mjs';
import {check} from './feature-plan.mjs';

export const portalPath='/workspace/conhecimento';
const escape=value=>String(value).replace(/[&<>"']/g,ch=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[ch]);
const unique=rows=>[...new Set(rows.filter(Boolean))].sort();
const button=(name,id,title)=>'<button name="'+name+'" value="'+escape(id)+'">'+escape(title)+'</button>';
const input=(key,value)=>'<input type="hidden" name="'+key+'" value="'+escape(value)+'">';
const filter=(key,label,items,selected,empty='Todos')=>{
  const option=(val,title)=>'<option value="'+escape(val)+'"'+(val===selected?' selected':'')+'>'+escape(title)+'</option>';
  return '<label>'+label+'<select name="'+key+'">'+(empty?option('',empty):'')+items.map(item=>Array.isArray(item)?
    option(...item):option(item,item)).join('')+'</select></label>';
};
const shell=body=>'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
  '<title>Conhecimento · Orbita</title><style>'+styles+`
body{max-width:none}main{display:grid;grid-template-columns:minmax(210px,24%) minmax(0,1fr);gap:24px}
aside{border-right:1px solid #d6e2e7;padding-right:12px}aside button{display:block;width:100%;border:0;text-align:left;background:transparent}
aside [aria-current]{background:#d9ede7;color:#0c4b40;font-weight:600}section{margin-top:0}h1{font-size:30px}
summary{font-weight:560}textarea{width:100%;font:inherit;border:1px solid #a6bdc6;border-radius:8px;padding:10px}
.note,.info{padding:12px;border-left:4px solid #488c7b;background:#e9f4ed;margin:12px 0;white-space:pre-wrap}
.note{border-color:#bb8745;background:#fbf4e6}.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:10px 0}
.pair div{min-width:0}.pair del,.pair ins{display:block;background:#ffeae3;text-decoration:none;padding:9px;white-space:pre-wrap}
.pair ins{background:#def4e6}small{font-size:13px}h3{margin-top:21px}
@media(max-width:740px){main{display:block}aside{border-right:0;max-height:285px;overflow:auto;margin:12px 0}.pair{grid-template-columns:1fr}}
`+'</style><header><nav><a href="'+featurePath+'">Jornadas</a> / <a href="'+atlasPath+'">Atlas do projeto</a></nav>'+
  '<span>Workspace · Ensaio DEV</span></header><h1>Conhecimento do projeto</h1>'+body+'</html>';
const nav=(id,label,selected)=>'<button name="open" value="'+escape(id)+'"'+(id===selected?' aria-current="page"':'')+'>'+escape(label)+'</button>';

function tree(hits,id,offset){
  const groups=new Map();
  for(const row of hits.slice(offset,offset+24)){
    const path=[row.project,row.domain,row.layer];
    let branch=groups;
    for(const name of path){
      if(!branch.has(name))branch.set(name,new Map());
      branch=branch.get(name);
    }
    branch.set(row.id,row.title);
  }
  const render=children=>[...children].map(([name,value])=>typeof value==='string'?nav(name,value,id):
    '<details open><summary>'+escape(name)+'</summary>'+render(value)+'</details>').join('');
  return '<aside aria-label="Documentos"><h2>'+hits.length+' documentos</h2>'+
    '<nav>'+(offset?button('skip',offset-24,'Anteriores'):'')+(offset+24<hits.length?button('skip',offset+24,'Próximos'):'')+
    '</nav>'+render(groups)+'</aside>';
}
function sideBySide(delta){
  const change=delta.comparisons.filter(row=>row.changed).map(row=>'<h3>'+escape(row.title)+'</h3>'+
    '<div class="pair"><div>Antes<del>'+escape(row.before??'ausente')+'</del></div><div>Depois<ins>'+
      escape(row.after??'ausente')+'</ins></div></div>').join('');
  return '<section><h2>Comparação por seção</h2>'+ (change||'<p>Nenhuma seção de texto mudou neste documento.</p>')+
    '<details open><summary>Documentos alterados · '+delta.delta.length+'</summary><div class="row">'+
    delta.delta.map(row=>button(row.after?'open':'reverse',row.id,row.title)).join('')+'</div></details></section>';
}
function details({document:doc,notes,references,source},latest){
  const note=notes.at(-1);
  const meta=[doc.project,doc.domain,doc.layer,doc.status];
  const breadcrumb=meta.map(escape).join(' / ');
  const history=[...notes].reverse().map(row=>'<div class="note"><strong>'+escape(row.author)+' · v'+row.revision+
    ' · '+escape(row.created)+'</strong>'+escape(row.body)+'</div>').join('');
  const headings=doc.sections.map(block=>'<h3>'+escape(block.title)+'</h3><p>'+escape(block.body)+'</p>').join('');
  const provenance=Object.entries(doc.source).filter(([,value])=>value!=null).map(([field,value])=>
    '<dt>'+escape(field)+'</dt><dd>'+escape(typeof value==='object'?JSON.stringify(value):value)+'</dd>').join('');
  const editor=latest?input('base',doc.signature)+input('expected',note?.revision??0)+
    '<label>Nota da equipe<textarea name="body" rows="3" maxlength="1200"></textarea></label>'+
    button('save','note','Salvar anotação'):'<p>Para anotar, selecione a edição atual.</p>';
  return '<article><small>'+breadcrumb+'</small><h2>'+escape(doc.title)+'</h2><nav>'+
    doc.tags.map(value=>button('facet',value,value)).join('')+'</nav><p>'+escape(source.recorded)+' · '+escape(source.stage.toUpperCase())+
    '</p><div class="info">Origem '+escape(doc.source.system)+' · '+escape(doc.signature)+'</div>'+
    (doc.status==='conflitante'?'<p role="alert">A fonte mudou. Confira as anotações e a comparação antes de atualizar.</p>':'')+
    headings+'<h3>Referências e relações</h3><nav>'+references.map(row=>button('open',row.id,row.title)).join('')+
    '</nav><details><summary>Origem e evidências</summary><dl>'+provenance+'</dl></details>'+
    '<details><summary>Ver artefato JSON</summary><pre>'+escape(JSON.stringify({document:doc,source,references},null,2))+'</pre></details>'+
    '<h3>Anotações da equipe</h3>'+history+editor+'<hr><nav>'+button('download','md','Exportar Markdown')+
    button('download','json','Exportar JSON')+'</nav></article>';
}

export function portalPanel(portal,initial){
  async function render({form,token,post}){
    const value=name=>form.get(name)??'';
    for(const name of form.keys())check(form.getAll(name).length===1,'duplicate-field');
    const reverse=form.has('reverse');
    const current=(reverse?value('compare'):value('edition'))||initial;
    const compare=reverse?value('edition'):value('compare');
    const previous=value('selected');
    const selected=value('open')||value('reverse')||previous;
    const editions=portal.history();
    const currentEdition=editions.at(-1).id===current;
    let notice='';
    if(form.has('save')||form.has('download')){
      check(post&&current===value('original')&&previous===selected,'invalid-action');
      if(form.has('download'))return portal.exportPage(current,selected,value('download'));
      try{
        await portal.annotate({version:current,id:selected,expected:Number(value('expected')),base:value('base'),body:value('body')});
        notice='<p role="status">Anotação registrada.</p>';
      }catch(error){
        if(!['stale-annotation','outdated-document','invalid-annotation'].includes(error.message))throw error;
        notice='<p role="alert">Revise a edição e o conteúdo. A anotação anterior foi preservada.</p>';
      }
    }
    const collection=await portal.book(current);
    const {menu,search}=collection;
    const reset=form.has('clear')||form.has('open')||reverse||form.has('facet');
    const filters=Object.fromEntries(['q','domain','project','layer','status','tag','release'].map(key=>[key,reset?'':value(key)]));
    if(form.has('facet'))filters.tag=value('facet');
    const hits=search(filters);
    const preferred=selected||'oke-guide';
    const focus=hits.find(row=>row.id===preferred)?.id??hits[0]?.id;
    const offset=form.has('skip')?Math.max(0,parseInt(value('skip'),10)||0):0;
    const versions=editions.map((row,index)=>[row.id,[row.stage.toUpperCase(),row.stamp,row.commit?.slice(0,10),...row.labels,
      row.manifest?'OKE '+row.manifest.slice(0,8):null,'#'+(index+1)].filter(Boolean).join(' · ')]);
    const facet=(name,label,options=menu.map(row=>row[name]))=>filter(name,label,unique(options),filters[name]);
    const fields=filter('edition','Ambiente, data e commit',versions,current,null)+filter('compare','Comparar com',versions,compare,'Sem comparação')+
      '<label>Buscar por palavra<input name="q" maxlength="140" value="'+escape(filters.q)+'"></label>'+
      facet('project','Produto')+facet('domain','Área')+facet('layer','Camada')+facet('tag','Tag',menu.flatMap(row=>row.tags))+
      facet('status','Situação')+facet('release','Versão ou release',menu.flatMap(row=>[row.versions.tag,row.versions.release,row.versions.commit]));
    const bar='<section><div class="grid">'+fields+'</div><p class="row"><button class="primary" name="apply">Consultar</button>'+
      '<button name="clear">Limpar</button></p></section>';
    let doc='<section><h2>Nenhum documento encontrado</h2><p>Remova um filtro ou altere a busca.</p></section>';
    if(focus){
      const diff=compare?sideBySide(await portal.compare(compare,current,focus)):'';
      doc=diff+details(await portal.read(current,focus),currentEdition);
    }
    return {page:shell('<form method="post" action="'+portalPath+'">'+input('token',token)+input('selected',focus??'')+
      input('original',current)+bar+notice+'<main>'+tree(hits,focus,offset)+'<div>'+doc+'</div></main></form>')};
  }
  return {path:portalPath,render};
}

// Only documents reviewed for this projection can contribute text. Paths and
// section filters are host policy. Request fields never select a filesystem path.
const guides=[
  ['delivery','Entrega e reversão','Operação','.orbit/knowledge/wiki/release.md','docs/products/workspace/app/docs/delivery-release-and-rollback.md'],
  ['inventory','Identidade de ambiente','Contratos e APIs','docs/architecture/ENVIRONMENT-INVENTORY-GATEWAY.md'],
  ['gateway','Workspace e Forge','Decisões e documentos','docs/architecture/WORKSPACE-FORGE-GATEWAY.md'],
  ['storage','Verificação de migrações e isolamento','Operação','.orbit/knowledge/wiki/isolation.md','docs/reports/migrations/DATABASE_MIGRATION_REPORT.md'],
  ['interface','Regras de experiência do produto','Negócio','docs/product-experience.md']
];
export function handbook(){
  const cache=new Map();
  const root=fileURLToPath(new URL('../..',import.meta.url));
  const git=(...args)=>execFileSync('/usr/bin/git',args,{cwd:root,maxBuffer:1048576,encoding:'utf8',
    env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_LAZY_FETCH:'1'}});
  return commit=>{
    check(/^[a-f0-9]{40}$/.test(commit),'invalid-revision');
    if(cache.has(commit))return cache.get(commit);
    const records=[];
    const index=git('ls-tree',commit,'--',...guides.flatMap(row=>row.slice(3)));
    for(const [key,title,domain,...options] of guides){
      const path=options.find(p=>index.split('\n').some(line=>line.startsWith('100644 blob ')&&line.endsWith('\t'+p)));
      const file=index.split('\n').find(line=>line.startsWith('100644 blob ')&&line.endsWith('\t'+path));
      if(!file)continue;
      const blob=file.split(' ')[2].split('\t')[0];
      const content=git('cat-file','blob',blob);
      const blocks=content.split(/^## /m).slice(1);
      const sections=blocks.flatMap(block=>{
        const [heading,...lines]=block.trim().split('\n');
        if(key==='delivery')return [{title:heading,body:lines.join('\n').trim()}];
        if(key==='interface'&&/^(Nome visível|Regra central|Execução dos runtimes|Terminologia de grupos)$/.test(heading))
          return [{title:heading,body:lines.join('\n').trim()}];
        return [{title:heading,body:path+' · '+blob}];
      });
      if(!sections.length)continue;
      records.push({id:'guide-'+key,title,project:'workspace',domain,layer:'documento',
        tags:[key,domain],status:'observado',links:[],versions:{},sections,
        source:{system:'Git',path,blob,content:digest(content)}});
    }
    cache.set(commit,records);
    return records;
  };
}

export async function portalPreview(){
  return featurePreview({
    mountAtlas:async(t,lab)=>{
      const data=await prepareAtlas(t,lab);
      return {...atlasPanel(data.reader,data.finish.id),...data};
    },
    mountPortal:async(t,lab,atlas)=>{
      const {acl,boardId,...scope}=lab.scope;
      const offline=await knowledgeLaboratory(t,{fixture:lab.fixture,scope});
      const {library}=await mountLibrary(lab);
      const host=offline.host;
      const engine=offline.registry;
      const authorized=({action,actor})=>actor===lab.actor&&lab.state.allow&&offline.state.access&&
        (!['annotate','export'].includes(action)||lab.state.writable);
      const portal=knowledgePortal({engine,host,atlas:atlas.reader,library,manuals:handbook(),annotations:await portalAnnotations(lab.pool),allow:authorized});
      const targets=['note','cost','guide'];
      offline.commit(2);
      for(const [kind,key] of [['contract','checkout'],['domain','cost'],['decision','note']])
        await engine.publish(offline.notification(kind,key));
      await offline.flush();
      const archive=await portal.capture({snapshot:atlas.archive.id});
      const homolog=await portal.capture({snapshot:atlas.homolog.id});
      const prod=await portal.capture({snapshot:atlas.prod.id});
      const start=await portal.capture({targets,snapshot:atlas.start.id});
      const checkpoint=await portal.capture({targets,snapshot:atlas.finish.id});
      const prior=await portal.book(checkpoint);
      offline.commit(5);
      const event=await engine.publish(offline.notification('contract','checkout'));
      await offline.flush();
      const finish=await portal.capture({targets,snapshot:atlas.finish.id});
      return {...portalPanel(portal,finish),portal,offline,library,event,archive,homolog,prod,start,checkpoint,prior,finish};
    }
  });
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const demo=await portalPreview();
  console.log('Workspace DEV · '+demo.origin+'/workspace');
  console.log('Código local para esta sessão · '+demo.access);
  process.once('SIGINT',demo.close);
  process.once('SIGTERM',demo.close);
}
