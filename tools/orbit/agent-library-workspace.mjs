import {fileURLToPath} from 'node:url';
import {featurePath,featurePreview} from './feature-workspace.mjs';
import {mountLibrary} from './agent-library-laboratory.mjs';

export const libraryPath=featurePath+'/agentes';
const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[ch]);
const field=(name,value)=>'<input type="hidden" name="'+name+'" value="'+escape(value)+'">';
const flag=(name,label)=>'<label><input type="checkbox" name="'+name+'" value="yes" required> '+escape(label)+'</label>';
const join=values=>escape((values??[]).join(' · ')||'Sem itens declarados');
const status={available:'Disponível para cadastro',ready:'Ativo',offline:'Indisponível',outdated:'Requer revisão',inactive:'Inativo'};
const titles={register:'Cadastro',activate:'Ativação',deactivate:'Desativação',edit:'Edição',accepted:'Escolha confirmada',
  'accepted-design':'Proposta aceita',observed:'Execução comprovada'};
const style=`<style>
main{max-width:65rem}button,input,select{max-width:100%;box-sizing:border-box}button{margin:.25rem 0}
code{font-size:.87rem}a{color:#125358}nav{display:flex;gap:1rem;flex-wrap:wrap}
:focus-visible{outline:3px solid #963d0b;outline-offset:3px}
section{margin:1rem 0 2rem}summary{cursor:pointer}legend{font-size:1.14rem;font-weight:650}
.agent-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr));gap:1rem}
article{background:#fff;border:1px solid #b2cdc8;border-radius:.5rem;padding:1rem;overflow-wrap:anywhere}
.chip{display:inline-block;border-radius:1.1rem;background:#e4f0ee;color:#164746;font-size:.94rem;padding:.2rem .65rem;margin:.15rem}
.chip:has(:checked){background:#125950;color:white}.card-heading{margin:.15rem 0}input[type=checkbox],input[type=radio]{accent-color:#0b6654}
.warning{border-left:.3rem solid #985316;padding:.6rem;background:#fff5e4}
</style>`;

function profileCard(row,token,manage){
  const form=manage?'<details><summary>Administrar perfil</summary><form method="post">'+field('token',token)+
    field('document',row.document)+field('id',row.id)+field('expected',row.revision)+
    '<label>Nome de exibição <input required maxlength="80" name="label" value="'+escape(row.label)+'"></label>'+
    '<label>Tags de busca <input name="tags" maxlength="160" value="'+escape(row.customTags.join(' '))+'"></label>'+
    '<label>Motivo <input name="note" required maxlength="80"></label>'+
    '<label><input type="checkbox" name="enabled" '+(row.status==='ready'?'checked':'')+'> Ativo</label>'+
    '<button name="op" value="publish">'+(row.revision?'Salvar nova versão':'Cadastrar perfil revisado')+'</button></form></details>':'';
  return '<article><small>'+escape(row.role)+' · '+status[row.status]+' · v'+row.revision+'</small>'+
    '<h3 class="card-heading">'+escape(row.label)+'</h3><p>'+escape(row.details)+'</p>'+
    row.tags.map(value=>'<span class="chip">'+escape(value)+'</span>').join('')+
    '<details><summary>Capacidades, permissões e evidências</summary>'+
    '<p>Cadastro de engenharia · Projeto e quadro atuais</p><p>'+join(row.capabilities)+'</p>'+
    '<p>Ferramentas permitidas · '+join(row.authorized)+'</p><p>Habilidades · '+join(row.skills)+'</p>'+
    '<p>Entradas · '+join(row.inputs)+'</p><p>Saídas e validações · '+join(row.outputs)+'</p>'+
    '<code>'+escape(row.source)+'</code><code>'+escape(row.document)+'</code>'+
    '<p>Execuções verificadas · '+row.observed+'</p><h4>Versões</h4><ul>'+
    row.history.map(item=>'<li>v'+item.revision+' · '+escape(item.label)+'<code>'+escape(item.hash)+'</code></li>').join('')+
    '</ul></details>'+form+'</article>';
}
function memberFields(rows,selected){
  const eligible=rows.filter(row=>row.status==='ready'&&row.eligible);
  const picker=(row,principal)=>'<label class="chip"><input type="'+(principal?'radio':'checkbox')+'" name="'+
    (principal?'principal':'collaborators')+'" value="'+escape(row.id)+'" '+
    ((principal?selected?.principal===row.id:selected?.collaborators.includes(row.id))?'checked':'')+'>'+
    escape(row.label)+' · '+escape(row.role)+'</label>';
  return '<label>Pesquisar por nome ou capacidade <input type="search" name="query" list="tags"></label>'+
    '<datalist id="tags">'+[...new Set(eligible.flatMap(row=>row.tags))].map(tag=>'<option value="'+escape(tag)+'"></option>').join('')+'</datalist>'+
    '<button name="op" value="filter">Filtrar agentes</button><fieldset><legend>Principal</legend>'+
    eligible.filter(row=>row.area==='implementation').map(row=>picker(row,true)).join('')+
    '</fieldset><fieldset><legend>Colaboradores em sequência</legend>'+
    eligible.filter(row=>row.area==='review').map(row=>picker(row,false)).join('')+'</fieldset>';
}
const reasonList=team=>'<ol>'+team.map(row=>'<li><strong>'+escape(row.label)+'</strong> · '+escape(row.role)+
  ' · v'+row.profile+' · '+(row.position==='principal'?'Principal':'Colaborador')+
  '<small>'+escape(row.reason)+' · '+escape(({manual:'Manual',deterministic:'Regra do quadro',previous:'Revisão anterior',default:'Padrão autorizado'})[row.receipt.strategy]??row.receipt.strategy)+'</small></li>').join('')+'</ol>';

