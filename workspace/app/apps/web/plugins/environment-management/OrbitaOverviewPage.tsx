'use client';

import {useCallback,useEffect,useState} from 'react';
import {Activity,ArrowUpRight,Cpu,HardDrive,RefreshCw,Server} from 'lucide-react';
import {AccessShell,accessPanel as panel} from '@/components/access-shell';
import {AuthScreen} from '@/components/auth-screen';
import {api,type User} from '@/lib/api';
import {usePluginAvailability} from '@/lib/plugin-availability';

type Component={kind:'api'|'web';status:string;unitStatus?:string;pid?:number;memoryBytes?:number;cpuPercent?:number};
type Environment={id:string;name:string;path:string;webUrl:string;status:string;health:string;controlsAvailable:boolean;memoryBytes:number;cpuPercent:number;components:Component[]};
type Overview={host:{totalBytes:number;availableBytes:number;swapUsedBytes:number;swapTotalBytes:number;cpuPercent:number;cpuCount:number;uptimeSeconds:number};applications:Environment[];docker:{available:boolean;containers:Array<{id:string;name:string;memoryBytes:number;cpuPercent:number}>};phase:string};
const formatBytes=(bytes:number)=>bytes<1024**3?`${(bytes/1024**2).toFixed(0)} MB`:`${(bytes/1024**3).toFixed(1)} GB`;
const names:Record<string,string>={running:'Disponível',partial:'Parcial',starting:'Iniciando',inactive:'Parado',failed:'Falha',unavailable:'Indisponível',migration:'Migração'};
const tone=(status:string)=>status==='running'?'bg-[#dcfff1] text-[#216e4e]':status==='partial'||status==='starting'?'bg-[#fff7d6] text-[#7f5f01]':status==='failed'?'bg-[#ffebe6] text-[#ae2a19]':'bg-[#e9f2ff] text-[#0c66e4]';

