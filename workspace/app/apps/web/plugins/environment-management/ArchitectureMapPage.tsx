'use client';

import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {Activity,ArrowRight,ArrowDown,RefreshCw,Server,ShieldCheck,Workflow} from 'lucide-react';
import {AccessShell,accessPanel as panel} from '@/components/access-shell';
import {AuthScreen} from '@/components/auth-screen';
import {OrbitLoadingState} from '@/components/orbit-loading-state';
import { api } from '@/lib/api-client';
import { clearSession, getToken, getUser } from '@/lib/session';
import type { User } from '@/lib/api-contract';
import {ArchitectureRegistryPanel} from './ArchitectureRegistryPanel';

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
type WorkspaceJob={id:string;target:string;operation:string;status:string;updatedAt?:string};
type Operations={environments:unknown[];jobs:WorkspaceJob[]};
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
const squareClasses:Record<Tone,string>={healthy:'bg-[#22a06b] ring-[#86e8b1]',warning:'bg-[#ff5630] ring-[#ffbdad]',down:'bg-[#ff5630] ring-[#ffbdad]',disabled:'bg-[#579dff] ring-[#b3d4ff]',passive:'bg-white ring-[#8590a2]',unknown:'bg-white ring-[#8590a2]'};
function StateSquare({tone}:{tone:Tone}){return <span aria-hidden="true" className={`mt-0.5 inline-block h-4 w-4 shrink-0 rounded-[3px] ring-2 ring-offset-2 ring-offset-white ${squareClasses[tone]}`}/>}
function DiagramNode({step,title,subtitle,tone,stateText,children}:{step:string;title:string;subtitle:string;tone:Tone;stateText?:string;children:React.ReactNode}){
 return <article className={`min-w-0 overflow-hidden rounded-lg border-2 bg-white shadow-sm ${toneClasses[tone].split(' ')[0]}`}>
  <header className="flex min-h-[96px] items-start gap-3 border-b border-[#dfe1e6] bg-white p-4"><StateSquare tone={tone}/><div className="min-w-0 flex-1"><p className="text-[11px] font-bold uppercase tracking-[.12em] text-[#626f86]">{step}</p><h3 className="mt-1 text-lg font-bold leading-tight">{title}</h3><p className="mt-1 text-sm text-[#626f86]">{subtitle}</p></div><StatusPill tone={tone}>{stateText}</StatusPill></header>
  <div className="space-y-0 px-4 py-3">{children}</div>
 </article>;
}
function DiagramConnector({label}:{label:string}){
 return <div className="flex min-h-12 items-center justify-center gap-1 px-1 text-[#626f86] md:min-h-0 md:flex-col"><ArrowRight className="hidden md:block" size={22}/><ArrowDown className="md:hidden" size={18}/><span className="text-center text-[10px] font-semibold leading-tight">{label}</span></div>;
}
function ComponentStatus({label,status,tone}:{label:string;status:string;tone:Tone}){
 return <div className="flex min-w-0 items-center gap-2 border-t border-[#e8eaed] py-2 first:border-0"><StateSquare tone={tone}/><span className="min-w-0 flex-1 truncate text-sm font-medium text-[#344563]">{label}</span><span className="max-w-[52%] truncate rounded px-2 py-1 text-right text-xs font-semibold text-[#344563]" title={status}>{status}</span></div>;
}
function componentStatus(component?:RuntimeComponent):{label:string;tone:Tone}{
 if(component?.status==='healthy')return {label:'Disponível',tone:'healthy'};
 if(component?.status==='unhealthy')return {label:'Indisponível',tone:'down'};
 return {label:'Sem sinal',tone:'unknown'};
}
function runtimeStatusLabel(status?:string){return status==='running'?'Disponível':status==='partial'?'Parcial':status==='starting'?'Iniciando':status==='migration'?'Migração pendente':status==='failed'?'Falha':status==='inactive'?'Parado':'Sem sinal'}
function EnvironmentNode({app,rag}:{app:Application;rag?:RagEnvironment}){
 const tone=runtimeTone(app),web=componentStatus(applicationComponent(app,'web')),backend=componentStatus(applicationComponent(app,'api'));
 const hasAi=Boolean(rag&&rag.ai.mode!=='none');
 const aiTone:Tone=rag?.ai.enabled===true?(rag.status==='available'?'healthy':rag.status==='partial'?'warning':'down'):rag?.ai.enabled===false?'disabled':'unknown';
 const aiLabel=rag?.ai.enabled===true?(rag.ai.mode==='development'?'IA de desenvolvimento':'IA assistiva'):rag?.ai.enabled===false?'IA desativada':'Sem telemetria';
 const runtimeLabel=runtimeStatusLabel(app.status);
 return <article className={`min-w-0 rounded-lg border-2 bg-white shadow-sm ${toneClasses[tone].split(' ')[0]}`}>
  <header className="flex items-center gap-3 border-b border-[#dfe1e6] p-3"><StateSquare tone={tone}/><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-bold">{app.name}</h3><p className="truncate text-[10px] text-[#626f86]">{app.id}</p></div><span className="rounded px-2 py-1 text-[10px] font-bold text-[#344563]">{runtimeLabel}</span></header>
  <div className="grid grid-cols-2 gap-x-3 px-3"><ComponentStatus label="Frontend" status={web.label} tone={web.tone}/><ComponentStatus label="Backend" status={backend.label} tone={backend.tone}/></div>
  {hasAi&&<div className="border-t border-[#dfe1e6] bg-[#f7f8fa] px-3"><ComponentStatus label={rag?.ai.mode==='development'?'IA dev · Forge':'IA assistiva'} status={aiLabel} tone={aiTone}/>{rag?.ai.enabled===true&&<ComponentStatus label="RAG / contexto" status={rag.databaseConnected?`${displayCount(rag.projectRetrieval,'retrievals')} recuperações · banco ok`:'Banco indisponível'} tone={rag.databaseConnected?metricTone(rag.projectRetrieval,true):'down'}/>}</div>}
 </article>;
}

export default function ArchitectureMapPage(){
 const [user,setUser]=useState<User|null>(null),[sessionResolved,setSessionResolved]=useState(false),[overview,setOverview]=useState<Overview|null>(null),[operations,setOperations]=useState<Operations|null>(null),[rag,setRag]=useState<RagReport|null>(null);
 const [runtimeObservedAt,setRuntimeObservedAt]=useState(''),[ragObservedAt,setRagObservedAt]=useState(''),[runtimeError,setRuntimeError]=useState(''),[ragError,setRagError]=useState(''),[refreshToken,setRefreshToken]=useState(0);
 useEffect(()=>{let alive=true;const cached=getUser();if(!getToken()){queueMicrotask(()=>{if(alive)setSessionResolved(true)});return()=>{alive=false}}void api<User>('/auth/me').then(value=>{if(alive)setUser(value)}).catch(error=>{if(!alive)return;const status=(error as Error&{status?:number}).status;if(status===401||status===403)clearSession();else if(cached)setUser(cached)}).finally(()=>{if(alive)setSessionResolved(true)});return()=>{alive=false}},[]);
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
 const orderedApps=useMemo(()=>{const order=['orbit','orbit-dev','gastro-oceanica','rumo','safdoulas','suinda','adope'];return [...apps].sort((a,b)=>{const ai=order.indexOf(a.id),bi=order.indexOf(b.id);return (ai<0?99:ai)-(bi<0?99:bi)})},[apps]);
 if(!sessionResolved)return <OrbitLoadingState/>;
 if(!user)return <AuthScreen onDone={setUser}/>;
 const workspace=apps.find(app=>app.id==='orbit'),forge=apps.find(app=>app.id==='orbit-dev');
 const workspaceRag=ragForApp(workspace,ragById),forgeRag=ragForApp(forge,ragById),recentJobs=(operations?.jobs||[]).filter(job=>activeJobStatuses.has(job.status));
 const healthy=apps.filter(app=>app.status==='running').length,attention=apps.filter(app=>['partial','starting','failed','unavailable','inactive','migration'].includes(app.status)).length;
 const workspaceTone=runtimeTone(workspace),forgeTone=runtimeTone(forge);
 const worktreeMetric=forgeRag?.architecture.worktrees,pluginMetric=forgeRag?.architecture.plugins,historyMetric=forgeRag?.architecture.executionHistory;
 return <AccessShell user={user} title="Arquitetura em tempo real">
  <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="max-w-3xl text-sm text-[#626f86]">Mapa macro da plataforma: o Workspace registra demandas, o Forge executa e concilia, e o Core valida a base limpa. Os estados dentro dos componentes são atualizados continuamente.</p><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#626f86]" aria-live="polite"><span>Runtimes: {runtimeObservedAt?`atualizado ${new Date(runtimeObservedAt).toLocaleTimeString('pt-BR')}`:'conectando'} · a cada 5 s</span><span>IA e contexto: {ragObservedAt?`atualizado ${new Date(ragObservedAt).toLocaleTimeString('pt-BR')}`:'conectando'} · a cada 10 s</span></div></div><button type="button" onClick={()=>setRefreshToken(value=>value+1)} className="min-h-11 rounded-lg border border-[#c1c7d0] bg-white px-4 text-sm font-semibold"><RefreshCw size={15} className="mr-2 inline"/>Atualizar</button></header>
  {(runtimeError||ragError)&&<p role="status" className="rounded-lg border border-[#f5cd47] bg-[#fff7d6] p-3 text-sm text-[#7f5f01]">Telemetria parcialmente indisponível. Os últimos dados recebidos permanecem visíveis; sem sinal não significa disponível. {runtimeError||ragError}</p>}
  <ArchitectureRegistryPanel health={{workspace:workspace?.status,forge:forge?.status,rumo:apps.find(app=>app.id==='rumo')?.status,gastro:apps.find(app=>app.id==='gastro-oceanica')?.status}}/>
  {overview&&<section className="grid gap-3 sm:grid-cols-3" aria-label="Resumo da arquitetura"><Summary icon={<Server size={17}/>} label="Disponíveis" value={`${healthy}/${apps.length}`} detail="Runtimes com frontend e backend ativos"/><Summary icon={<Activity size={17}/>} label="Em atenção" value={attention} detail="Parados, degradados ou sem conclusão"/><Summary icon={<Workflow size={17}/>} label="Jobs operacionais" value={operations?recentJobs.length:'—'} detail={recentJobs.length?recentJobs.slice(0,2).map(job=>`${job.operation} · ${job.target} · ${job.status}`).join(' | '):operations?'Nenhum job ativo':'Sem sinal do Workspace'}/></section>}
  <section className="space-y-3" aria-labelledby="architecture-title"><header><h2 id="architecture-title" className="text-lg font-bold">Arquitetura operacional</h2><p className="text-sm text-[#626f86]">Um mapa único: produtos e runtimes no mesmo contêiner, com o ciclo de desenvolvimento ligado à camada de execução.</p></header>
   <div className="relative space-y-5 rounded-xl border-2 border-[#c1c7d0] bg-[#f1f2f4] p-4 pt-6 sm:p-6 sm:pt-6"><span className="absolute -top-3 left-4 rounded bg-[#f1f2f4] px-2 text-xs font-bold uppercase tracking-wide text-[#44546f]">ORBITA · MAPA DE ARQUITETURA</span>
    <div className="rounded-lg border border-[#c1c7d0] bg-white p-3 sm:p-4">
     <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-[#44546f]">Ciclo de desenvolvimento · demanda → execução → validação</h3>
     <div className="overflow-x-auto"><div className="grid items-stretch gap-1 md:min-w-[1080px] md:grid-cols-[minmax(0,0.8fr)_34px_minmax(0,1.2fr)_34px_minmax(0,1.2fr)_34px_minmax(0,0.9fr)]">
     <DiagramNode step="01 · Entrada" title="Usuários e demandas" subtitle="Solicitação registrada em quadro de projeto" tone="passive" stateText="Origem"><Signal label="Vínculo" value="Vários quadros por projeto" tone="passive"/><Signal label="Execução de código" value="Somente pelo Forge" tone="passive"/></DiagramNode>
     <DiagramConnector label="demanda"/>
     <DiagramNode step="02 · Interface" title="Workspace" subtitle="Grupos, quadros e acompanhamento" tone={workspaceTone} stateText={runtimeStatusLabel(workspace?.status)}>
      <Signal label="Frontend" value={applicationComponent(workspace,'web')?.status==='healthy'?'Disponível':applicationComponent(workspace,'web')?.status==='unhealthy'?'Indisponível':'Sem sinal'} tone={applicationComponent(workspace,'web')?.status==='healthy'?'healthy':applicationComponent(workspace,'web')?.status==='unhealthy'?'down':'unknown'}/>
      <Signal label="Backend" value={applicationComponent(workspace,'api')?.status==='healthy'?'Disponível':applicationComponent(workspace,'api')?.status==='unhealthy'?'Indisponível':'Sem sinal'} tone={applicationComponent(workspace,'api')?.status==='healthy'?'healthy':applicationComponent(workspace,'api')?.status==='unhealthy'?'down':'unknown'}/>
      <Signal label="Fila de cards" value={workspaceRag?metricActivity(workspaceRag.activity.cardExecutions,[['queued','na fila'],['running','executando']]):'Sem telemetria'} tone={workspaceRag?metricTone(workspaceRag.activity.cardExecutions,workspaceRag.databaseConnected):'unknown'}/>
      <Signal label="Administração" value="Ambientes · plugins · pipeline" tone="passive"/>
     </DiagramNode>
     <DiagramConnector label="contexto autorizado"/>
     <DiagramNode step="03 · Execução" title="Forge" subtitle="Executor e fonte de verdade dos plugins" tone={forgeTone} stateText={runtimeStatusLabel(forge?.status)}>
      <Signal label="Frontend e backend" value={forge?.health||'Sem sinal'} tone={forgeTone}/>
      <Signal label="Fila de código" value={forgeRag?metricActivity(forgeRag.activity.cardExecutions,[['queued','na fila'],['running','executando']]):'Sem telemetria'} tone={forgeRag?metricTone(forgeRag.activity.cardExecutions,forgeRag.databaseConnected):'unknown'}/>
      <Signal label="Worktrees" value={worktreeMetric?`${displayCount(worktreeMetric,'running')} ativas · ${displayCount(worktreeMetric,'blocked')} bloqueadas`:'Sem telemetria'} tone={worktreeMetric?metricTone(worktreeMetric,forgeRag?.databaseConnected):'unknown'}/>
      <Signal label="Plugins conciliados" value={pluginMetric?`${displayCount(pluginMetric,'enabled')} ativos de ${displayCount(pluginMetric,'configured')}`:'Sem telemetria'} tone={pluginMetric?metricTone(pluginMetric,forgeRag?.databaseConnected):'unknown'}/>
      <Signal label="Execuções de código · 24 h" value={historyMetric?`${displayCount(historyMetric,'code_success_24h')} concluídas · ${displayCount(historyMetric,'code_failed_24h')} falhas`:'Sem telemetria'} tone={historyMetric?metricTone(historyMetric,forgeRag?.databaseConnected):'unknown'}/>
     </DiagramNode>
     <DiagramConnector label="conciliação"/>
     <DiagramNode step="04 · Gate" title="Core" subtitle="Base limpa · faixa de validação" tone="passive" stateText="Sem runtime próprio"><Signal label="Fonte" value={rag?.sharedPackages.core||'Sem sinal da versão'} tone={rag?.sharedPackages.core?'passive':'unknown'}/><Signal label="Verificação" value="Após aprovação do Forge" tone="passive"/><Signal label="Retorno" value="Resultado versionado no card" tone="passive"/></DiagramNode>
     </div></div>
    </div>
    <div className="flex flex-col items-center" aria-label="Conexão entre desenvolvimento e produtos"><div className="h-5 border-l-2 border-[#8590a2]"/><span className="rounded-full border border-[#8590a2] bg-white px-3 py-1 text-[10px] font-semibold text-[#44546f]">pacotes compatibilizados · publicação controlada</span><div className="h-5 border-l-2 border-[#8590a2]"/></div>
    <div className="rounded-lg border-2 border-[#c1c7d0] bg-[#e8eaed] p-3 sm:p-4">
     <header className="mb-3 flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-xs font-bold uppercase tracking-wide text-[#44546f]">Ambientes e produtos · runtimes isolados</h3><p className="mt-1 text-xs text-[#626f86]">Cada caixa contém frontend e backend próprios. IA e RAG aparecem somente quando declarados para o produto.</p></div><div className="rounded-md border border-[#c1c7d0] bg-white px-3 py-2 text-xs font-semibold text-[#344563]">Design System · @orbit/ui-source {rag?.sharedPackages.ui||'sem sinal'}</div></header>
     {overview?<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{orderedApps.map(app=><EnvironmentNode key={app.id} app={app} rag={ragForApp(app,ragById)}/>)}</div>:<p className="rounded-lg border border-dashed border-[#8590a2] bg-white p-6 text-center text-sm text-[#626f86]">Aguardando a primeira leitura dos runtimes.</p>}
    </div>
   </div>
  </section>
  <section className="space-y-3" aria-labelledby="workspace-ops-title"><header className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="workspace-ops-title" className="text-lg font-bold">Supervisão operacional no Workspace</h2><p className="text-sm text-[#626f86]">Monitoramento somente leitura; execução e reconciliação de código continuam no Forge.</p></div><div className="flex flex-wrap gap-2"><Link href="/environments" className="rounded-lg border border-[#c1c7d0] bg-white px-3 py-2 text-sm font-semibold">Ambientes</Link><Link href="/rag-monitoring" className="rounded-lg border border-[#c1c7d0] bg-white px-3 py-2 text-sm font-semibold">RAG</Link><Link href="/release-pipeline" className="rounded-lg bg-[#0c66e4] px-3 py-2 text-sm font-semibold text-white">Pipeline Forge → Workspace</Link></div></header>
   <article className={`${panel} grid gap-3 sm:grid-cols-2 xl:grid-cols-4`}><Signal label="Runtime Workspace" value={workspace?.health||'Sem sinal'} tone={workspaceTone}/><Signal label="Pacote Core" value={rag?.sharedPackages.core||'Sem sinal'} tone={rag?.sharedPackages.core?'passive':'unknown'}/><Signal label="Produtos com IA ativa" value={rag?String(rag.environments.filter(env=>env.ai.enabled===true).length):'Sem sinal'} tone={rag?'healthy':'unknown'}/><Signal label="Jobs ativos" value={operations?String(recentJobs.length):'Sem sinal'} tone={operations?'passive':'unknown'}/></article>
  </section>
  <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#626f86]"><span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#22a06b]"/>Disponível</span><span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#ff5630]"/>Falha ou atenção</span><span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-sm border border-[#8590a2] bg-white"/>Sem sinal / sob demanda</span><span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#579dff]"/>IA desativada</span><span className="ml-auto inline-flex items-center gap-1"><ShieldCheck size={13}/>Somente telemetria agregada</span></footer>
 </AccessShell>;
}

function Summary({icon,label,value,detail}:{icon:React.ReactNode;label:string;value:string|number;detail:string}){
 return <div className={`${panel} min-w-0`}><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#626f86]">{icon}{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-xs leading-relaxed text-[#626f86]">{detail}</p></div>;
}
