// Operator-only snapshot. Never accepted as an execution configuration.
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {lstatSync,realpathSync,writeFileSync,readFileSync} from 'node:fs';
import {inspectShared} from '../tools/orbit/shared.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const labels={
  'missing-scope':'Definir os arquivos do cartão',
  'different-product':'Conferir o projeto de ambiente do quadro',
  'supervisor-only':'Manter os arquivos comuns no supervisor',
  'multiple-repositories':'Separar os arquivos por repositório na mesma Feature Goal',
  'same-product':'Conferir contexto, permissões e verificações do produto',
  'published-context':'Conferir o vínculo do projeto publicado no Forge',
  'stale-context':'Revisar a publicação anterior antes de atualizar o projeto',
  'wrong-context':'Conferir a origem do contexto e o ambiente do quadro',
};
const missingSource=c=>c.files.some(f=>f.projection&&!f.projection.inScope);
const projects={same:'Coincide com o projeto de execução',different:'Outro projeto técnico',unset:'Sem projeto de prompt'};
export function projectionIndex(root,config){
  const {projectionStates}=inspectShared({root,config});
  return new Map(projectionStates.map(row=>[row.path,row]));
}

export function reviewCard(row,key,state,groups,comparison,composition,index){
  if(!uuid.test(row.board)||!uuid.test(row.card)||!/^([A-Z0-9]+-)?CARD-\d+$/.test(row.code)||
    !Object.hasOwn(projects,row.prompt)||!/^[a-f0-9]{64}$/.test(row.snapshot))throw Error('invalid-card-identity');
  const files=[];
  for(const [id,paths] of Object.entries(groups??{})){
    const prefix=id==='supervisor'?'':composition.components.find(c=>c.id===id).sourceRoots[0];
    for(const path of paths)files.push({id,path,source:join(prefix,path)});
  }
  if(groups&&files.length!==row.scope.length)throw Error('incomplete-scope-partition');
  const authorized=new Set(files.map(file=>file.source));
  if(authorized.size!==files.length)throw Error('ambiguous-scope-partition');
  for(const file of files){
    const projection=index.get(file.source);
    if(!projection)continue;
    file.projection={canonical:projection.source,inScope:authorized.has(projection.source),
      aligned:projection.actual===projection.canonical&&projection.locked===projection.canonical};
  }
  return {code:row.code,board:row.board,card:row.card,revision:row.card_revision,facet:row.facet,
    snapshot:row.snapshot,prompt:row.prompt,key,state,files,reasons:comparison?.reasons??[]};
}

export function reviewSummary(cards){
  const files=cards.flatMap(c=>c.files),projected=files.filter(file=>file.projection);
  return {cards:cards.length,paths:files.length,projections:projected.length,
    canonicalOutsideScope:projected.filter(f=>!f.projection.inScope).length,
    cardsMissingCanonical:cards.filter(missingSource).length,
    projectionDrift:projected.filter(f=>!f.projection.aligned).length,
    facetUnverified:cards.filter(c=>!c.facet).length,
    prompts:Object.fromEntries(Object.keys(projects).map(key=>[key,cards.filter(c=>c.prompt===key).length]))};
}

export function reviewPage(cards,matrix,port){
  if(port!==3000)throw Error('unexpected-workspace-port');
  const refs=matrix.filter(r=>['main','dev'].includes(r.stage));
  const summary=reviewSummary(cards);
  const attention=cards.filter(missingSource).map(c=>`<a href="#${escape(c.code)}">${escape(c.code)}</a>`).join(' · ');
  const sections=Object.keys(labels).concat('other').map(state=>{
    const selected=cards.filter(c=>(Object.hasOwn(labels,c.state)?c.state:'other')===state);
    if(!selected.length)return '';
    const details=selected.map(c=>{
      const files=c.files.map(f=>{
        const p=f.projection;
        const warning=p?'<br>Projeção de <code>'+escape(p.canonical)+'</code> · '+
          (p.inScope?'fonte no escopo':'<strong>fonte fora do escopo</strong>')+(p.aligned?'':' · conferir divergência'):'';
        return '<li><b>'+escape(f.id)+'</b> · <code>'+escape(f.path)+'</code>'+warning+'</li>';
      }).join('');
      return `<details id="${escape(c.code)}"><summary>${escape(c.code)} · ${escape(c.key)} · ${c.files.length} arquivo(s)
        ${missingSource(c)?'<strong> · Falta autorização de fonte</strong>':''}</summary>
        <p><a rel="noreferrer" target="_blank" href="http://localhost:${port}/board/${encodeURIComponent(c.board)}?card=${encodeURIComponent(c.card)}">Abrir cartão no Workspace</a>
        · Revisão ${escape(c.revision)} · Desenvolvimento ${escape(c.facet??'não verificado')}</p>
        <p>Projeto de prompt · ${escape(projects[c.prompt])}</p>
        ${c.reasons.length?'<p>Diferenças · '+escape(c.reasons.join(', '))+'</p>':''}
        <ul>${files}</ul><small>Referência da configuração · ${escape(c.snapshot)}</small></details>`;
    }).join('');
    return '<section><h2>'+escape(labels[state]??'Revisar classificação')+' ('+selected.length+')</h2>'+details+'</section>';
  }).join('');
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
    <title>Orbita · Escopos de desenvolvimento</title>
    <style>body{font:16px/1.5 system-ui;color:#19344c;max-width:980px;margin:3em auto;padding:0 18px;overflow-wrap:anywhere}
    details:target{background:#fff2d9}details{border-top:1px solid #d4dfeb;padding:.7em}summary{cursor:pointer}h2{font-size:1.2em;margin-top:2em}
    a{color:#154eb0}strong{color:#923c09}small{color:#47576b}li{margin-bottom:.5em}</style>
    <h1>Escopos de desenvolvimento</h1><p>${summary.cards} cartões · ${summary.paths} caminhos · ${summary.projections} projeções</p>
    <p>Em ${summary.cardsMissingCanonical} cartões há fontes compartilhadas fora do escopo. Revise a autorização antes de editar.
    Os arquivos listados são relativos a cada repositório. Esta consulta não concede acesso nem altera o despacho.</p>
    ${attention?'<nav aria-label="Cartões com fonte fora do escopo">'+attention+'</nav>':''}
    <small>${refs.map(r=>escape(r.branch)+' '+escape(r.commit)).join(' · ')}</small>${sections}</html>\n`;
}

// Content-addressed copies keep earlier reviews intact. Do not follow links
// or rewrite a report with unexpected contents or permissions.
export function saveReview(storage,html){
  const info=lstatSync(storage);
  if(realpathSync(storage)!==storage||!info.isDirectory()||info.uid!==process.getuid()||(info.mode&0o077))
    throw Error('unsafe-review-directory');
  const digest=hash(html),path=join(storage,'scopes-'+digest+'.html');
  try{writeFileSync(path,html,{mode:0o400,flag:'wx',flush:true})}
  catch(error){if(error.code!=='EEXIST')throw error}
  const file=lstatSync(path);
  if(!file.isFile()||file.nlink!==1||file.uid!==process.getuid()||(file.mode&0o377)||file.size!==Buffer.byteLength(html)||
    readFileSync(path,'utf8')!==html)throw Error('unsafe-review-file');
  return path;
}
