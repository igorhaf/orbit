'use client';

import {useEffect,useState} from 'react';
import {Activity,Database,RefreshCw,Sparkles,TriangleAlert} from 'lucide-react';
import {AccessShell,accessPanel as panel} from '@/components/access-shell';
import {api,type User} from '@/lib/api';

type Metric={status:'available'|'unavailable';successfulActions:number;failedActions:number;measuredActions:number;unmeasuredActions:number;estimatedTokensSaved:number;averageEstimatedTokensSaved:number|null;error?:string};
type Report={generatedAt:string;windowDays:number;estimator:string;totals:Omit<Metric,'status'|'error'>&{availableEnvironments:number;environmentCount:number};environments:Array<{id:string;name:string}&Metric>;limitations:string[]};
const number=(value:number|null|undefined)=>value===null||value===undefined?'—':new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(value);

export default function AiEconomyPage(){
 const [user,setUser]=useState<User|null>(null),[days,setDays]=useState(30),[report,setReport]=useState<Report|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;void api<User>('/auth/me').then(value=>{if(active)setUser(value)}).catch(()=>undefined);return()=>{active=false}},[]);
 useEffect(()=>{let active=true,inFlight=false;const load=async()=>{if(inFlight)return;inFlight=true;setBusy(true);try{const value=await api<Report>(`/environment-management/ai-metrics?days=${days}`);if(active){setReport(value);setError('')}}catch(cause){if(active)setError((cause as Error).message)}finally{inFlight=false;if(active)setBusy(false)}};void load();const timer=window.setInterval(()=>void load(),30000);return()=>{active=false;clearInterval(timer)}},[days]);
 const totals=report?.totals,coverage=totals?.successfulActions?Math.round(totals.measuredActions/totals.successfulActions*100):0;
 return <AccessShell user={user} title="Economia de IA">
  <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="max-w-3xl text-sm text-[#626f86]">Acompanhe a redução estimada de contexto nas ações de IA dos ambientes registrados no Workspace.</p>{report&&<p className="mt-1 text-xs text-[#626f86]">Atualizado em {new Date(report.generatedAt).toLocaleString('pt-BR')} · atualização automática a cada 30 segundos</p>}</div><div className="flex items-center gap-2"><label htmlFor="ai-economy-window" className="text-sm font-semibold">Período</label><select id="ai-economy-window" className="min-h-11 rounded-lg border border-[#c1c7d0] bg-white px-3" value={days} onChange={event=>setDays(Number(event.target.value))}><option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option></select><span aria-live="polite" className="text-xs text-[#626f86]">{busy?<RefreshCw size={16} className="animate-spin"/>:' '}</span></div></div>
  {error&&<p role="alert" className="rounded-lg bg-[#ffebe6] p-4 text-[#ae2a19]">Não foi possível carregar as métricas: {error}</p>}
  {!report&&!error&&<p className={panel}>Carregando métricas dos ambientes…</p>}
  {report&&<>
   <section aria-label="Resumo da economia de IA" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <Summary icon={<Sparkles size={17}/>} label="Média estimada economizada" value={totals?.averageEstimatedTokensSaved===null?'—':number(totals?.averageEstimatedTokensSaved)} detail="unidades estimadas por ação medida"/>
    <Summary icon={<Activity size={17}/>} label="Total estimado economizado" value={number(totals?.estimatedTokensSaved)} detail="no período selecionado"/>
    <Summary icon={<Database size={17}/>} label="Ações de IA concluídas" value={number(totals?.successfulActions)} detail={`${number(totals?.failedActions)} falhas no período`}/>
    <Summary icon={<TriangleAlert size={17}/>} label="Cobertura da medição" value={`${coverage}%`} detail={`${number(totals?.measuredActions)} medidas · ${number(totals?.unmeasuredActions)} sem estimativa`}/>
   </section>
   <section aria-labelledby="ai-economy-envs" className="space-y-3"><div><h2 id="ai-economy-envs" className="text-lg font-bold">Por ambiente</h2><p className="text-sm text-[#626f86]">A contagem agrega ações assistivas e execuções de cards concluídas.</p></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{report.environments.map(env=><article key={env.id} className={`${panel} min-w-0`}><header className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{env.name}</h3><p className="text-xs text-[#626f86]">{env.id}</p></div><span className={`rounded-full px-2 py-1 text-xs font-semibold ${env.status==='available'?'bg-[#dcfff1] text-[#216e4e]':'bg-[#fff7d6] text-[#7f5f01]'}`}>{env.status==='available'?'Dados consultados':'Indisponível'}</span></header>{env.status==='available'?<dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-[#626f86]">Ações concluídas</dt><dd className="mt-1 font-semibold">{number(env.successfulActions)}</dd></div><div><dt className="text-xs text-[#626f86]">Média medida</dt><dd className="mt-1 font-semibold">{number(env.averageEstimatedTokensSaved)}</dd></div><div><dt className="text-xs text-[#626f86]">Total estimado</dt><dd className="mt-1 font-semibold">{number(env.estimatedTokensSaved)}</dd></div><div><dt className="text-xs text-[#626f86]">Cobertura</dt><dd className="mt-1 font-semibold">{number(env.measuredActions)} / {number(env.successfulActions)}</dd></div></dl>:<p className="mt-3 break-words text-sm text-[#7f5f01]">{env.error||'Não foi possível consultar este banco agora.'}</p>}</article>)}</div></section>
   <section aria-label="Como interpretar as métricas" className={`${panel} space-y-2 text-sm`}><h2 className="font-bold">Como ler a estimativa</h2><p>A economia é calculada pela diferença entre o material elegível e o compilado pelo Context Compiler. O estimador atual usa bytes UTF-8 como limite superior aproximado; isso não representa tokens faturados nem o uso interno do provider.</p><p>Ações sem metadados de compilação aparecem como não medidas e não entram na média. Cache do provider, imagens e contexto interno do modelo não são contabilizados.</p><p className="text-xs text-[#626f86]">{totals?.availableEnvironments}/{totals?.environmentCount} ambientes consultados · janela de {report.windowDays} dias</p></section>
  </>}
 </AccessShell>;
}

function Summary({icon,label,value,detail}:{icon:React.ReactNode;label:string;value:string|number;detail:string}){return <div className={`${panel} min-w-0`}><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#626f86]">{icon}{label}</p><p className="mt-2 break-words text-2xl font-bold">{value}</p><p className="mt-2 text-xs text-[#626f86]">{detail}</p></div>}
