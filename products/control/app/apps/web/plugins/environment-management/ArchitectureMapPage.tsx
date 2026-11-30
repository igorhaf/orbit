'use client';

import {useEffect,useMemo,useState} from 'react';
import {Activity,ArrowRight,ArrowDown,RefreshCw,Server,ShieldCheck,Workflow} from 'lucide-react';
import {AccessShell,accessPanel as panel} from '@/components/access-shell';
import {AuthScreen} from '@/components/auth-screen';
import {api,type User} from '@/lib/api';

type RuntimeComponent={kind:'api'|'web';status:string;unitStatus?:string};
type Application={id:string;name:string;status:string;health:string;components:RuntimeComponent[]};
type Overview={applications:Application[];phase:string};
type Metric={status:'available'|'partial'|'unavailable';[key:string]:unknown};
type RagEnvironment={
 id:string;name:string;status:'available'|'partial'|'unavailable';databaseConnected:boolean;embeddingsEnabled:boolean;
 ai:{mode:'none'|'assistive'|'development';enabled:boolean|null};
 projectRetrieval:Metric;dynamicSearch:Metric;domainAssistant:Metric;vectorStore:Metric;
 activity:{status:string;cardExecutions:Metric;aiExecutions:Metric;aiComments:Metric};
 architecture:Record<string,Metric>;
};
type RagReport={observedAt:string;sharedPackages:{runtimes:number;core:string|null;ui:string|null};environments:RagEnvironment[]};
type ControlJob={id:string;target:string;operation:string;status:string;updatedAt?:string};
type Operations={environments:unknown[];jobs:ControlJob[]};
type Tone='healthy'|'warning'|'down'|'disabled'|'passive'|'unknown';

const toneClasses:Record<Tone,string>={
 healthy:'border-[#22a06b] bg-[#dcfff1] text-[#216e4e]',
 warning:'border-[#f5cd47] bg-[#fff7d6] text-[#7f5f01]',
 down:'border-[#ff5630] bg-[#ffebe6] text-[#ae2a19]',
 disabled:'border-[#579dff] bg-[#e9f2ff] text-[#0c66e4]',
 passive:'border-[#c1c7d0] bg-[#f1f2f4] text-[#44546f]',
 unknown:'border-[#c1c7d0] bg-white text-[#626f86]',
};
const toneLabels:Record<Tone,string>={healthy:'Disponível',warning:'Parcial',down:'Indisponível',disabled:'Não habilitado',passive:'Sob demanda',unknown:'Sem sinal'};
const runtimeForApp:Record<string,string>={'orbit':'prod','orbit-dev':'dev'};
const emptyApplications:Application[]=[];
const activeJobStatuses=new Set(['queued','running','waiting_approval','preparing','awaiting_answer']);
const displayCount=(metric:Metric|undefined,key:string)=>typeof metric?.[key]==='number'?new Intl.NumberFormat('pt-BR').format(metric[key] as number):'—';

function runtimeTone(app?:Application):Tone{
 if(!app)return 'unknown';
 if(app.status==='running')return 'healthy';
 if(['partial','starting','migration'].includes(app.status))return 'warning';
 if(['inactive','failed','unavailable'].includes(app.status))return 'down';
 return 'unknown';
}
function metricTone(metric?:Metric,databaseConnected?:boolean):Tone{
 if(!metric)return 'unknown';
 if(metric.status==='available')return 'healthy';
 if(metric.status==='partial')return 'warning';
 return databaseConnected===false?'down':'unknown';
}
function applicationComponent(app:Application|undefined,kind:'api'|'web'){
 return app?.components.find(component=>component.kind===kind);
}
function metricActivity(metric:Metric|undefined,keys:Array<[string,string]>) {
 if(!metric||metric.status==='unavailable')return 'Sem telemetria';
 return keys.map(([key,label])=>`${displayCount(metric,key)} ${label}`).join(' · ');
}
function ragForApp(app:Application|undefined,byId:Map<string,RagEnvironment>){
 if(!app)return undefined;
 return byId.get(runtimeForApp[app.id]||app.id);
}

