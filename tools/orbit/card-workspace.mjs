import {actionMenu,authorTrail,refinementRequests,authorDecision} from './authoring-workspace.mjs';
import {agentPanel} from './agent-library-workspace.mjs';
import {fileURLToPath} from 'node:url';
import {comparisonPanel} from './version-comparison.mjs';
import {featurePreview,featurePath} from './feature-workspace.mjs';
import {installCardPerspectives,fields} from './card-perspectives.mjs';

export const cardPath='/workspace/quadros/cards';
const html=value=>String(value??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[c]);
const hidden=(name,value)=>'<input type="hidden" name="'+name+'" value="'+html(value)+'">';
const tabs={overview:'Visão geral',business:'Negócio',development:'Desenvolvimento',execution:'Execução',audit:'Histórico'};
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
const style=`
body{max-width:76rem;padding:clamp(.8rem,3vw,2rem)}
.wcx{--line:#95b3ab;--ink:#183440;--accent:#125b50;overflow-wrap:anywhere}
.wcx *{box-sizing:border-box;min-width:0}
.wcx form{margin:0}.wcx nav,.wcx .status,.wcx .lanes{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin-block:1rem}
.wcx a{color:#104b53;text-underline-offset:.22em;display:inline-block;padding:.55rem .2rem}
.wcx h2{margin:.4rem 0;font-size:clamp(1.45rem,3.2vw,2rem)}
.wcx input:not([type=hidden]),.wcx textarea,.wcx select,.wcx button,.wcx summary{font:inherit;min-height:2.75rem;max-width:100%}
.wcx label{font-weight:600}.wcx input,.wcx textarea,.wcx select{background:white;color:var(--ink);border:1px solid #58777d;border-radius:.4rem;padding:.55rem}
.wcx textarea,.wcx select{display:block;width:100%;margin-top:.24rem;font-weight:400;resize:vertical}
.wcx summary{cursor:pointer;font-weight:600;line-height:1.6;padding:.6rem .2rem}
.wcx details,.wcx .journey{margin-block:1rem;background:white;border:1px solid var(--line);padding:.6rem 1rem;border-radius:.55rem}
.wcx :focus-visible{outline:3px solid #9b3b10;outline-offset:3px}
.wcx nav button,.wcx [aria-label="Identidade"]{background:transparent;color:#104b53;border:1px solid #76958e}
.wcx button[aria-current]{background:var(--accent);color:white;text-decoration:underline;text-underline-offset:.2em}
.wcx .lanes{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr));align-items:start}
.wcx .lane{border-radius:.65rem;background:#e6efed;padding:.75rem}
.wcx .lane h3{display:flex;align-items:center;justify-content:space-between;margin:.25rem .25rem 1rem}
.wcx .thumbnail{display:grid;gap:.35rem;width:100%;text-align:left;overflow-wrap:anywhere;background:white;color:var(--ink);
  border:1px solid var(--line);margin:.55rem 0;padding:.95rem;box-shadow:0 2px 2px #16344409}
.wcx .thumbnail span{font-variant-numeric:tabular-nums;color:#375c65;font-size:.85rem}
.wcx .thumbnail:hover{border-color:var(--accent);background:#f5fcf9}
.wcx dt,.wcx small{color:#375c65;font-size:.875rem}.wcx dd{margin:0;font-weight:600}
.wcx .status{border-block:1px solid var(--line);padding-block:.7rem;gap:1.25rem}
.wcx .context{white-space:pre-wrap;max-width:70ch}
.wcx [role=status]:empty{margin:0}.wcx [role=status]:not(:empty){padding:.6rem;background:#d5eee0}
.wcx [role=alert]{color:#802b13}.wcx section>form+form{margin-top:.5rem}
.wcx pre{white-space:pre-wrap;overflow-wrap:anywhere}
@media(max-width:40rem){
  .wcx nav form{flex:1 1 8rem}.wcx nav button{width:100%}
  .wcx details{padding:.45rem}.wcx .status{align-items:start;gap:.6rem}
}
@media(forced-colors:active){.wcx button:focus-visible{outline-color:Highlight}.wcx button{border:1px solid ButtonText}}
`;
export function protectDraft(){
    const dirty=new Set();
    function warn(event){
      if(dirty.size){event.preventDefault();event.returnValue=true;}
    }
    function mark(event){
      const form=event.target.closest('form.draft');
      if(!form)return;
      dirty.add(form);
      window.addEventListener('beforeunload',warn);
    }
    document.addEventListener('input',mark);
    document.addEventListener('submit',event=>{
      const form=event.target;
      if([...dirty].some(other=>form!==other)&&!window.confirm('Descartar as alterações que ainda não foram salvas?')){
        event.preventDefault();
        return;
      }
      window.removeEventListener('beforeunload',warn);
      if(form.matches('.draft')){
        form.setAttribute('aria-busy','true');
        form.addEventListener('submit',e=>e.preventDefault(),{once:true});
      }
    });
  }
