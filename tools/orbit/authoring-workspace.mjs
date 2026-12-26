import {authorActions} from './card-authoring.mjs';

const captions={BAA:'Análise de negócio',TSA:'Especificação técnica',QAA:'Qualidade',DSA:'Design'};
const perspectives={base:'overview',management:'business',development:'development'};
const required=['objective','expected_result','acceptance_criteria'];

export async function refinementRequests({authors,card,form,wrap,hidden,html,names}){
  const id=card.id,expected=card.stamp;
  const kind=form.get('kind');
  const definition=authorActions.find(rule=>rule.id===kind);
  if(!definition||form.get('request')!=='yes'||form.get('stamp')!==expected||
      perspectives[definition.family]!==form.get('view'))throw Error('stale-card');
  const proposal=await authors.preview(id,{expected,kind,explicit:true,agent:form.get('agent')||null});
  const {patch,label,author,receipt,role,proof,questions}=proposal;
  const back=perspectives[definition.family];
  const original=wrap('<button name="op" value="open">Voltar ao Card</button>',id,back);
  const receiptView='<details><summary>Origem, contexto e orçamento</summary><dl>'+
    [['Definição',author.id],['Versão do perfil',author.version],['Roteamento',author.selection],
      ['Perfil do modelo',receipt.model],['Estratégia','Regras locais'],['Limite de participantes',author.limit],
      ['Contexto',receipt.bytes+' bytes'],['Chamadas externas',receipt.providerRequests],['Custo externo','0'],['Estimativa conservadora',receipt.metrics.estimate+' unidades'],
      ['Margem de saída',receipt.budget.maxOutput+' bytes'],['Manifesto',receipt.manifest]]
      .map(([key,value])=>'<dt>'+key+'</dt><dd><code>'+html(value)+'</code></dd>').join('')+
      '</dl><ul>'+receipt.refs.map(row=>'<li>'+html(row.id)+' · v'+row.version+'<code>'+html(row.hash)+'</code></li>').join('')+'</ul></details>';
  const pending=questions.length?'<h3>Antes de aceitar</h3><ul>'+questions.map(row=>'<li>'+html(row)+'</li>').join('')+'</ul>':'';
  const inputs=patch.map(change=>'<fieldset><legend>'+html(names[change.field])+'</legend>'+
    '<p>Antes</p><pre>'+html(change.before||'Campo vazio')+'</pre>'+
    '<label>Proposta editável<textarea rows="4" maxlength="12000" name="value.'+change.field+'">'+html(change.after)+'</textarea></label>'+
    '<label><input type="checkbox" name="include.'+change.field+'" value="yes"> Aplicar '+html(names[change.field])+'</label></fieldset>').join('');
  const accept=inputs?wrap(hidden('proof',proof)+inputs+
    '<label><input type="checkbox" required name="confirm" value="yes"> Conferi os campos selecionados, as ressalvas e a versão.</label>'+
    '<button name="op" value="accept-patch">Salvar campos escolhidos</button>',id,back,'draft'):'';
  return original+'<h2>'+html(label)+'</h2><p>'+html(captions[role])+' · '+html(role)+
    ' · demanda v'+card.revision+' · negócio v'+proposal.revision.management+' · desenvolvimento v'+proposal.revision.development+
    '</p><p role="status">'+html(proposal.rationale)+'</p>'+receiptView+pending+accept+
    wrap(hidden('proof',proof)+'<button name="op" value="decline-patch">Descartar proposta</button>',id,back);
}

export function actionMenu({card,view,wrap,html,hidden,profiles=[]}){
  const disabled=view==='development'&&!card.businessSigned;
  const choices=authorActions.filter(entry=>perspectives[entry.family]===view);
  const command=hidden('stamp',card.stamp);
  const controls=choices.map(({id,label,role})=>{
    const eligible=profiles.filter(profile=>profile.eligible&&profile.role===role);
    return wrap(command+hidden('kind',id)+hidden('op','suggest')+
      '<label>Perfil para '+html(label)+'<select name="agent"><option value="">Resolver pela política</option>'+
      eligible.map(profile=>'<option value="'+html(profile.id)+'">'+html(profile.label)+' · v'+profile.revision+'</option>').join('')+
      '</select></label>'+
    '<button name="request" value="yes"'+(disabled?' disabled':'')+'>'+html(label)+' · '+role+'</button>',card.id,view);
  }).join('');
  const complete=required.every(key=>typeof card.business[key]==='string'&&card.business[key].trim());
  const sign=view==='business'&&complete&&!card.businessSigned?wrap(command+
    '<label><input type="checkbox" name="confirm" value="yes" required> Revisei objetivo, resultado esperado e critérios.</label>'+
    '<button name="op" value="business-contract">Confirmar requisitos de negócio</button>',card.id,view):'';
  const note=card.businessSigned?'<p>Requisitos de negócio confirmados para esta versão.</p>':
    view==='overview'?'':'<p>O desenvolvimento assistido requer confirmação dos critérios em Negócio.</p>';
  return '<details class="authors"><summary>Refinar com assistência</summary><p>As regras locais geram uma prévia. Selecione os campos que quer salvar.</p>'+
    note+controls+sign+'</details>';
}

export async function authorDecision(authors,id,op,form){
  const confirmed=form.get('confirm')==='yes';
  if(op==='business-contract'){
    if(!confirmed)throw Error('explicit-approval-required');
    await authors.signBusiness(id,form.get('stamp'));
    return 'Requisitos de negócio confirmados.';
  }
  const drop=op==='decline-patch';
  const values={};
  if(!drop)for(const [key,value] of form){
    if(!key.startsWith('include.')||value!=='yes')continue;
    const field=key.slice('include.'.length);
    if(!field||['__proto__','prototype','constructor'].includes(field))throw Error('invalid-author-fields');
    values[field]=form.get('value.'+field);
  }
  const result=await authors.decide(id,{proof:form.get('proof'),choice:drop?'reject':'accept',confirmed:drop||confirmed,values});
  return result.decision==='accepted'?'Campos aprovados salvos. Consulte a autoria no histórico.':'Proposta descartada.';
}

export function authorTrail(rows,html,names){
  if(!rows?.length)return '';
  return '<h3>Autoria aceita</h3>'+rows.map(row=>'<details><summary>'+html(captions[row.role])+' · '+html(row.author.id)+
    ' · '+html(row.at)+'</summary><p>Perfil v'+row.author.version+' · '+html(row.context.model)+' · '+row.context.bytes+
    ' bytes selecionados</p><p>Decisão humana · '+html(row.actor)+'</p><ul>'+row.changes.map(c=>'<li>'+html(names[c.field])+
      (c.edited?' · editado pelo revisor':' · aceito')+' · v'+row.before[row.facet]+' → v'+row.after[row.facet]+'</li>').join('')+
    '</ul><small>Manifesto de contexto</small><code>'+html(row.context.manifest)+'</code><small>Recibo</small><code>'+
    html(row.proof)+'</code></details>').join('');
}