export async function agentPanel(lab){
  const {library,initial,suggest,bind}=await mountLibrary(lab);
  const feature=lab.selection.feature;
  const manual=form=>({feature,mode:'manual',principal:form.get('principal'),collaborators:form.getAll('collaborators')});
  async function render({form,post,token}){
    const tokenField=field('token',token);
    const op=post?form.get('op'):'browse';
    if(post&&['principal','mode','proof','expected','token','op','id'].some(name=>form.getAll(name).length>1))
      throw Error('duplicate-control');
    const query=form.get('query')??'';
    const tag=form.get('tag')??'';
    const filter=form.get('status')??'';
    let notice='',proposal=null,design=null;
    const input=form.get('mode')==='manual'?manual(form):initial;
    switch(op){
      case 'browse':case 'filter':break;
      case 'publish':
        await library.publish({expected:Number(form.get('expected')),id:form.get('id'),document:form.get('document'),
          label:form.get('label')?.trim(),tags:(form.get('tags')??'').split(/[,\s]+/).filter(Boolean),
          note:form.get('note')?.trim(),enabled:form.get('enabled')==='on'});
        notice='Versão registrada. As execuções anteriores conservam a definição de origem.';
        break;
      case 'automatic':proposal=await suggest();break;
      case 'manual':proposal=await suggest(manual(form));break;
      case 'confirm':
        if(form.get('confirm')!=='yes')throw Error('explicit-acceptance-required');
        await bind(input,form.get('proof'));
        notice='Equipe confirmada. A rota de execução mantém o modelo escolhido.';
        break;
      case 'design':design=await library.reviewDesign(feature);break;
      case 'accept-design':
        if(form.get('confirm')!=='yes')throw Error('explicit-acceptance-required');
        await library.acceptDesign({feature,expected:form.get('proof')});
        notice='Proposta salva nas evidências da jornada. O autor pode consultar a decisão no histórico.';
        break;
      default:throw Error('unsupported-action');
    }
    const entries=await library.browse({query,tag,status:filter});
    const history=await library.activity(feature);
    const writable=lab.state.writable;
    let assigned=null;
    try{assigned=await library.current(feature);}
    catch(error){
      if(!/stale-team|missing-team/.test(error.message))throw error;
      notice='A seleção vinculada requer revisão. Verifique as versões e atualize o Card antes de reatribuir.';
    }
    const pinned=assigned?.team.map(row=>row.id)??[];
    const selected=proposal?.team??assigned?.team;
    const picked=selected?{principal:selected[0]?.id,collaborators:selected.slice(1).map(row=>row.id)}:null;
    const choices=(op==='filter'||op==='browse'&&!query&&!tag&&!filter)?entries:await library.browse();
    const submit='<form method="post">'+tokenField;
    let html=style+'<nav aria-label="Quadro"><a href="'+featurePath+'">Voltar à jornada</a>'+
      '<a href="#team">Equipe da funcionalidade</a><a href="#library">Biblioteca</a><a href="#history">Histórico</a></nav>'+
      '<div role="status" aria-live="polite">'+escape(notice)+'</div><section id="team"><h2>Agentes da jornada</h2>'+
      '<p>'+escape((await lab.listCards()).find(card=>card.id===lab.selection.primary)?.title??'Card indisponível')+'</p>';
    if(assigned)html+='<h3>Equipe confirmada · versão '+assigned.revision+'</h3>'+reasonList(assigned.team);
    if(writable){
      html+=submit+'<button name="op" value="automatic">Auto selecionar agentes</button></form>'+
        submit+memberFields(choices,picked)+'<button name="op" value="manual">Conferir seleção manual</button></form>';
    }
    if(proposal){
      html+='<section aria-label="Proposta"><h3>Proposta de equipe</h3>'+reasonList(proposal.team)+
        '<small>Perfil de modelo · '+escape(proposal.modelProfile)+' · até '+proposal.budget+' papéis em sequência</small>';
      if(proposal.gaps.length){
        html+='<p class="warning" role="alert">Sem cobertura para '+join(proposal.gaps)+'. Verifique escopo e disponibilidade.</p>';
      }else{
        html+=submit+field('mode',proposal.mode)+field('proof',proposal.summary)+
          (proposal.mode==='manual'?field('principal',proposal.team[0].id)+proposal.team.slice(1).map(row=>field('collaborators',row.id)).join(''):'')+
          flag('confirm','Aceito os papéis, a ordem e as versões desta proposta.')+'<button name="op" value="confirm">Confirmar equipe</button></form>';
      }
      html+='</section>';
    }
    if(pinned.includes('orbita-ux')&&writable)html+=submit+'<button name="op" value="design">Revisar fluxo com DSA</button></form>';
    if(design){
      html+='<section aria-label="Prévia do designer"><h3>Proposta de interação</h3><p>'+escape(design.findings[0].reason)+'</p>'+
        '<dl><dt>Antes</dt><dd>'+escape(design.preview[0].before)+'</dd><dt>Proposta</dt><dd>'+escape(design.preview[0].after)+
        '</dd></dl><h4>Como verificar</h4><ul>'+design.checks.map(check=>'<li>'+escape(check)+'</li>').join('')+'</ul>'+
        submit+field('proof',design.hash)+flag('confirm','Guardar esta proposta como evidência da revisão.')+
        '<button name="op" value="accept-design">Aceitar proposta</button></form></section>';
    }
    const filters=Object.entries(status).map(([id,name])=>'<option value="'+id+'" '+(filter===id?'selected':'')+'>'+name+'</option>');
    html+='</section><section id="library"><h2>Biblioteca de engenharia</h2>'+submit+
      '<label>Buscar por nome ou capacidade <input type="search" name="query" value="'+escape(query)+'"></label>'+
      '<label>Tag <input name="tag" value="'+escape(tag)+'"></label><label>Disponibilidade <select name="status">'+
      '<option value="">Todas</option>'+filters.join('')+'</select></label><button name="op" value="browse">Pesquisar</button></form>'+
      '<p>'+entries.length+' perfis no escopo deste quadro</p><div class="agent-grid">'+
      entries.map(row=>profileCard(row,token,writable)).join('')+'</div></section><section id="history"><h2>Histórico e evidências</h2><ol>'+
      history.map(row=>'<li>'+escape(titles[row.kind]??row.kind)+' · '+escape(row.agent)+'<code>'+escape(row.proof)+'</code></li>').join('')+
      '</ol></section>';
    return html;
  }
  async function chips(input){
    const link='<a href="'+libraryPath+'">Agentes de desenvolvimento</a>';
    if(input.feature!==feature)return link;
    try{
      const decision=await library.current(feature);
      const caption=decision?decision.team.map(row=>'<span class="chip">'+escape(row.label)+' · v'+
        row.profile+' · '+(row.position==='principal'?'Principal':'Colaborador '+(row.order-1))+'</span>').join(''):
        '<p>Selecione e confirme a equipe antes de agrupar os Cards.</p>';
      return style+'<section aria-label="Agentes da jornada">'+link+caption+'</section>';
    }catch(error){
      if(!/stale-team|ineligible-agent/.test(error.message))throw error;
      return link+'<p role="alert">Revise a equipe antes de executar.</p>';
    }
  }
  const authorProfiles=async()=>(await library.browse()).filter(entry=>entry.eligible).map(({id,role,label,revision,eligible})=>
    ({id,role,label,revision,eligible}));
  return {path:libraryPath,render,chips,authorProfiles,authorRoute:library.authorRoute};
}

export function libraryPreview(){
  return featurePreview({mountAgents:agentPanel});
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const host=await libraryPreview();
  console.log('Workspace DEV · '+host.origin+'/workspace');
  console.log('Código local desta sessão · '+host.access);
  process.once('SIGINT',host.close);
  process.once('SIGTERM',host.close);
}
