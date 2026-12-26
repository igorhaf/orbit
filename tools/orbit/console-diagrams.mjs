import {check} from './feature-plan.mjs';
import {flowTypes} from './project-atlas.mjs';
import {replay} from './architecture-console.mjs';

const guide=[
  ['Produtos e fundação','core ui workspace forge control products','core plugin_sdk plugins'],
  ['Bases, ambientes e reversão','git candidate global_gate gate controlled_recovery','dev forge control prod workspace'],
  ['Evolução da plataforma','workspace_cards journey forge git validation core','global_gate control workspace'],
  ['Supervisão e inspeção','control api_supervisor workspace forge','control core_events monitored_components'],
  ['Cards, versões e autoria','workspace_cards cvm pcr git journey evr','workspace_cards card_succession'],
  ['Dados operacionais e projeções','postgres core_events projection','record_cards postgres memory'],
  ['Contexto e invalidação','pcr ce cc memory context_retention','lexical hybrid versioned context_graph','graph knowledge_impact index'],
  ['Agentes e cooperação','agent_registry catalog_dev arp agent_authorization orchestrator','continuity registered_collaboration delivery'],
  ['Integrações de IA','forge router delivery codex','router tools mcp','projection integration_collector'],
  ['Modelo e orçamento','router budget compactor fallback','agent_authorization independent_validation'],
  ['Avaliação e aprendizagem','evr evals acceptance tests_evidence','discovery_journal discovery_review knowledge_bank'],
  ['Conhecimento e portal','knowledge_records oke reconciliation atlas','manifest index oke'],
  ['Execução e validação','orchestrator forge validation gate global_gate','independent_validation acceptance controlled_recovery'],
  ['Monitor de arquitetura','core_events monitored_components telemetry metrics oam dashboard','structural_view operational_view oam'],
  ['Card até a próxima execução','workspace_cards ce cc orchestrator forge gate git','candidate global_gate control projection','knowledge_records oke cc']
];

export function viewsOf(snapshot){
  const index=new Map(snapshot.nodes.map(row=>[row.id,row]));
  const maps=guide.map(([title,...rows],index)=>({id:'oam-'+(index+1),title,paths:rows.map(row=>row.split(' '))}));
  const views=[...maps,...snapshot.views];
  check(views.every(view=>view.paths.flat().every(key=>index.has(key))),'incomplete-architecture-view');
  const covered=new Set(views.flatMap(view=>view.paths.flat()));
  const extra=snapshot.nodes.filter(row=>!covered.has(row.id));
  // Include every node of the selected projection, including optional plugins,
  // without drawing one canvas containing the entire inventory.
  for(let i=0;i<extra.length;i+=10){
    views.push({id:'catalog-'+i,title:'Inventário · '+(i+1)+'–'+Math.min(i+10,extra.length),
      paths:extra.slice(i,i+10).map(row=>row.parent?[row.parent,row.id]:[row.id])});
  }
  return views;
}

const temporal='sequência observada';
export function traceMap(snapshot,run,area='oam-15',focus='global_gate'){
  const events=replay(run?.events??[]);
  const views=viewsOf(snapshot);
  const view=views.find(row=>row.id===area);
  const index=new Map(snapshot.nodes.map(row=>[row.id,row]));
  check(view&&index.has(focus),'unknown-monitor-section');
  const activity=new Map(),transitions=[];
  let prior;
  for(const event of events){
    check(index.has(event.node),'missing-operation-evidence');
    const bucket=activity.get(event.node)??[];
    bucket.push(event);
    activity.set(event.node,bucket);
    if(prior)transitions.push({from:prior.node,to:event.node,phase:event.phase,at:event.sequence});
    prior=event;
  }
  const actual=new Set(transitions.map(row=>row.from+'>'+row.to));
  const paths=view.paths;
  const edges=new Map(snapshot.edges.map(row=>[row.from+'>'+row.to,row.kind]));
  const selected=new Set(paths.flat());
  selected.add(focus);
  const facts=id=>{
    const row=index.get(id),items=activity.get(id)??[];
    const last=items.at(-1);
    return {id,title:row.label,definition:row.layer,registered:row.declared??row.kind,commit:row.observed.commit,tag:row.observed.tag,
      status:last?last.status:'sem observação',source:row.origin?.path??row.evidence[0]??null,
      references:row.evidence,authority:row.owner??row.project,inputs:row.inputs,outputs:row.outputs,
      policy:row.rules??[],proof:last?.hash??row.proof?.hash??null,contract:row.contract??null,telemetry:row.telemetry??null,
      relation:row.responsibility,trace:items.map(row=>row.sequence)};
  };
  const edgesShown=paths.flatMap(path=>path.slice(1).map((to,i)=>{
    const from=path[i],id=from+'>'+to;
    return {from,to,relation:flowTypes[edges.get(id)]??'sequência de leitura',seen:actual.has(id)};
  }));
  return {views,view,index,edges,paths,actual,focus:facts(focus),
    elements:[...selected].map(facts),edgesShown,transitions,temporal};
}

export function exportViews(snapshot,run){
  const scope=run?.id??null;
  const lines=['# Arquitetura · projeção DEV','',snapshot.source.commit+' · '+snapshot.id,
    'Execução '+(scope??'sem leitura autorizada'),'',
    'As setas de leitura são rotas de navegação. A sequência observada identifica os recibos da sessão.',
    'As camadas e os estados de cada elemento têm fontes independentes.'];
  const safe=value=>String(value).replace(/[\r\n|<>`\[\]\\]/g,' ');
  const views=viewsOf(snapshot);
  for(const view of views){
    const data=traceMap(snapshot,run,view.id);
    lines.push('','## '+safe(view.id)+' · '+safe(view.title),'',
      ...data.paths.map(ids=>ids.map(safe).join(' → ')),'','| Elemento | Camada | Fluxo | Versão | Evidência |','|---|---|---|---|---|');
    for(const row of data.elements){
      lines.push('| '+[row.id,row.definition,row.status,row.tag??row.commit??'desconhecida',
        row.proof??row.source??'sem prova'].map(safe).join(' | ')+' |');
    }
  }
  if(run){
    lines.push('','## Sequência observada','',...run.events.map(row=>row.sequence+'. '+row.node+' · '+row.phase+' · '+row.durationMs+' ms · '+row.hash));
  }
  return lines.join('\n')+'\n';
}
