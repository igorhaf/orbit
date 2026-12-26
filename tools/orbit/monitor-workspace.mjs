import {fileURLToPath} from 'node:url';
import {digest} from './ucs-contract.mjs';
import {check} from './feature-plan.mjs';
import {featurePreview,featurePath} from './feature-workspace.mjs';
import {atlasPanel,atlasPath,diagram,styles} from './atlas-workspace.mjs';
import {currentSource,plannedTargets} from './project-atlas.mjs';
import {atlasReader} from './atlas-evidence.mjs';
import {executionFeed} from './architecture-console.mjs';
import {traceMap,exportViews} from './console-diagrams.mjs';
import {rehearse} from './evolution-laboratory.mjs';

export const monitorPath='/workspace/arquitetura/monitor';
const escape=value=>String(value??'desconhecido').replace(/[&<>"']/g,ch=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[ch]);
const fmt=(value,unit='')=>value==null?'sem medição':escape(value)+unit;
const stamp=value=>new Date(value).toISOString();
const hidden=(key,value)=>'<input type="hidden" name="'+key+'" value="'+escape(value)+'">';
const button=(name,value,label)=>'<button name="'+name+'" value="'+escape(value)+'">'+escape(label)+'</button>';
const panel=(title,body)=>'<section><h2>'+escape(title)+'</h2>'+body+'</section>';
const options=(name,title,values,value,blank='Todos')=>'<label>'+title+'<select name="'+name+'">'+
  (blank===null?'':'<option value="">'+blank+'</option>')+values.map(row=>'<option value="'+escape(row[0])+'"'+
    (row[0]===value?' selected':'')+'>'+escape(row[1])+'</option>').join('')+'</select></label>';
const values=(rows,field)=>[...new Set(rows.map(item=>item[field]).filter(Boolean))].map(id=>[id,id]);
const short=code=>code?.slice(0,10);
const pairs=rows=>'<dl>'+rows.map(([key,value])=>'<dt>'+escape(key)+'</dt><dd>'+escape(value)+'</dd>').join('')+'</dl>';
const raw=(key,value)=>'<details><summary>'+escape(key)+'</summary><pre>'+escape(JSON.stringify(value,null,2))+'</pre></details>';
function page(body,live=false){
  return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    (live?'<meta http-equiv="refresh" content="4">':'')+
    '<title>Execuções · Orbita</title><style>'+styles+`
body{max-width:none;overflow-wrap:anywhere;background:#f2f6f8}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(235px,100%),1fr))}
main{min-width:0;max-width:100%}pre,dd,code{min-width:0;max-width:100%;overflow-wrap:anywhere;word-break:break-word}
small,nav,nav>*,.pan,select,button,li{max-width:100%;min-width:0}table{table-layout:fixed}nav{gap:9px}code{display:block;overflow-wrap:anywhere}.pan{overscroll-behavior:contain}
.row{margin:10px 0}.track{padding:4px 0 4px 16px;border-left:3px solid #afc5c5}.seen{border-color:#16746d}
.chip{background:#dff4ec;padding:.4rem .6rem;border-radius:.5rem;color:#15594e}.warn{background:#fce8d8;color:#713415}
tr,td,th{padding:.5rem;text-align:left;border-bottom:1px solid #bcd2d4;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse}
td code{max-width:28ch}button.selected{background:#d4eae5}p{max-width:86ch}
@media(max-width:680px){table,tr,td,tbody,th{display:block}thead{display:none}td:before{content:attr(data-label);display:block;color:#1f6660}td{border:0;padding:4px}tr{margin-bottom:16px}nav{overflow:auto}button{min-height:42px}section{padding:11px}}
`+'</style><header><nav><a href="'+featurePath+'">Jornadas</a><a href="'+atlasPath+
    '">Atlas do projeto</a></nav><span>Laboratório DEV · sessão isolada</span></header><main><h1>Monitor de execuções</h1>'+body+'</main></html>';
}

function reconciliation(row){
  const gate=row.gate;
  const head=['Parte','Ação','Motivo','Dependências','Versão e referência','Prova'];
  const items=gate.components.map(part=>{
    const cells=[part.id,part.action==='reuse'?'Reutilizado':'Revalidado',part.causes.join(' · ')||'sem invalidação',
      part.dependencies.join(' · ')||'sem dependências',part.version+' · '+part.tag+' · '+part.commit,part.proof];
    return '<tr>'+cells.map((value,i)=>'<td data-label="'+head[i]+'">'+escape(value)+'</td>').join('')+'</tr>';
  });
  return '<article class="grg"><h3>'+escape(gate.stage)+' · '+escape(gate.gate)+'</h3>'+
    (gate.calls===0&&gate.tokens===0?'<p class="chip">Zero inferência externa observada somente na janela síncrona monitorada do GRG.</p>':'')+
    '<p>Composição DEV · '+gate.revalidated.length+' revalidados · '+gate.reused.length+' reutilizados</p>'+
    '<p>Janela acumulada de G12 até '+stamp(gate.at)+' · '+fmt(gate.elapsed,' ms')+' · CPU '+fmt(gate.cpuMicros,' µs')+
    ' · requisições '+fmt(gate.calls)+' · tokens '+fmt(gate.tokens)+'</p><small>'+escape(gate.source)+'</small>'+
    pairs([['Origem DEV',gate.parent],['Candidata',gate.tagged],['Baseline',gate.baseline],['Prova da matriz',gate.matrix],
      ['Recibo',gate.reference],['Gate',gate.approval]])+
    '<table><thead><tr>'+head.map(label=>'<th>'+label+'</th>').join('')+'</tr></thead><tbody>'+items.join('')+'</tbody></table></article>';
}
function metricPanel(summary){
  return summary.map(row=>'<article><strong>'+escape(row.project)+' · '+escape(row.stage)+' · '+escape(row.agent)+'</strong>'+
    pairs([['Card',row.card],['Ocorrências',row.count],['Duração entre recibos',fmt(row.wallMs,' ms')],
      ['Falhas induzidas e recuperadas',row.failures],['Retries medidos',row.retries],['Entradas de contexto reutilizadas',row.hit],
      ['Determinísticas',row.deterministic],['Inferências identificadas',row.inference||'sem medição'],
      ['Modo ausente',row.unknown],['Modelo',row.model],['Provedor',row.provider],
      ['Tokens medidos',fmt(row.tokens)],['Tokens estimados',fmt(row.forecast)],['Custo observado',fmt(row.cost)],
      ['Cota restante',fmt(row.quota)],['Economia',fmt(row.avoided)]])+'</article>').join('');
}

const relevant=[
  ['control api_supervisor core workspace forge','Saúde, disponibilidade, latência, limites e ocorrências'],
  ['git candidate global_gate validation','Versão e branch, entradas, decisões, escopo e evidência de teste'],
  ['workspace_cards cards core_events evr','Card, revisão, evento causal, projeção e repetição'],
  ['pcr ce cc memory lexical context_retention','Referências de contexto, material recuperado, reutilização e invalidação'],
  ['catalog_dev agent_registry arp registered_collaboration','Capacidades, seleção autorizada, sequência e continuidade'],
  ['router budget compactor agent_authorization','Política, autorização, modelo, fornecedor, esforço e quota'],
  ['orchestrator gate tests_evidence acceptance','Checkpoint, tentativa, validação e aprovação'],
  ['oke reconciliation atlas architecture knowledge_records','Versão do registro, procedência, fatos e dependências'],
  ['oam metrics telemetry monitored_components','Origem, recebimento, perda, atraso e retenção']
];
const markers=node=>relevant.find(([ids])=>ids.split(' ').includes(node.id))?.[1]??
  [...new Set([node.title,...node.inputs,...node.outputs])].join(' · ');

function timeline(items,focus){
  const rows=items.map(row=>'<li class="track '+(row.node===focus?'seen':'')+'"><nav>'+
    button('step',row.sequence,row.sequence+' · '+row.phase)+button('open',row.node,row.node)+
    '<span class="chip '+(row.status==='restored'?'warn':'')+'">'+escape(row.status)+'</span></nav>'+
    escape(row.message)+(row.cause?' · '+escape(row.cause):'')+
    '<small> '+stamp(row.at)+' · '+row.durationMs+' ms · '+escape(row.tool)+'</small></li>').join('');
  return panel('Linha do tempo','<ol>'+rows+'</ol>');
}
function checkpoint(row){
  if(!row)return '';
  return panel('Recibo '+row.sequence+' · '+row.phase,'<p>'+escape(row.message)+'</p>'+
    pairs([['Execução',row.execution],['Card',row.card+' · r'+row.revision],['Projeto',row.project],['Autor',row.actor],
      ['Ambiente e versão',row.stage+' · '+row.version],['Escopo',row.scope],['Quadro de origem',row.workspace],
      ['Operação',row.tool],['Tentativa',row.attempt],['Evento',row.eventId],['Recebido',stamp(row.received)],
      ['Anterior',row.previous],['Entrada referenciada',row.input],['Saída referenciada',row.output],
      ['Sequência ou quantidade',row.count],['Estado',row.status],['Duração entre checkpoints',row.durationMs+' ms'],
      ['Esforço',row.effort],['Escalonamento',row.escalation],['Prova encadeada',row.hash]])+
      raw('Amostra de recursos do processo',row.counters)+
      '<details><summary>Log autorizado</summary><pre>'+escape([row.source,row.tool,row.message,row.cause].filter(Boolean).join('\n'))+'</pre></details>');
}

function changes(run,baseline){
  if(!baseline)return '';
  const phases=new Map();
  for(const item of baseline.events){
    if(!phases.has(item.phase))phases.set(item.phase,[]);
    phases.get(item.phase).push(item);
  }
  const delta=run.events.map(row=>{
    const prev=phases.get(row.phase)?.shift();
    return '<p>'+button('step',row.sequence,row.phase)+' '+(prev?short(prev.version)+' → '+short(row.version)+' · '+
      (row.durationMs-prev.durationMs).toFixed(3)+' ms · '+(row.output===prev.output?'mesma saída':'saída alterada'):'nova etapa')+'</p>';
  }).join('');
  return panel('Comparação por fase',escape(baseline.id)+' → '+escape(run.id)+delta);
}

function mapPanel(view,model,run,zoom){
  const {index,focus,paths,elements,edges,edgesShown,transitions}=model;
  const tagged=new Map(index);
  for(const item of elements){
    const row=index.get(item.id);
    tagged.set(item.id,{...row,runtime:item.trace.length?'DEV · '+item.trace.length+' eventos':'sem leitura'});
  }
  const open=id=>button('open',id,index.get(id).label);
  const legend=edgesShown.map(row=>'<p>'+open(row.from)+' → '+escape(row.relation)+' → '+open(row.to)+
    (row.seen?' <span class="chip">Percorrido</span>':'')+'</p>').join('');
  const route=transitions.map(link=>'<li>'+open(link.from)+' → '+open(link.to)+' · '+button('step',link.at,link.phase)+'</li>').join('');
  const area=options('area','Diagrama',model.views.map((row,i)=>[row.id,(i+1)+' · '+row.title]),model.view.id,null);
  const neighbor=view.edges.filter(link=>link.from===focus.id||link.to===focus.id);
  const relation=neighbor.slice(0,12).map(edge=>'<p>'+open(edge.from)+' → '+escape(edge.kind)+' → '+open(edge.to)+'</p>').join('');
  return panel('Fluxo de arquitetura','<nav>'+area+button('map','view','Exibir mapa')+
    button('zoom',zoom-20,'−')+' '+zoom+'% '+button('zoom',zoom+20,'+')+'</nav>'+
    '<p>As setas orientam a leitura. Os recibos destacam as operações registradas na linha do tempo.</p>'+
    diagram(paths.slice(0,12),tagged,edges,zoom)+'<p class="muted">'+escape(model.view.title)+'</p>'+
    '<details><summary>Relações e responsabilidades</summary>'+legend+'</details>'+
    (route?'<details open><summary>Sequência da execução</summary><ol>'+route+'</ol></details>':'')+
    '<article id="focus"><small>'+escape(focus.id)+' · '+escape(focus.definition)+' · '+escape(focus.status)+'</small>'+
    '<h3>'+escape(focus.title)+'</h3><p>'+escape(focus.relation)+'</p>'+
    pairs([['Origem',focus.source],['Responsabilidade',focus.authority],['Versão da fonte',focus.tag??focus.commit],
      ['Entradas',focus.inputs.join(' · ')],['Saídas',focus.outputs.join(' · ')],
      ['Sinais esperados',markers(focus)],['Referência',focus.proof],['Contrato',focus.contract]])+
    '<nav>'+focus.trace.map(n=>button('step',n,'Recibo '+n)).join('')+'</nav>'+
    raw('Políticas, fontes e instrumentação',{policies:focus.policy,instrumentation:focus.telemetry,refs:focus.references})+
    '<details><summary>Relações diretas · '+neighbor.length+'</summary>'+relation+'</details></article>');
}
const common=(model,run)=>({format:'orbit.oam-views/1',source:'DEV · laboratório local',execution:run?.id??null,
  at:run?.last??null,section:model.view.id,nodes:model.elements,edges:model.edgesShown,trace:model.transitions});
export function monitorPanel({feed,view,active,commandHost=null,measurements=()=>[],canCollect}){
  const initial='oam-15';
  async function render({form,post,token}){
    for(const name of form.keys())check(form.getAll(name).length===1,'duplicate-field');
    check(canCollect(),'monitor-forbidden');
    const val=name=>form.get(name)??'';
    const entries=feed.list().reverse();
    const chosen=val('run')||entries[0]?.id;
    const get=(id,action,until=0)=>feed.read(id,{action,until});
    const until=Number(val('step')||val('cursor')||0);
    const exporting=form.has('export');
    const area=val('area')||initial;
    const changed=val('prior')!==chosen;
    let focus=val('open')||val('node')||'global_gate';
    const zoom=Math.min(180,Math.max(60,Number(val('zoom')||val('scale'))||100));
    check(!post||form.get('token')===token,'monitor-forbidden');
    if(post&&form.has('tail')){
      const stream=feed.read(chosen,{after:Number(val('after')),previous:val('previous')||null});
      return {stream};
    }
    const run=chosen?get(chosen,exporting?'export':'read',changed?0:until):null;
    const events=run?.events??[];
    if(form.has('step')&&events.length)focus=events.at(-1).node;
    const model=traceMap(view,run,area,focus);
    if(exporting){
      check(post&&['json','md'].includes(val('export')),'invalid-format');
      if(val('export')==='md')return {download:exportViews(view,run),extension:'md',type:'text/markdown'};
      const payload={...common(model,run),version:view.source.commit,registry:view.id,events};
      return {download:JSON.stringify({...payload,receipt:digest(payload)},null,2)+'\n',type:'application/json',extension:'json'};
    }
    const whileLive=!post&&(!run||run.live)&&active();
    const tokenField=hidden('token',token);
    const top='<small>Mapa de referência · '+escape(view.source.commit)+' · '+view.nodes.length+' nós · '+
      view.views.length+' vistas preservadas e 15 recortes OAM</small>'+
      '<p>O ensaio executa operações locais sobre uma cópia descartável. Homologação e réplica são destinos privados do ensaio.</p>';
    const actions='<nav>'+button('update','current','Atualizar')+button('export','md','Baixar diagramas')+
      button('export','json','Exportar JSON')+'<a href="'+atlasPath+'">Abrir no Atlas</a></nav>';
    const rollup=run?panel('Pipeline','<p role="status"><strong>'+escape(run.health)+'</strong> · último recebimento '+
      stamp(run.last)+' · idade '+fmt(run.lagMs,' ms')+' · cursor '+run.cursor+'/'+run.head+'</p>'+
      '<p>Origem · ensaio DEV com checkpoints e diário G12 · perda detectada '+run.errors+
      ' · retenção local durante esta sessão, até seis execuções e uma hora.</p>'+(run.failure?
        '<p role="alert">Falha de telemetria. Histórico parcial. Estado final desconhecido.</p>':'')+
      '<small>Hash da janela · '+escape(run.previous)+'</small>'):'<p role="status">'+
      (active()?'Aguardando o primeiro recibo do ensaio local.':'Sem execução disponível. Fluxo desconhecido.')+'</p>';
    const search=form.has('clear')?'':val('q').trim().toLowerCase();
    check(search.length<=120,'invalid-search');
    const matches=run?events.filter(item=>[item.node,item.phase,item.message,item.status,item.tool,item.version,item.execution,item.card,
      item.attempt,item.actor,item.provider,item.model].join(' ').toLowerCase().includes(search)&&
      ['stage','project','actor','model','provider','card','status','version'].every(field=>form.has('clear')||!val(field)||val(field)===item[field])):[];
    const choose=key=>options(key,({stage:'Ambiente',project:'Projeto',actor:'Agente',model:'Modelo',provider:'Fornecedor',
      card:'Card',status:'Estado',version:'Versão'})[key],values(events,key),val(key));
    const opts=entries.map(item=>[item.id,short(item.id)+' · '+item.project+' · '+short(item.card)+' · '+stamp(item.last)]);
    const selectors=!run?'':options('run','Execução',opts,chosen,null)+options('baseline','Comparar com',opts,val('baseline'),'Sem comparação')+
      options('cursor','Reprodução',events.length===run?.head?events.map(row=>[String(row.sequence),
        row.sequence+' · '+row.phase]):get(chosen,'read').events.map(row=>[String(row.sequence),row.sequence+' · '+row.phase]),String(until),'Até o final');
    let motor='',controls='',baseline=null;
    if(run){
      const first=events[0],last=events.at(-1);
      if(val('baseline')){
        baseline=get(val('baseline'),'compare');
        check(baseline.events[0]?.scope===first.scope&&baseline.events[0]?.project===first.project&&
          baseline.events[0]?.workspace===first.workspace,'comparison-forbidden');
      }
      const marked=form.has('step')?last:matches.filter(row=>row.node===focus).at(-1)??matches.at(-1);
      const totals=events.filter(row=>row.gate);
      const profile=await measurements({execution:first.execution,card:first.card,project:first.project,revision:first.revision});
      if(post&&form.has('control')){
        const current=get(chosen,'control');
        check(commandHost&&current.events.at(-1)?.status!=='completed'&&['cancel','resume'].includes(val('control'))&&current.previous===val('proof')&&
          current.cursor===run.cursor&&current.health!=='atrasado'&&!current.failure,'control-forbidden');
        await commandHost.route({operation:val('control'),execution:chosen,card:first.card,project:first.project,
          revision:first.revision,expected:current.previous,attempt:last.attempt});
        return {page:page('<p role="status">Comando entregue ao executor autorizado.</p><a href="'+monitorPath+'">Consultar recibo</a>')};
      }
      const permissions=commandHost&&last.status!=='completed'&&!run.failure&&run.cursor===run.head?await commandHost.permitted({execution:chosen,card:first.card,proof:run.previous}):[];
      controls=hidden('proof',run.previous)+permissions.filter(id=>['resume','cancel'].includes(id)).map(id=>
        button('control',id,id==='cancel'?'Cancelar execução':'Retomar execução')).join('');
      const metrics=metricPanel(run.summary);
      const info=pairs([['Execução',chosen],['Card',first.card],['Projeto',first.project],['Referência inicial',first.version],
        ['Versão observada',last.version],['Fase',last.phase],['Etapas registradas',events.length],['Entrada de contexto',
          events.find(item=>item.phase==='context-resolved')?.output],['Critério local','T36'],['Modelo real',last.model],
        ['Politica de observação','Coletor DEV privado. Janela limitada à sessão do revisor.']]);
      motor=panel('Console do Card',info+'<nav>'+controls+
        button('step',Math.max(1,run.cursor-1),'Anterior')+button('step',Math.min(run.head,run.cursor+1),'Seguinte')+
        button('step',0,'Mais recente')+'</nav><p>'+escape(last.message)+'</p>'+
        '<p>Latências entre recibos do processo. Limites e chamadas a modelos externos dependem de contadores autorizados.</p>')+
        changes(run,baseline)+timeline(matches,focus)+checkpoint(marked)+
        panel('Consumo por escopo',metrics+'<p>Custo e tokens de inferência exigem medição própria. Os contadores GRG cobrem uma janela síncrona.</p>'+
          (profile.length?raw('Tentativas autorizadas do EPR',profile):'<small>Sem leitura EPR vinculada à sessão</small>'))+
        panel('Reconciliação global',totals.map(reconciliation).join('')||'<p>Sem prova GRG nesta janela.</p>');
      get(run.id,'read');
      if(run.health!=='registrado'&&run.health!=='coletando'){
        motor='<p role="alert">Telemetria '+escape(run.health)+'. Os valores abaixo pertencem ao histórico.</p>'+motor;
      }
    }
    const selectRun=entries.length?selectors+['project','stage','actor','model','provider','card','status','version'].map(choose).join(''):'';
    const formHeader=tokenField+hidden('scale',zoom)+hidden('prior',chosen??'')+hidden('node',model.focus.id);
    const controlsRow='<div class="grid">'+selectRun+
      '<label>Fase, ferramenta ou referência<input name="q" maxlength="120" value="'+escape(search)+'"></label></div>'+
      '<nav>'+button('filter','apply','Consultar')+button('clear','yes','Limpar filtros')+'</nav>';
    return {page:page('<form method="post" action="'+monitorPath+'">'+formHeader+top+rollup+actions+
      (entries.length?panel('Execução e janela',controlsRow):'')+mapPanel(view,model,run,zoom)+motor+'</form>',whileLive)};
  }
  return {path:monitorPath,render};
}

export function atlasSignals(feed){
  return view=>{
    const latest=feed.list().at(-1);
    const readings=new Map();
    if(!latest||view.stage!=='dev')return readings;
    const run=feed.read(latest.id);
    for(const event of run.events){
      const item=view.nodes.find(row=>row.id===event.node);
      if(!item)continue;
      const gate=event.gate;
      const detail=gate?' · '+gate.revalidated.length+' revalidados · '+gate.reused.length+
        ' reutilizados · '+fmt(gate.elapsed,' ms')+' · '+fmt(gate.tokens)+' tokens · candidata '+gate.tagged+
        ' · baseline '+gate.baseline+' · referência '+gate.reference:'';
      readings.set(item.id,{runtime:'ensaio · '+run.health,signal:'Ensaio DEV · '+run.id+' · '+event.phase+' · '+stamp(event.at)+
        ' · '+run.health+' · '+event.output+detail});
    }
    return readings;
  };
}
export async function monitorPreview({launch=true,configure=null,control=null,measurements=()=>[]}={}){
  const host=await featurePreview({
    mountAtlas:async(t,lab)=>{
      const actor='local-reviewer',acl=digest([actor,lab.scope]);
      const reader=atlasReader({scope:{project:lab.scope.projectId,board:lab.scope.boardId,acl},actor,
        allow:()=>lab.state.allow,permitted:view=>view.stage==='dev',targets:plannedTargets(),
        readBinding:({node})=>({source:node.origin?.path??null,tests:node.evidence}),verify:()=>false});
      const view=await reader.store({stage:'dev',revision:currentSource()});
      const audience={actor,acl};
      const feed=executionFeed({audience,allow:({actor:owner,operation})=>{
        if(!lab.state.allow||owner!==actor)return false;
        if(operation==='control')return Boolean(control)&&lab.state.writable;
        return operation!=='export'||lab.state.writable;
      }});
      if(configure)await configure({feed,view,reader,lab});
      return {...atlasPanel(reader,view.id,atlasSignals(feed)),feed,view,reader};
    },
    mountMonitor:async(t,lab,atlas)=>{
      const {view,feed}=atlas;
      let active=launch;
      const close=()=>{active=false;};
      const done=launch?rehearse({monitor:feed.monitor}).then(report=>{
        if(report.ok!==true||report.operationalAuthority!==false||report.promotionAuthorized!==false)throw Error('unsafe-lab');
        return {ok:true,card:report.workspace.cardId,commit:report.candidate.commit,reconciliation:report.reconciliation,
          phase:report.execution.phase,next:report.next.manifest,context:report.execution.reusedContext};
      }).catch(error=>{
        feed.interrupt();
        throw error;
      }).finally(close):Promise.resolve(null);
      // Keep a failed background check observable, and drain before cleanup.
      done.catch(()=>{});
      t.after(()=>done.catch(()=>{}));
      return {...monitorPanel({feed,view,active:()=>active,commandHost:control,measurements,canCollect:()=>lab.state.allow}),done,feed,view};
    }
  });
  return host;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const demo=await monitorPreview();
  console.log('Workspace DEV · '+demo.origin+'/workspace');
  console.log('Código local para esta sessão · '+demo.access);
  process.once('SIGINT',demo.close);
  process.once('SIGTERM',demo.close);
}
