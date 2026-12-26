import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const web=createRequire(new URL('../../workspace/app/package.json',import.meta.url));
const {require:load}=web('tsx/cjs/api');
const engine=new URL('../../packages/orbit-ui/src/lib/json-tree-diff.ts',import.meta.url);
const {compareJsonTrees,compareTextLines}=load(fileURLToPath(engine),import.meta.url);
const kinds={unchanged:'Sem alteração',added:'Adicionado',removed:'Removido',modified:'Modificado',
  moved:'Movido','type-changed':'Tipo alterado'};
const pageSize=80;
const scalar=value=>value===null||typeof value!=='object';
const show=value=>value===undefined?'Ausente':JSON.stringify(value);
const summary=value=>scalar(value)?show(value):Array.isArray(value)?'Lista · '+value.length:'Objeto · '+Object.keys(value).length;

// One row for both sides. Pointers can collide between removed and moved items, so use the engine's unique key.
export function comparisonRows(left,right,{query='',only=false,open=[],direction,focus='',page=0}={}){
  const root=compareJsonTrees(left,right);
  const term=query.trim().toLowerCase();
  const rows=[],modified=[];
  function visit(node,level){
    const index=rows.length;
    const row={node,level,index,matches:false};
    rows.push(row);
    const search=value=>scalar(value)&&show(value).toLowerCase().includes(term);
    const found=!term||[node.label,node.pointer].some(s=>s.toLowerCase().includes(term))||search(node.before)||search(node.after);
    if(found&&node.kind!=='unchanged')modified.push(row);
    let descendant=false;
    for(const child of node.children)if(visit(child,level+1))descendant=true;
    row.matches=(found||descendant)&&(!only||node.changes>0);
    row.end=rows.length;
    return row.matches;
  }
  visit(root,0);
  const position=modified.findIndex(row=>String(row.index)===focus);
  let target=null;
  if(modified.length&&['next','prev'].includes(direction)){
    const next=direction==='next'?position+1:position<=0?modified.length-1:position-1;
    target=modified[next%modified.length];
  }
  const expanded=new Set(open);
  const visible=[];
  for(let i=0;i<rows.length;){
    const row=rows[i];
    row.expanded=row.level===0||expanded.has(String(i))||Boolean(term)||Boolean(target&&i<target.index&&target.index<row.end);
    if(row.matches)visible.push(row);
    i=row.expanded?i+1:row.end;
  }
  const pages=Math.max(1,Math.ceil(visible.length/pageSize));
  const selected=target?Math.floor(visible.indexOf(target)/pageSize):Math.max(0,Math.min(pages-1,Number(page)||0));
  const start=selected*pageSize;
  return {visible:visible.slice(start,start+pageSize),changes:root.changes,found:modified.length,
    focus:target?.index??focus,page:selected,pages,total:visible.length};
}