export default function OrbitaOverviewPage(){
 const availability=usePluginAvailability();
 const [user,setUser]=useState<User|null>(null),[report,setReport]=useState<Overview|null>(null),[error,setError]=useState(''),[updated,setUpdated]=useState('');
 useEffect(()=>{let active=true;void api<User>('/auth/me').then(value=>{if(active)setUser(value)}).catch(()=>undefined);return()=>{active=false}},[]);
 const refresh=useCallback(async()=>{try{const value=await api<Overview>('/environment-management/overview');setReport(value);setUpdated(new Date().toISOString());setError('')}catch(cause){setError((cause as Error).message)}},[]);
 useEffect(()=>{let active=true,inFlight=false;const load=async()=>{if(inFlight)return;inFlight=true;try{const value=await api<Overview>('/environment-management/overview');if(active){setReport(value);setUpdated(new Date().toISOString());setError('')}}catch(cause){if(active)setError((cause as Error).message)}finally{inFlight=false}};void load();const timer=window.setInterval(()=>void load(),5000);return()=>{active=false;clearInterval(timer)}},[]);
 if(!user)return <AuthScreen onDone={setUser}/>;
 const total=report?.host.totalBytes||0,available=report?.host.availableBytes||0;
 const operationLinks=[
  ['/environments','Ambientes','Saúde, versões e operações'],
  ['/rag-monitoring','Monitoramento RAG','Recuperação e contexto'],
  ['/ai-economy','Economia de IA','Consumo observado e estimativas'],
  ['/release-pipeline','Deploy de produção','Pipeline Forge → Workspace'],
  ...(availability.enabled('environment-management','environments.manage')?[
   ['/provisioning','Criar ambiente e quadro','Cadastro controlado com projeto vinculado'],
  ]:[]),
  ...(availability.enabled('environment-management','environments.read')?[
   ['/spider-operations','Rastreios externos','Acompanhar evidências e demandas propostas'],
  ]:[]),
 ];
 return <AccessShell user={user} title="Visão geral da Orbita">
  <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="max-w-3xl text-sm text-[#626f86]">Estado operacional, recursos do host e disponibilidade dos ambientes.</p><p className="mt-1 text-xs text-[#626f86]" aria-live="polite">{updated?`Atualizado ${new Date(updated).toLocaleTimeString('pt-BR')} · atualização a cada 5 segundos`:'Conectando à telemetria…'}</p></div><button onClick={()=>void refresh()} className="min-h-11 rounded-lg border border-[#c1c7d0] bg-white px-4 text-sm font-semibold"><RefreshCw size={15} className="mr-2 inline"/>Atualizar</button></div>
  {error&&<p role="alert" className="rounded-lg bg-[#ffebe6] p-4 text-sm text-[#ae2a19]">Telemetria indisponível: {error}</p>}
  <nav aria-label="Painéis de operação" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{operationLinks.map(([href,title,description])=><a key={href} href={href} className="rounded-xl border border-[#dfe1e6] bg-white p-4 hover:border-[#0c66e4]"><strong className="block text-sm">{title}</strong><span className="mt-1 block text-xs text-[#626f86]">{description}</span></a>)}</nav>
  {report&&<>
   <section aria-label="Recursos do host" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <Metric icon={<Cpu size={17}/>} label="CPU do host" value={`${report.host.cpuPercent.toFixed(1)}%`} detail={`${report.host.cpuCount} núcleos`}/>
    <Metric icon={<HardDrive size={17}/>} label="Memória disponível" value={formatBytes(available)} detail={`${formatBytes(Math.max(0,total-available))} usados de ${formatBytes(total)}`}/>
    <Metric icon={<Activity size={17}/>} label="Swap" value={formatBytes(report.host.swapUsedBytes)} detail={`de ${formatBytes(report.host.swapTotalBytes)}`}/>
    <Metric icon={<Server size={17}/>} label="Ambientes" value={`${report.applications.filter(item=>item.status==='running').length}/${report.applications.length}`} detail="saudáveis agora"/>
   </section>
   <section className="space-y-3" aria-labelledby="runtime-heading"><header><h2 id="runtime-heading" className="text-lg font-bold">Ambientes Orbita</h2><p className="text-sm text-[#626f86]">O estado combina disponibilidade HTTP e supervisor de processos.</p></header><div className="grid gap-3 lg:grid-cols-2">{report.applications.map(app=><article key={app.id} className={`${panel} min-w-0`}><header className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{app.name}</h3><p className="text-xs text-[#626f86]">{app.id}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${tone(app.status)}`}>{names[app.status]||app.status}</span></header><p className="mt-2 text-sm text-[#626f86]">{app.health}</p><div className="mt-4 grid grid-cols-2 gap-2">{app.components.map(component=><div key={component.kind} className="rounded-lg bg-[#f7f8fa] p-3"><p className="text-xs text-[#626f86]">{component.kind==='api'?'Backend':'Frontend'}</p><p className={`mt-1 text-sm font-semibold ${component.status==='healthy'?'text-[#216e4e]':'text-[#ae2a19]'}`}>{component.status==='healthy'?'Disponível':component.status==='unhealthy'?'Indisponível':component.unitStatus||'Sem sinal'}</p><p className="mt-1 text-xs text-[#626f86]">PID {component.pid||'—'} · {formatBytes(component.memoryBytes||0)} · {(component.cpuPercent||0).toFixed(1)}% CPU</p></div>)}</div><a href={app.webUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#0c66e4]">Abrir ambiente <ArrowUpRight size={14}/></a></article>)}</div></section>
   <section className={`${panel} space-y-3`}><header><h2 className="text-lg font-bold">Containers Docker</h2><p className="text-sm text-[#626f86]">{report.docker.available?`${report.docker.containers.length} containers ativos`:'Docker indisponível neste host'}</p></header>{report.docker.containers.length>0&&<ul className="grid gap-2 md:grid-cols-2">{report.docker.containers.map(container=><li key={container.id} className="flex justify-between gap-3 rounded-lg bg-[#f7f8fa] p-3 text-sm"><span className="min-w-0 truncate font-medium">{container.name}</span><span className="shrink-0 text-[#626f86]">{formatBytes(container.memoryBytes)} · {container.cpuPercent.toFixed(1)}%</span></li>)}</ul>}</section>
  </>}
 </AccessShell>;
}
function Metric({icon,label,value,detail}:{icon:React.ReactNode;label:string;value:string;detail:string}){return <div className={`${panel} min-w-0`}><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#626f86]">{icon}{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-[#626f86]">{detail}</p></div>}