function StatusPill({tone,children}:{tone:Tone;children?:React.ReactNode}){
 return <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${toneClasses[tone]}`}>{children||toneLabels[tone]}</span>;
}
function Signal({label,value,tone='unknown'}:{label:string;value:string;tone?:Tone}){
 return <div className="flex min-w-0 items-center justify-between gap-2 border-t border-[#dfe1e6] py-2 first:border-0 first:pt-0 last:pb-0">
  <span className="min-w-0 text-xs font-medium text-[#44546f]">{label}</span>
  <span className={`max-w-[60%] truncate rounded-md px-2 py-1 text-right text-xs font-semibold ${toneClasses[tone]}`} title={value}>{value}</span>
 </div>;
}
function FlowCard({step,title,subtitle,tone,stateText,children}:{step:string;title:string;subtitle:string;tone:Tone;stateText?:string;children:React.ReactNode}){
 return <article className={`min-w-0 rounded-xl border-2 bg-white p-4 shadow-sm ${toneClasses[tone].split(' ')[0]}`}>
  <header className="mb-3 flex items-start justify-between gap-2"><div><p className="text-[11px] font-bold uppercase tracking-wide text-[#626f86]">{step}</p><h3 className="mt-1 text-base font-bold leading-tight">{title}</h3><p className="mt-1 text-xs text-[#626f86]">{subtitle}</p></div><StatusPill tone={tone}>{stateText}</StatusPill></header>
  <div className="space-y-0">{children}</div>
 </article>;
}
function FlowConnector({label}:{label:string}){
 return <div className="flex items-center justify-center gap-1 text-[#626f86] lg:flex-col"><ArrowRight className="hidden lg:block" size={22}/><ArrowDown className="lg:hidden" size={18}/><span className="text-[10px] font-semibold">{label}</span></div>;
}
function EnvironmentCard({app,rag}:{app:Application;rag?:RagEnvironment}){
 const tone=runtimeTone(app),web=applicationComponent(app,'web'),api=applicationComponent(app,'api');
 const aiTone:Tone=rag?.ai.mode==='none'?'disabled':rag?.ai.enabled===true?'healthy':rag?.ai.enabled===false?'disabled':rag?'unknown':app.id==='control'?'disabled':'unknown';
 const aiLabel=rag?.ai.mode==='none'?'IA não habilitada':rag?.ai.enabled===false?'IA desativada':rag?.ai.mode==='development'?'IA de desenvolvimento':rag?.ai.mode==='assistive'?'IA assistiva':app.id==='control'?'IA de produto não habilitada':'Sem telemetria de IA';
 return <article className={`${panel} space-y-3`}>
  <header className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-bold">{app.name}</h3><p className="text-xs text-[#626f86]">{app.id}</p></div><StatusPill tone={tone}>{app.status==='running'?'Online':app.status==='inactive'?'Parado':app.status==='failed'?'Falha':app.status==='partial'?'Parcial':app.status==='starting'?'Iniciando':app.status==='migration'?'Migração pendente':toneLabels[tone]}</StatusPill></header>
  <div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-[#f7f8fa] p-2"><p className="text-[11px] text-[#626f86]">Frontend</p><p className={`mt-1 text-xs font-semibold ${web?.status==='healthy'?'text-[#216e4e]':web?.status==='unhealthy'?'text-[#ae2a19]':'text-[#626f86]'}`}>{web?.status==='healthy'?'Disponível':web?.status==='unhealthy'?'Indisponível':'Sem sinal'}</p></div><div className="rounded-lg bg-[#f7f8fa] p-2"><p className="text-[11px] text-[#626f86]">Backend</p><p className={`mt-1 text-xs font-semibold ${api?.status==='healthy'?'text-[#216e4e]':api?.status==='unhealthy'?'text-[#ae2a19]':'text-[#626f86]'}`}>{api?.status==='healthy'?'Disponível':api?.status==='unhealthy'?'Indisponível':'Sem sinal'}</p></div></div>
  <div className="flex items-center justify-between gap-2 border-t border-[#dfe1e6] pt-2"><span className="text-xs text-[#626f86]">IA do produto</span><StatusPill tone={aiTone}>{aiLabel}</StatusPill></div>
  {rag&&rag.ai.mode!=='none'&&rag.ai.enabled===true&&<p className="text-xs text-[#626f86]">{rag.databaseConnected?'Banco conectado':'Banco sem conexão'} · {rag.embeddingsEnabled?`${displayCount(rag.vectorStore,'embeddings')} embeddings`:'embeddings desabilitados'}</p>}
 </article>;
}

export default function ArchitectureMapPage(){
 const [user,setUser]=useState<User|null>(null),[overview,setOverview]=useState<Overview|null>(null),[operations,setOperations]=useState<Operations|null>(null),[rag,setRag]=useState<RagReport|null>(null);
 const [runtimeObservedAt,setRuntimeObservedAt]=useState(''),[ragObservedAt,setRagObservedAt]=useState(''),[runtimeError,setRuntimeError]=useState(''),[ragError,setRagError]=useState(''),[refreshToken,setRefreshToken]=useState(0);
 useEffect(()=>{let alive=true;void api<User>('/auth/me').then(value=>{if(alive)setUser(value)}).catch(()=>undefined);return()=>{alive=false}},[]);
 useEffect(()=>{
  let alive=true,inFlight=false;
  const load=async()=>{
   if(inFlight)return;inFlight=true;
   const [runtimeResult,operationsResult]=await Promise.allSettled([api<Overview>('/environment-management/overview'),api<Operations>('/environment-management')]);
   if(alive){
    const errors:string[]=[];
    if(runtimeResult.status==='fulfilled'){setOverview(runtimeResult.value);setRuntimeObservedAt(new Date().toISOString())}else errors.push((runtimeResult.reason as Error).message);
    if(operationsResult.status==='fulfilled')setOperations(operationsResult.value);else errors.push((operationsResult.reason as Error).message);
    setRuntimeError(errors.join(' · '));
   }
   inFlight=false;
  };
  void load();const timer=window.setInterval(()=>void load(),5000);return()=>{alive=false;clearInterval(timer)};
 },[refreshToken]);
 useEffect(()=>{
  let alive=true,inFlight=false;
  const load=async()=>{
   if(inFlight)return;inFlight=true;
   try{const value=await api<RagReport>('/environment-management/rag');if(alive){setRag(value);setRagObservedAt(new Date().toISOString());setRagError('')}}catch(cause){if(alive)setRagError((cause as Error).message)}finally{inFlight=false}
  };
  void load();const timer=window.setInterval(()=>void load(),10000);return()=>{alive=false;clearInterval(timer)};
 },[refreshToken]);
 const apps=overview?.applications||emptyApplications;
 const ragById=useMemo(()=>new Map((rag?.environments||[]).map(env=>[env.id,env])),[rag]);
 const orderedApps=useMemo(()=>{const order=['orbit','orbit-dev','gastro-oceanica','rumo','safdoulas','suinda','adope','control'];return [...apps].sort((a,b)=>{const ai=order.indexOf(a.id),bi=order.indexOf(b.id);return (ai<0?99:ai)-(bi<0?99:bi)})},[apps]);
 if(!user)return <AuthScreen onDone={setUser}/>;
 const workspace=apps.find(app=>app.id==='orbit'),forge=apps.find(app=>app.id==='orbit-dev'),control=apps.find(app=>app.id==='control');
 const workspaceRag=ragForApp(workspace,ragById),forgeRag=ragForApp(forge,ragById),controlJobs=(operations?.jobs||[]).filter(job=>activeJobStatuses.has(job.status));
 const healthy=apps.filter(app=>app.status==='running').length,attention=apps.filter(app=>['partial','starting','failed','unavailable','inactive','migration'].includes(app.status)).length;
 const workspaceTone=runtimeTone(workspace),forgeTone=runtimeTone(forge),controlTone=runtimeTone(control);
 const contextTone=workspaceRag?.ai.mode==='none'||workspaceRag?.ai.enabled===false?'disabled':workspaceRag?.status==='available'?'healthy':workspaceRag?.status==='partial'?'warning':workspaceRag?.status==='unavailable'&&workspaceRag.databaseConnected===false?'down':'unknown';
 const worktreeMetric=forgeRag?.architecture.worktrees,pluginMetric=forgeRag?.architecture.plugins,historyMetric=forgeRag?.architecture.executionHistory;
 return <AccessShell user={user} title="Arquitetura em tempo real">
  <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="max-w-3xl text-sm text-[#626f86]">Visão operacional do fluxo de desenvolvimento atualizado do Workspace: demanda, contexto, execução no Forge, validação Core e retorno ao cartão.</p><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#626f86]" aria-live="polite"><span>Ambientes: {runtimeObservedAt?`observados ${new Date(runtimeObservedAt).toLocaleTimeString('pt-BR')}`:'conectando'} · ciclo 5 s</span><span>Contexto/IA: {ragObservedAt?`observado ${new Date(ragObservedAt).toLocaleTimeString('pt-BR')}`:'conectando'} · ciclo 10 s</span></div></div><button type="button" onClick={()=>setRefreshToken(value=>value+1)} className="min-h-11 rounded-lg border border-[#c1c7d0] bg-white px-4 text-sm font-semibold"><RefreshCw size={15} className="mr-2 inline"/>Atualizar agora</button></header>
  {(runtimeError||ragError)&&<p role="status" className="rounded-lg border border-[#f5cd47] bg-[#fff7d6] p-3 text-sm text-[#7f5f01]">A telemetria está parcialmente indisponível. Os últimos dados recebidos permanecem visíveis; um componente sem sinal não é marcado como disponível. {runtimeError||ragError}</p>}
  {overview&&<section className="grid gap-3 sm:grid-cols-3" aria-label="Resumo da arquitetura"><Summary icon={<Server size={17}/>} label="Ambientes ativos" value={`${healthy}/${apps.length}`} detail="Frontend e backend verificados"/><Summary icon={<Activity size={17}/>} label="Em atenção ou parados" value={attention} detail="Estado obtido do supervisor e HTTP"/><Summary icon={<Workflow size={17}/>} label="Jobs operacionais" value={operations?controlJobs.length:'—'} detail={controlJobs.length?controlJobs.slice(0,2).map(job=>`${job.operation} · ${job.target} · ${job.status}`).join(' | '):operations?'Nenhum job ativo agora':'Sem sinal do Control'}/></section>}
  <section className="space-y-3" aria-labelledby="flow-title"><div><h2 id="flow-title" className="text-lg font-bold">Fluxo de desenvolvimento e contexto</h2><p className="text-sm text-[#626f86]">Os cartões verdes indicam componente disponível; os contadores mostram atividade observada. Core é uma faixa de validação sob demanda, sem runtime próprio.</p></div>
   <div className="grid items-stretch gap-3 lg:grid-cols-[0.9fr_auto_1.2fr_auto_1.15fr_auto_1.2fr_auto_0.95fr]">
    <FlowCard step="01 · Entrada" title="Usuários" subtitle="Solicitação, conversa ou cartão" tone="passive" stateText="Origem"><Signal label="Destino de desenvolvimento" value="Workspace" tone="passive"/><Signal label="Ações de produto" value="Continuam no ambiente" tone="passive"/></FlowCard>
    <FlowConnector label="demanda"/>
    <FlowCard step="02 · Registro" title="Workspace · prod" subtitle="Interface de desenvolvimento pelo Forge" tone={workspaceTone}>
     <Signal label="Frontend" value={applicationComponent(workspace,'web')?.status==='healthy'?'Disponível':applicationComponent(workspace,'web')?.status==='unhealthy'?'Indisponível':'Sem sinal'} tone={applicationComponent(workspace,'web')?.status==='healthy'?'healthy':applicationComponent(workspace,'web')?.status==='unhealthy'?'down':'unknown'}/>
     <Signal label="Backend" value={applicationComponent(workspace,'api')?.status==='healthy'?'Disponível':applicationComponent(workspace,'api')?.status==='unhealthy'?'Indisponível':'Sem sinal'} tone={applicationComponent(workspace,'api')?.status==='healthy'?'healthy':applicationComponent(workspace,'api')?.status==='unhealthy'?'down':'unknown'}/>
     <Signal label="Produto" value="Grupos · quadros · cards versionados" tone="passive"/><Signal label="Codex visual → Forge" value="Desenvolvimento encaminhado" tone="passive"/><Signal label="Autorun · fila de cards" value={workspaceRag?metricActivity(workspaceRag.activity.cardExecutions,[['queued','na fila'],['running','executando']]):'Sem telemetria'} tone={workspaceRag?metricTone(workspaceRag.activity.cardExecutions,workspaceRag.databaseConnected):'unknown'}/>
     {workspaceRag?.ai.mode!=='none'&&workspaceRag?.ai.enabled===true&&<Signal label="Execuções de IA" value={metricActivity(workspaceRag.activity.aiExecutions,[['queued','na fila'],['running','executando'],['waiting_answer','aguardando']])} tone={metricTone(workspaceRag.activity.aiExecutions,workspaceRag.databaseConnected)}/>}
     {workspaceRag?.ai.mode!=='none'&&workspaceRag?.ai.enabled===true&&<Signal label="Comentários IA" value={metricActivity(workspaceRag.activity.aiComments,[['queued','na fila'],['running','executando']])} tone={metricTone(workspaceRag.activity.aiComments,workspaceRag.databaseConnected)}/>}
    </FlowCard>
    <FlowConnector label="contexto autorizado"/>
    <FlowCard step="03 · Contexto" title="Compiler, RAG e cache" subtitle="Somente fontes autorizadas por produto" tone={contextTone}>
     {workspaceRag?.ai.mode==='none'||workspaceRag?.ai.enabled===false?<Signal label="IA do Workspace" value="Não habilitada" tone="disabled"/>:workspaceRag?<>
      <Signal label="Manifestos com recuperação · 30 dias" value={`${displayCount(workspaceRag.projectRetrieval,'retrievals')} execuções`} tone={metricTone(workspaceRag.projectRetrieval,workspaceRag.databaseConnected)}/>
      <Signal label="Recuperação lexical · 5 min" value={`${displayCount(workspaceRag.projectRetrieval,'recent')} consultas`} tone={metricTone(workspaceRag.projectRetrieval,workspaceRag.databaseConnected)}/>
      <Signal label="Context Bridge · 5 min" value={`${displayCount(workspaceRag.dynamicSearch,'recent')} buscas`} tone={metricTone(workspaceRag.dynamicSearch,workspaceRag.databaseConnected)}/>
      <Signal label="Assistente de domínio · 5 min" value={`${displayCount(workspaceRag.domainAssistant,'recent')} consultas`} tone={metricTone(workspaceRag.domainAssistant,workspaceRag.databaseConnected)}/>
      <Signal label="Embeddings" value={workspaceRag.embeddingsEnabled?`${displayCount(workspaceRag.vectorStore,'embeddings')} no banco`:'Desabilitados'} tone={workspaceRag.embeddingsEnabled?metricTone(workspaceRag.vectorStore,workspaceRag.databaseConnected):'disabled'}/>
      <Signal label="Banco isolado" value={workspaceRag.databaseConnected?'Conectado':'Indisponível'} tone={workspaceRag.databaseConnected?'healthy':'down'}/>
      <Signal label="Cache de contexto" value="Sem métrica operacional disponível" tone="unknown"/>
     </>:<Signal label="Telemetria de contexto" value="Sem sinal" tone="unknown"/>}
    </FlowCard>
    <FlowConnector label="despacho autorizado"/>
    <FlowCard step="04 · Execução" title="Forge · dev" subtitle="Único executor de alterações de código" tone={forgeTone}>
     <Signal label="Frontend e backend" value={forge?forge.health:'Sem sinal'} tone={forgeTone}/>
     <Signal label="Fila de cards" value={forgeRag?metricActivity(forgeRag.activity.cardExecutions,[['queued','na fila'],['running','executando']]):'Sem telemetria'} tone={forgeRag?metricTone(forgeRag.activity.cardExecutions,forgeRag.databaseConnected):'unknown'}/>
     <Signal label="Worktrees" value={worktreeMetric?`${displayCount(worktreeMetric,'running')} rodando · ${displayCount(worktreeMetric,'blocked')} bloqueados · ${displayCount(worktreeMetric,'quarantined')} em quarentena`:'Sem telemetria'} tone={worktreeMetric?metricTone(worktreeMetric,forgeRag?.databaseConnected):'unknown'}/>
     <Signal label="Plugins" value={pluginMetric?`${displayCount(pluginMetric,'enabled')}/${displayCount(pluginMetric,'configured')} ativos`:'Sem telemetria'} tone={pluginMetric?metricTone(pluginMetric,forgeRag?.databaseConnected):'unknown'}/>
     <Signal label="Execuções de código · 24 h" value={historyMetric?`${displayCount(historyMetric,'code_success_24h')} concluídas · ${displayCount(historyMetric,'code_failed_24h')} falhas`:'Sem telemetria'} tone={historyMetric?metricTone(historyMetric,forgeRag?.databaseConnected):'unknown'}/>
    </FlowCard>
    <FlowConnector label="Forge conciliado"/>
    <FlowCard step="05 · Validação" title="Core · faixa limpa" subtitle="Sem aplicação, processo ou banco próprios" tone="passive" stateText="Sob demanda">
     <Signal label="Core canônico" value={rag?.sharedPackages.core||'Versão sem sinal'} tone={rag?.sharedPackages.core?'passive':'unknown'}/>
     <Signal label="Validação" value="Sob demanda, depois do Forge" tone="passive"/><Signal label="Resultado" value="Retorna ao fluxo do cartão" tone="passive"/>
    </FlowCard>
   </div>
  </section>
  <section className="space-y-3" aria-labelledby="control-title"><header className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="control-title" className="text-lg font-bold">Control · supervisão do ecossistema</h2><p className="text-sm text-[#626f86]">Control observa serviços e métricas autorizadas; não executa desenvolvimento nem inicializa IA própria.</p></div><div className="flex gap-2"><a href="/environments" className="rounded-lg border border-[#c1c7d0] bg-white px-3 py-2 text-sm font-semibold">Ambientes</a><a href="/release-pipeline" className="rounded-lg bg-[#0c66e4] px-3 py-2 text-sm font-semibold text-white">Pipeline Forge → Workspace</a></div></header>
   <article className={`${panel} grid gap-3 sm:grid-cols-2 xl:grid-cols-4`}><Signal label="Frontend + backend do Control" value={control?.health||'Sem sinal'} tone={controlTone}/><Signal label="Pacote Core mais recente" value={rag?.sharedPackages.core||'Sem sinal'} tone={rag?.sharedPackages.core?'passive':'unknown'}/><Signal label="Telemetria RAG" value={rag?`${rag.environments.filter(env=>env.ai.enabled===true).length} produtos com IA ativa`:'Sem sinal'} tone={rag?'healthy':'unknown'}/><Signal label="Execução de desenvolvimento" value="Delegada ao Forge" tone="passive"/></article>
  </section>
  <section className="space-y-3" aria-labelledby="environment-title"><header><h2 id="environment-title" className="text-lg font-bold">Estado ao vivo por ambiente</h2><p className="text-sm text-[#626f86]">Frontend e backend vêm do monitoramento HTTP; IA assistiva e RAG só aparecem onde há capacidade declarada.</p></header>
   {overview?<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{orderedApps.map(app=><EnvironmentCard key={app.id} app={app} rag={ragForApp(app,ragById)}/>)}</div>:<p className={`${panel} text-sm text-[#626f86]`}>Aguardando a primeira leitura do catálogo de ambientes.</p>}
  </section>
  <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#626f86]"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#22a06b]"/>Disponível</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#f5cd47]"/>Parcial</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#ff5630]"/>Indisponível</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#579dff]"/>IA não habilitada / faixa sem runtime</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full border border-[#8590a2] bg-white"/>Sem sinal</span><span className="ml-auto inline-flex items-center gap-1"><ShieldCheck size={13}/>Somente telemetria agregada</span></footer>
 </AccessShell>;
}

function Summary({icon,label,value,detail}:{icon:React.ReactNode;label:string;value:string|number;detail:string}){
 return <div className={`${panel} min-w-0`}><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#626f86]">{icon}{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-xs leading-relaxed text-[#626f86]">{detail}</p></div>;
}