export function comparisonPanel(data,form,html,hidden){
  const {id,family,repository,before,after,choices,runs,proofs}=data;
  const operation=form.get('action');
  const reset=['select','run','filter'].includes(operation);
  const query=form.get('query')??'';
  if(query.length>240)throw Error('invalid-search');
  const open=new Set(reset?[]:form.getAll('expanded'));
  const toggle=form.get('toggle');
  if(toggle!==null)open.has(toggle)?open.delete(toggle):open.add(toggle);
  const only=form.has('only');
  const raw=operation==='raw'||(form.has('raw')&&!['tree','prev','next','select','run','filter'].includes(operation));
  const model=comparisonRows(before.content,after.content,{query,only,open,direction:operation,
    focus:reset?'':form.get('focus'),page:reset?0:form.get('go')??form.get('page')});
  const button=(key,value,label,disabled=false)=>'<button type="submit" name="'+key+'" value="'+html(value)+'"'+
    (disabled?' disabled':'')+'>'+html(label)+'</button>';
  const select=(side,caption,selected)=>'<label>'+caption+'<select name="'+side+'">'+choices.map(item=>
    '<option value="'+item.revision+'"'+(item.revision===selected.revision?' selected':'')+'>v'+item.revision+
    ' · '+html(item.at)+'</option>').join('')+'</select></label>';
  const caption=entry=>'v'+entry.revision+' · '+html(entry.at);
  const legend='<h2>Comparar versões</h2><small>Card '+html(id)+' · Repositório '+html(repository)+'</small>';
  const picker=select('left','Origem',before)+select('right','Destino',after)+button('action','select','Comparar versões');
  const attempts=runs.length?'<label>Tentativa<select name="execution">'+runs.map(run=>
    '<option value="'+html(run.executionId)+'"'+(run.executionId===form.get('execution')?' selected':'')+'>v'+run.revision+
    ' · '+run.attempt+' · '+html(run.executionId)+'</option>').join('')+'</select></label>'+button('action','run','Comparar execução'):'';
  const controls='<label>Pesquisar por valor ou caminho <input name="query" maxlength="240" value="'+html(query)+'"></label>'+
    '<label><input type="checkbox" name="only"'+(only?' checked':'')+'> Apenas diferenças</label>'+
    button('action','filter','Filtrar')+button('action','prev','Anterior',!model.found)+button('action','next','Próxima',!model.found)+
    button('action',raw?'tree':'raw',raw?'Árvore':'JSON bruto')+
    '<p role="status">'+model.changes+' alterações · '+model.found+' diferenças no filtro</p>';
  const code=value=>'<pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+html(value)+'</pre>';
  const columns=(a,b)=>'<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem">'+a+b+'</div>';
  function row({node,index,level,expanded}){
    const title=html(node.label)+' · '+html(kinds[node.kind])+' · '+node.changes;
    const header=node.children.length&&level&&!query?'<button name="toggle" value="'+index+'" aria-expanded="'+expanded+'">'+
      (expanded?'Recolher ':'Expandir ')+title+'</button>':'<strong>'+title+'</strong>';
    const target=String(index)===String(model.focus);
    const cell=value=>node.children.length?html(summary(value)):code(show(value));
    let body=columns(cell(node.before),cell(node.after));
    if(typeof node.before==='string'&&typeof node.after==='string'&&node.kind==='modified'&&
        (node.before.length>500||node.after.length>500)){
      const delta=compareTextLines(node.before,node.after);
      body='<details><summary>Texto alterado por linhas · '+delta.unchangedBefore+' iniciais e '+
        delta.unchangedAfter+' finais preservadas</summary>'+columns(code(delta.removed),code(delta.added))+body+'</details>';
    }
    return '<section style="border-block-end:1px solid #a9bbb8;padding:.5rem;padding-inline-start:'+Math.min(level,8)*.65+
      'rem"'+(target?' aria-current="true" tabindex="-1" autofocus':'')+'>'+header+
      '<code>'+html(node.pointer||'/')+'</code>'+body+'</section>';
  }
  const paging=model.pages>1?button('go',model.page-1,'Página anterior',!model.page)+
    ' '+(model.page+1)+' / '+model.pages+' '+button('go',model.page+1,'Página seguinte',model.page+1>=model.pages):'';
  const tree=model.total?model.visible.map(row).join(''):'<p>Nenhum campo corresponde ao filtro.</p>';
  const content=raw?columns(...[before,after].map(item=>code(JSON.stringify(item.content,null,2)))):tree;
  const proof=proofs.map(run=>'<details><summary>v'+run.revision+' · '+html(run.executionId)+'</summary>'+
    ['commit','snapshotHash','receipt','contextHash','knowledge','authority'].map((key,index)=>
      '<small>'+['Commit','Snapshot','Evidência','Contexto','Conhecimento','Decisão'][index]+'</small><code>'+
      html(run[key]??'Indisponível')+'</code>').join('')+
    (run.release?'<p>Versão candidata DEV · '+html(run.release.tag)+'</p><code>'+html(run.release.manifest)+'</code>'+
      run.release.commits.map(row=>'<p>'+html(row.repository)+' · '+html(row.commit)+'</p>').join(''):'')+
    '<h3>Alterações da execução</h3>'+columns('<strong>Antes</strong>','<strong>Depois</strong>')+
    run.changes.map(c=>'<p>'+html(c.status)+' · '+html(c.path)+'</p>'+
      columns(code(c.before??'Ausente'),code(c.after??'Ausente'))).join('')+
    (run.diffComplete?'':'<p>Há caminhos omitidos pela autorização.</p>')+'</details>').join('');
  const state=hidden('family',family)+hidden('focus',model.focus??'')+(raw?hidden('raw','1'):'')+
    [...open].map(value=>hidden('expanded',value)).join('')+hidden('page',model.page);
  return legend+state+picker+attempts+controls+columns('<strong>'+caption(before)+'</strong>','<strong>'+caption(after)+'</strong>')+
    '<div role="region" aria-label="Versões alinhadas" tabindex="0" style="overflow:auto;max-height:55vh">'+content+'</div>'+
    (raw?'':paging)+proof;
}
