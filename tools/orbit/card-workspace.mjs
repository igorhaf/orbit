import {fileURLToPath} from 'node:url';
import {comparisonPanel} from './version-comparison.mjs';
import {featurePreview} from './feature-workspace.mjs';
import {installCardPerspectives,fields} from './card-perspectives.mjs';

export const cardPath='/workspace/quadros/cards';
const html=value=>String(value??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[c]);
const hidden=(name,value)=>'<input type="hidden" name="'+name+'" value="'+html(value)+'">';
const tabs={business:'Negócio',development:'Desenvolvimento',execution:'Execução',audit:'Histórico'};
const names={title:'Título',description:'Contexto e problema',objective:'Objetivo',expected_result:'Resultado esperado',
  acceptance_criteria:'Critérios de aceite',functional_guidance:'Orientação funcional',rules:'Regras',
  limits:'Escopo e restrições',references:'Referências e anexos',complexity:'Complexidade',nature:'Natureza',
  functional_summary:'Resumo técnico',scope_impact:'Impacto técnico',components:'Componentes e arquivos',
  dependencies:'Dependências técnicas',specification:'Especificação',interfaces:'Contratos e interfaces',
  strategy:'Estratégia',tasks:'Tarefas técnicas',tests:'Testes',risks:'Riscos'};
const stages={business:'Refinamento de negócio',intake:'Registro inicial',specification:'Especificação técnica',
  acceptance:'Verificação de aceite',preparation:'Preparação'};