const guard=nonce=>'<script nonce="'+html(nonce)+'">('+protectDraft.toString()+')()</script>';

const input=(key,value,required=false)=>{
  const name='name="'+key+'"'+(required?' required':'')+' maxlength="'+(key==='title'?300:12000)+'"';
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

export async function mountCardHost(lab,{agents}={}){
  const service=await installCardPerspectives(lab,{},agents);
  async function handle({form,post,token}){
    const {op,id,view='overview',stamp,mode='board'}=Object.fromEntries(form);
    if(!Object.hasOwn(tabs,view)||!['board','list'].includes(mode))throw Error('invalid-view');
    for(const key of new Set(form.keys())){
      if(form.getAll(key).length>1&&!(op==='compare'&&key==='expanded'))throw Error('duplicate-control');
    }
    const wrap=(content,subject='',tab=view,style='')=>{
      if(style==='draft'&&!lab.state.writable){
        content='<fieldset disabled><legend>Somente leitura</legend>'+content+'</fieldset>';
      }
      return '<form method="post" class="'+style+'">'+hidden('token',token)+hidden('id',subject)+hidden('view',tab)+
        hidden('mode',mode)+content+'</form>';
    };
    let selected=id,notice='';
    if(post){
      if(op==='compare'){
        const {family,left,right,execution,action}=Object.fromEntries(form);
        const data=await service.compare(id,{family,left,right,execution:action==='run'?execution:null});
        return wrap('<button name="op" value="open">Voltar ao histórico</button>',id,'audit')+
          '<form method="post">'+hidden('token',token)+hidden('id',id)+hidden('view','audit')+
          hidden('op','compare')+comparisonPanel(data,form,html,hidden)+'</form>';
      }
      if(op==='suggest'){
        if(!service.authors||!lab.state.writable)throw Error('card-forbidden');
        const card=await service.read(id);
        return refinementRequests({authors:service.authors,card,form,wrap,hidden,html,names});
      }
      if(['accept-patch','decline-patch','business-contract'].includes(op)){
        if(!service.authors)throw Error('card-forbidden');
        notice=await authorDecision(service.authors,id,op,form);
      }else if(op==='create'){
        selected=await service.create({title:form.get('title'),description:form.get('description')});
        notice='Card criado.';
      }else if(op==='move'){
        await service.edit(id,stamp,'move',form.get('target'));
        notice='Card movido.';
      }else if(['base','management','development','review'].includes(op)){
        const patch=Object.fromEntries([...form].filter(([key])=>!['token','op','id','view','stamp','mode'].includes(key)));
        if(op==='review'&&Object.keys(patch).length)throw Error('invalid-field');
        await service.edit(id,stamp,op,op==='review'?true:patch);
        notice=op==='review'?'Aceite confirmado.':'Alterações salvas.';
      }else if(op!=='open')throw Error('invalid-operation');
    }
    const open=(subject,title,tab='overview')=>wrap('<button name="op" value="open">'+html(title)+'</button>',subject,tab);
    const switchMode=(next,caption)=>'<form method="post">'+hidden('token',token)+hidden('mode',next)+
      '<button name="op" value="open"'+(mode===next?' aria-current="page"':'')+'>'+caption+'</button></form>';
    const board=await service.list();
    const byId=new Map(board.map(row=>[row.id,row]));
    const visible=lab.selection.members.every(member=>byId.has(member));
    if(!selected){
      const thumbnail=card=>wrap('<button class="thumbnail" name="op" value="open"><span>#'+html(card.number)+
        '</span><strong>'+html(card.title)+'</strong>'+
        [mode==='list'?service.columns.get(card.list):null,card.owner?'Responsável · '+card.owner:null,
          card.priority,card.blocked?'Bloqueado':null,card.running?'Em execução':null,card.completed?'Concluído':null]
          .filter(Boolean).map(value=>'<small>'+html(value)+'</small>').join('')+'</button>',card.id,'overview');
      const column=([key,title])=>{
        const rows=board.filter(card=>card.list===key);
        return '<section class="lane"><h3>'+title+' <small>'+rows.length+'</small></h3>'+
          (rows.map(thumbnail).join('')||'<p>Sem Cards</p>')+'</section>';
      };
      return '<nav aria-label="Exibição dos Cards">'+switchMode('board','Quadro')+switchMode('list','Lista')+
        '<a href="'+featurePath+'">Jornadas</a></nav><details class="new"><summary>Criar Card</summary>'+
        wrap(input('title','',true)+input('description','',true)+'<button name="op" value="create">Criar Card</button>','','overview','draft')+
        '</details><h2>Cards</h2>'+(mode==='list'?'<section aria-label="Lista de Cards">'+(board.map(thumbnail).join('')||'<p>Sem Cards</p>')+'</section>':
          '<div class="lanes">'+[...service.columns].map(column).join('')+'</div>');
    }
    if(!byId.has(selected))throw Error('card-forbidden');
    const card=await service.read(selected);
    const {refinement,execution,business}=card;
    const action=(op,content,caption)=>wrap(hidden('stamp',card.stamp)+content+
      '<button name="op" value="'+op+'">'+caption+'</button>',selected,view,'draft');
    const links=rows=>rows.map(link=>open(link.id,link.title+(link.current?'':' · revisar vínculo'))).join('');
    const currentList=service.columns.get(card.kanban.list);
    const setup=byId.get(selected);
    const indicators=[setup.owner?'Responsável · '+setup.owner:null,setup.priority,setup.blocked?'Verificar dependências':null].filter(Boolean);
    const status=wrap('<button name="op" value="open">Voltar aos Cards</button>')+
      '<header><small>#'+html(card.number)+' · v'+card.revision+'</small><h2>'+html(business.title)+'</h2>'+
      '<p role="status" aria-live="polite">'+notice+'</p><dl class="status">'+
      '<div><dt>Quadro</dt><dd>'+html(currentList)+(card.kanban.completed?' · Concluído':'')+'</dd></div>'+
      '<div><dt>Refinamento</dt><dd>'+html(stages[refinement.stage])+'</dd></div>'+
      '<div><dt>Execução</dt><dd>'+html(phases[execution.status])+'</dd></div></dl></header>';
    const nav='<nav aria-label="Perspectivas do Card">'+Object.entries(tabs).map(([key,label])=>wrap(
      '<button name="op" value="open"'+(key===view?' aria-current="page"':'')+'>'+label+'</button>',selected,key)).join('')+'</nav>';
    let panel='';
    if(view==='overview'){
      const step=refinement.missing[0];
      const next=step?'Revisar '+(names[step.split('.').at(-1)]??'vínculos'):
        refinement.stage==='acceptance'?'Conferir aceite':execution.current?'Consultar validações':'Revisar a demanda';
      const target=step?.startsWith('development.')?'development':
        !step&&refinement.stage!=='acceptance'&&execution.current?'execution':'business';
      panel=(indicators.length?'<p>'+indicators.map(html).join(' · ')+'</p>':'')+'<section><h3>Contexto</h3><p class="context">'+html(business.description)+'</p>'+
        (business.objective?'<h3>Objetivo</h3><p>'+html(business.objective)+'</p>':'')+
        '<h3>Próximo passo</h3>'+open(selected,next,target)+'</section>'+
        '<details><summary>Editar título e contexto</summary>'+action('base',input('title',business.title,true)+
          input('description',business.description,true),'Salvar demanda')+'</details>'+
        wrap(hidden('stamp',card.stamp)+'<label>Mover para<select name="target"'+(lab.state.writable?'':' disabled')+'>'+[...service.columns].map(([key,title])=>
          '<option value="'+key+'"'+(key===card.kanban.list?' selected':'')+'>'+title+'</option>').join('')+
          '</select></label><button name="op" value="move"'+(lab.state.writable?'':' disabled')+'>Mover Card</button>',selected)+
        '<details><summary>Identidade e origem</summary><code>'+html(card.code)+'</code><code>'+html(card.id)+'</code></details>';
    }else if(view==='business'||view==='development'){
      const facet=view==='business'?'management':'development',data=card[view];
      const sections=fields[facet].map(key=>{
        const value=data[key]??refinement[key];
        if(value!=null&&typeof value!=='string')return '<p>'+names[key]+' · '+html(JSON.stringify(value))+'</p>';
        return input(key,value,refinement.missing.includes(facet+'.'+key));
      }).join('');
      if(view==='business')panel=action('base',input('title',business.title,true)+input('description',business.description,true),'Salvar demanda');
      panel+=items(refinement.missing.map(key=>'Revisar · '+html(names[key.split('.').at(-1)])))+links(data.links)+'<details'+(view==='development'||refinement.complexity==='complex'?' open':'')+'><summary>'+
        tabs[view]+'</summary>'+action(facet,sections,'Salvar '+tabs[view])+'</details>';
      if(refinement.stage==='acceptance')panel+=action('review','','Confirmar aceite');
      if(view==='development'&&data.diff)panel+=items(data.diff.map(change=>html(change.status)+' · '+html(change.path)));
    }else if(view==='execution'){
      panel=evidence(execution.current)||'<p>Sem tentativa vigente. Consulte o histórico.</p>';
      if(execution.current)panel+=open(selected,'Conferir evidências e alterações','audit');
    }
    else{
      const choices=[['base','Demanda'],['management','Negócio'],['development','Desenvolvimento']]
        .filter(([family])=>card.audit.history.some(row=>row.facet===family));
      panel=wrap('<label>Comparar histórico<select name="family">'+choices.map(([key,label])=>
        '<option value="'+key+'">'+label+'</option>').join('')+'</select></label>'+
        '<button name="op" value="compare">Comparar versões</button>',selected)+audit(card.audit);
    }
    if(service.authors){
      if(view==='audit')panel+=authorTrail(card.audit.authorship,html,names);
      if(lab.state.writable&&['overview','business','development'].includes(view))panel+=actionMenu({card,view,wrap,html,hidden,
        profiles:await agents.authorProfiles()});
    }
    if(visible&&lab.selection.members.includes(selected)&&['overview','development','execution'].includes(view)){
      const feature=await service.journey(selected);
      if(feature){
        const others=feature.related.filter(row=>row.id!==selected);
        const receipt=feature.delivery;
        const context=feature.goal?'Versão '+feature.version:'Prévia';
        const journeyStatus={draft:'Preparar equipe e escopo',ready:'Aprovada',running:'Em andamento',
          verified:'Verificada',incomplete:'Incompleta','needs-review':'Revisar contexto','stale-proof':'Revalidar evidência'};
        const deliveryLabel=receipt?.published?'Publicada':receipt?.candidate?'Candidata DEV':'Preparação DEV';
        const release=receipt?'<p>'+deliveryLabel+' · '+html(receipt.tag??'Aguardando tag')+'</p>'+
          (receipt.branch?'<code>'+html(receipt.branch)+'</code>':''):
          '<p>Versão candidata pendente.</p>';
        panel+='<section class="journey"><h3>Jornada · '+html(feature.title)+'</h3>'+
          '<p>'+context+' · '+html(journeyStatus[feature.status]??'Revisar jornada')+' · '+feature.progress+' de '+feature.related.length+' Cards com evidência vigente</p>'+
          '<details><summary>Cards relacionados e entrega</summary>'+others.map(row=>open(row.id,
            (row.primary?'Principal · ':'')+row.title)).join('')+release+
          '<a href="'+featurePath+'">Abrir jornada e critérios</a></details></section>';
        if(agents&&lab.selection.members.every(key=>!lab.state.deny.has(key)))panel+='<details><summary>Equipe e revisão de design</summary>'+await agents.chips(lab.selection)+
          '<p>A biblioteca permite escolher por tags e consultar a proposta antes de confirmar.</p></details>';
      }
    }
    if(!lab.state.allow||lab.state.deny.has(selected))throw Error('card-forbidden');
    const permissions=lab.state.writable?'':'<p role="status">Somente leitura</p>';
    return status+nav+permissions+panel;
  }
  async function render(request){
    try{
      const content=await handle(request);
      return {content:'<section class="wcx" aria-label="Cards do quadro">'+content+'</section>'+guard(request.nonce)};
    }catch(error){
      if(['intent-required','business-acceptance-required','incomplete-business','invalid-author-fields',
        'explicit-approval-required','explicit-acceptance-required','author-limit','unknown-author-action','restricted-author-context',
        'invalid-author-output','ineligible-author','author-scope-drift','incomplete-author-context','design-evidence-required',
        'missing-author-draft','author-input-budget','author-output-budget','insufficient-author-budget','stale-author-policy','unauthorized-author-profile']
        .includes(error.message)){
        const reason=error.message==='business-acceptance-required'?'Confirme os requisitos de negócio antes da especificação.':
          error.message==='design-evidence-required'?'Descreva um problema observável de interação para a revisão de design.':
          error.message.includes('budget')||error.message==='author-limit'?'Reduza o contexto ou confira o limite da sessão.':
          'A proposta precisa de revisão. Confira a versão, os campos selecionados e as permissões da equipe.';
        return {status:409,content:'<section class="wcx"><h2 role="alert">'+reason+'</h2>'+
          '<a href="'+cardPath+'">Voltar aos Cards</a></section>'};
      }
      if(!['stale-card','invalid-demand','invalid-value','invalid-field','invalid-list'].includes(error.message))throw error;
      const stale=error.message==='stale-card';
      const draft=[...request.form].map(([key,value])=>[key.replace(/^value\./,''),value])
        .filter(([key])=>Object.hasOwn(names,key));
      return {status:409,content:'<section class="wcx"><h2 role="alert">'+(stale?'O Card mudou. Revise a versão atual.':
        'Revise os campos antes de salvar.')+'</h2><p>Rascunho para copiar</p>'+draft.map(([key,value])=>
        '<label>'+html(names[key])+'<textarea readonly>'+html(value)+'</textarea></label>').join('')+
        '<a href="'+cardPath+'">Voltar aos Cards</a></section>'};
    }
  }
  return {path:cardPath,service,render,style};
}

export const cardPreview=({team=false}={})=>featurePreview({mountCards:mountCardHost,mountAgents:team?agentPanel:null});
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const demo=await cardPreview({team:true});
  console.log('Workspace DEV · '+demo.origin+'/workspace');
  console.log('Código local para esta sessão · '+demo.access);
  process.once('SIGINT',demo.close);
  process.once('SIGTERM',demo.close);
}