const phases={completed:'Concluída',failed:'Falhou',historical:'Somente histórico',idle:'Sem execução',active:'Em execução'};
const options={complexity:{simple:'Simples',complex:'Complexa'},nature:{task:'Tarefa',incident:'Incidente',engineering:'Engenharia'}};
const input=(key,value,required=false)=>{
  const name='name="'+key+'"'+(required?' required':'');
  if(options[key])return '<label>'+names[key]+'<select '+name+'>'+Object.entries(options[key])
    .map(([k,label])=>'<option value="'+k+'"'+(k===value?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
  return '<label>'+names[key]+'<textarea rows="2" '+name+'>'+html(value)+'</textarea></label>';
};
const items=rows=>rows.length?'<ul>'+rows.map(value=>'<li>'+value+'</li>').join('')+'</ul>':'';
function evidence(run){
  if(!run)return '';
  return '<h3>'+html(run.agent)+' · '+html(phases[run.status])+'</h3><code>'+html(run.executionId)+'</code>'+
    (run.route?'<p>'+[run.route.provider,run.route.model,run.route.effort].map(html).join(' · ')+'</p>'+
      '<small>Política efetiva</small><code>'+html(run.policy)+'</code><small>Checkpoint '+html(run.sequence)+'</small>'+
      items(run.validations.map(entry=>[entry.criterion,entry.kind,entry.result].map(html).join(' · '))):'');
}
function audit({history,snapshots,attempts}){
  return '<h2>Versões e alterações</h2>'+history.map(row=>'<details><summary>'+
    html(({management:'Negócio',base:'Demanda',development:'Desenvolvimento'})[row.facet])+' · v'+row.revision+' · '+
    html(row.at)+'</summary>'+items(row.diff.map(d=>html(names[d.key])+' · '+html(d.from)+' → '+html(d.to)))+
    (row.decision?'<small>Aceite registrado</small>':'')+'<code>'+html(row.hash)+'</code></details>').join('')+
    '<h2>Cards JSON</h2>'+items(snapshots.map(row=>'v'+row.version+'<code>'+html(row.hash)+'</code>'))+
    attempts.map(run=>'<section>v'+run.revision+' · tentativa '+run.attempt+evidence(run)+
      ['commit','snapshotHash','contextHash','knowledge','authority','receipt'].map((key,i)=>'<small>'+
        ['Commit','Card','Contexto','Conhecimento','Decisão','Evidência'][i]+'</small><code>'+html(run[key])+'</code>').join('')+
        items(run.changes.map(row=>html(row.status)+' · '+html(row.path)))+'</section>').join('');
}

export async function mountCardHost(lab){
  const service=await installCardPerspectives(lab);
  async function render({form,post,token}){
    const {op,id,view='business',stamp}=Object.fromEntries(form);
    if(!Object.hasOwn(tabs,view))throw Error('invalid-view');
    let selected=id;
    if(post){
      if(op==='compare'){
        const {family,left,right,execution,action}=Object.fromEntries(form);
        const data=await service.compare(id,{family,left,right,execution:action==='run'?execution:null});
        return '<a href="'+cardPath+'">Cards</a><form method="post">'+hidden('token',token)+hidden('id',id)+
          hidden('view','audit')+hidden('op','compare')+comparisonPanel(data,form,html,hidden)+'</form>';
      }
      if(op==='create')selected=await service.create({title:form.get('title'),description:form.get('description')});
      else if(['base','management','development','review'].includes(op)){
        const patch=Object.fromEntries([...form].filter(([key])=>!['token','op','id','view','stamp'].includes(key)));
        if(op==='review'&&Object.keys(patch).length)throw Error('invalid-field');
        await service.edit(id,stamp,op,op==='review'?true:patch);
      }else if(op!=='open')throw Error('invalid-operation');
    }
    const wrap=(content,subject='',tab=view)=>'<form method="post">'+hidden('token',token)+hidden('id',subject)+
      hidden('view',tab)+content+'</form>';
    if(!selected){
      const cards=await service.list();
      return '<h2>Cards</h2>'+wrap(input('title','',true)+input('description','',true)+
        '<button name="op" value="create">Criar Card</button>')+cards.map(c=>wrap(
          '<button name="op" value="open">'+html(c.title)+'</button>',c.id)).join('');
    }
    const card=await service.read(selected);
    const {refinement,execution,business}=card;
    const action=(op,content,caption)=>wrap(hidden('stamp',card.stamp)+content+
      '<button name="op" value="'+op+'">'+caption+'</button>',selected);
    const links=rows=>items(rows.map(link=>html(link.title)+(link.current?'':' · revisar vínculo')));
    const status='<a href="'+cardPath+'">Cards</a><h2>'+html(business.title)+'</h2><small>Card '+html(selected)+
      ' · v'+card.revision+'</small><p>Quadro · '+(card.kanban.completed?'Concluído':'Em aberto')+
      ' | Refinamento · '+html(stages[refinement.stage])+' | Execução · '+html(phases[execution.status])+'</p>';
    const nav='<nav>'+Object.entries(tabs).map(([key,label])=>wrap(
      '<button name="op" value="open"'+(key===view?' aria-current="page"':'')+'>'+label+'</button>',selected,key)).join('')+'</nav>';
    let panel='';
    if(view==='business'||view==='development'){
      const facet=view==='business'?'management':'development',data=card[view];
      const sections=fields[facet].map(key=>{
        const value=data[key]??refinement[key];
        if(value!=null&&typeof value!=='string')return '<p>'+names[key]+' · '+html(JSON.stringify(value))+'</p>';
        return input(key,value);
      }).join('');
      if(view==='business')panel=action('base',input('title',business.title,true)+input('description',business.description,true),'Salvar demanda');
      panel+=items(refinement.missing.map(key=>'Revisar · '+html(names[key.split('.').at(-1)])))+links(data.links)+'<details'+(view==='development'||refinement.complexity==='complex'?' open':'')+'><summary>'+
        tabs[view]+'</summary>'+action(facet,sections,'Salvar '+tabs[view])+'</details>';
      if(refinement.stage==='acceptance')panel+=action('review','','Confirmar aceite');
      if(view==='development'&&data.diff)panel+=items(data.diff.map(change=>html(change.status)+' · '+html(change.path)));
    }else if(view==='execution')panel=evidence(execution.current)||'<p>Sem tentativa vigente. Consulte o histórico.</p>';
    else{
      const choices=[['base','Demanda'],['management','Negócio'],['development','Desenvolvimento']]
        .filter(([family])=>card.audit.history.some(row=>row.facet===family));
      panel=wrap('<label>Comparar histórico<select name="family">'+choices.map(([key,label])=>
        '<option value="'+key+'">'+label+'</option>').join('')+'</select></label>'+
        '<button name="op" value="compare">Comparar versões</button>',selected)+audit(card.audit);
    }
    return status+nav+panel;
  }
  return {path:cardPath,service,render};
}

export const cardPreview=()=>featurePreview({mountCards:mountCardHost});
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const demo=await cardPreview();
  console.log('Workspace DEV · '+demo.origin+'/workspace');
  console.log('Código local para esta sessão · '+demo.access);
  process.once('SIGINT',demo.close);
  process.once('SIGTERM',demo.close);
}
