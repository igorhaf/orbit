'use client';

import {useEffect,useState} from 'react';
import {Activity,Database,RefreshCw,Sparkles,TriangleAlert} from 'lucide-react';
import {AccessShell,accessPanel as panel} from '@/components/access-shell';
import { api } from '@/lib/api-client';
import type { User } from '@/lib/api-contract';

type Usage={measuredActions:number;unmeasuredActions:number;inputTokens:number|null;cachedInputTokens:number|null;outputTokens:number|null;totalTokens:number|null};
type Counts={successfulActions:number;failedActions:number;measuredActions:number;unmeasuredActions:number;estimatedTokensSaved:number|null;averageEstimatedTokensSaved:number|null};
type Engineering=Counts & {preparedActions:number;originalEstimatedTokens:number|null;compiledEstimatedTokens:number|null};
type Metric=Counts & {providerUsage?:Usage|null;engineering?:Engineering|null;status:'available'|'unavailable';error?:string};
type Report={generatedAt:string;windowDays:number;estimator:string;totals:Omit<Metric,'status'|'error'>&{availableEnvironments:number;environmentCount:number};environments:Array<{id:string;name:string}&Metric>;limitations:string[]};
const number=(value:number|null|undefined)=>value===null||value===undefined?'—':new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(value);

export default function AiEconomyPage(){
 const [user,setUser]=useState<User|null>(null),[days,setDays]=useState(30),[report,setReport]=useState<Report|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;void api<User>('/auth/me').then(value=>{if(active)setUser(value)}).catch(()=>undefined);return()=>{active=false}},[]);
 useEffect(()=>{let active=true,inFlight=false;const load=async()=>{if(inFlight)return;inFlight=true;setBusy(true);try{const value=await api<Report>(`/environment-management/ai-metrics?days=${days}`);if(active){setReport(value);setError('')}}catch(cause){if(active)setError((cause as Error).message)}finally{inFlight=false;if(active)setBusy(false)}};void load();const timer=window.setInterval(()=>void load(),30000);return()=>{active=false;clearInterval(timer)}},[days]);
 const totals=report?.windowDays===days?report.totals:undefined;
 return <AccessShell user={user} title="Economia de IA">
  <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="max-w-3xl text-sm text-[#626f86]">Acompanhe a redução estimada de contexto nas ações de IA dos ambientes registrados no Workspace.</p>{report&&<p className="mt-1 text-xs text-[#626f86]">Atualizado em {new Date(report.generatedAt).toLocaleString('pt-BR')} · atualização automática a cada 30 segundos</p>}</div><div className="flex items-center gap-2"><label htmlFor="ai-economy-window" className="text-sm font-semibold">Período</label><select id="ai-economy-window" className="min-h-11 rounded-lg border border-[#c1c7d0] bg-white px-3" value={days} onChange={event=>setDays(Number(event.target.value))}><option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option></select><span aria-live="polite" className="text-xs text-[#626f86]">{busy?<RefreshCw size={16} className="animate-spin"/>:' '}</span></div></div>
  {error&&<p role="alert" className="rounded-lg bg-[#ffebe6] p-4 text-[#ae2a19]">Não foi possível carregar as métricas: {error}</p>}
  {report?.windowDays!==days&&!error&&<p className={panel}>Carregando métricas dos ambientes…</p>}
  {report?.windowDays===days&&<>
   <section aria-labelledby="engineering-economy" className="space-y-3">
    <h2 id="engineering-economy" className="text-lg font-bold">Desenvolvimento de cartões</h2>
    <p className="max-w-4xl text-sm">Compare o tamanho do contexto antes e depois da compilação. Cada ambiente conta suas próprias execuções. A mesma execução remota pode aparecer nos dois ambientes.</p>
    <div className="grid gap-3 lg:grid-cols-2">
     {report.environments.filter(env=>env.id==='prod'||env.id==='dev').map(env=>
       <EngineeringReport key={env.id} name={env.name} data={env.engineering}/>)}
    </div>
   </section>
   <h2 className="text-lg font-bold">Ações assistivas</h2>
   <section aria-label="Resumo da economia de IA" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <Summary icon={<Sparkles size={17}/>} label="Redução média" value={totals?.averageEstimatedTokensSaved===null?'—':number(totals?.averageEstimatedTokensSaved)} detail="unidades estimadas por ação medida"/>
    <Summary icon={<Activity size={17}/>} label="Redução estimada" value={totals?.measuredActions?number(totals.estimatedTokensSaved):"Sem medição"} detail="unidades estimadas de contexto"/>
    <Summary icon={<Database size={17}/>} label="Ações de IA concluídas" value={number(totals?.successfulActions)} detail={`${number(totals?.failedActions)} falhas no período`}/>
    <Summary icon={<TriangleAlert size={17}/>} label="Cobertura da medição" value={totals?.successfulActions?`${number(100*totals.measuredActions/totals.successfulActions)}%`:"—"} detail={`${number(totals?.measuredActions)} medidas · ${number(totals?.unmeasuredActions)} sem estimativa`}/>
   </section>
   <section aria-label="Consumo observado do provedor" className={`${panel} space-y-3`}><h2 className="text-lg font-bold">Tokens observados em ações assistivas</h2><p className="text-sm">O total informado pelo Codex soma entrada e saída. A entrada já inclui os tokens em cache. A redução de contexto é calculada separadamente.</p>{report.environments.map(env=><div key={env.id} className="text-sm"><strong>{env.name}:</strong> {env.providerUsage && !env.providerUsage.measuredActions && !env.providerUsage.unmeasuredActions ? "Sem eventos com telemetria do provedor" : env.providerUsage ? `${number(env.providerUsage.inputTokens)} entrada · ${number(env.providerUsage.cachedInputTokens)} entrada em cache · ${number(env.providerUsage.outputTokens)} saída · ${number(env.providerUsage.totalTokens)} total · ${number(env.providerUsage.measuredActions)} medidas · ${number(env.providerUsage.unmeasuredActions)} não medidas` : 'Medição indisponível'}</div>)}<p className="text-sm">O consumo do provedor em execuções de código, embeddings e sessões externas do Codex fica fora desta contagem.</p></section>
   <section aria-labelledby="ai-economy-envs" className="space-y-3"><div><h2 id="ai-economy-envs" className="text-lg font-bold">Ações assistivas por ambiente</h2><p className="text-sm text-[#626f86]">A contagem considera ações assistivas; execuções de código não entram nesta estimativa.</p></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{report.environments.map(env=><article key={env.id} className={`${panel} min-w-0`}><header className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{env.name}</h3><p className="text-xs text-[#626f86]">{env.id}</p></div><span className={`rounded-full px-2 py-1 text-xs font-semibold ${env.status==='available'?'bg-[#dcfff1] text-[#216e4e]':'bg-[#fff7d6] text-[#7f5f01]'}`}>{env.status==='available'?'Dados consultados':'Indisponível'}</span></header>{env.status==='available'?<dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-[#626f86]">Ações concluídas</dt><dd className="mt-1 font-semibold">{number(env.successfulActions)}</dd></div><div><dt className="text-xs text-[#626f86]">Média medida</dt><dd className="mt-1 font-semibold">{number(env.averageEstimatedTokensSaved)}</dd></div><div><dt className="text-xs text-[#626f86]">Total estimado</dt><dd className="mt-1 font-semibold">{env.measuredActions?number(env.estimatedTokensSaved):"Sem medição"}</dd></div><div><dt className="text-xs text-[#626f86]">Cobertura</dt><dd className="mt-1 font-semibold">{number(env.measuredActions)} / {number(env.successfulActions)}</dd></div></dl>:<p className="mt-3 break-words text-sm text-[#7f5f01]">{env.error||'Não foi possível consultar este banco agora.'}</p>}</article>)}</div></section>
   <section aria-label="Como interpretar as métricas" className={`${panel} space-y-2 text-sm`}><h2 className="font-bold">Como ler a estimativa</h2><p>A redução compara o material elegível com o contexto entregue nas execuções concluídas. O cálculo usa bytes UTF-8 como limite superior aproximado. Só o provedor pode informar o consumo de tokens.</p><p>Só entram no cálculo entregas confirmadas com as duas medidas válidas. Sem medição significa que faltam dados para comparar.</p><p className="text-xs text-[#626f86]">{totals?.availableEnvironments}/{totals?.environmentCount} ambientes consultados · janela de {report.windowDays} dias</p></section>
  </>}
 </AccessShell>;
}

function Summary({icon,label,value,detail}:{icon:React.ReactNode;label:string;value:string|number;detail:string}){return <div className={`${panel} min-w-0`}><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#626f86]">{icon}{label}</p><p className="mt-2 break-words text-2xl font-bold">{value}</p><p className="mt-2 text-xs text-[#626f86]">{detail}</p></div>}

function EngineeringReport({name,data}:{name:string;data?:Engineering|null}){
 const before=data?.originalEstimatedTokens, after=data?.compiledEstimatedTokens;
 const delta=before!=null&&after!=null?before-after:null;
 return <article className={`${panel} space-y-2 text-sm`}>
  <h3 className="font-bold">{name}</h3>
  {!data?<p>Medição indisponível</p>:<>
   <p className="text-xl font-semibold">{delta===null?'Sem medição':delta===0?'Sem redução':`${delta>0?'Redução':'Aumento'} de ${number(Math.abs(delta))} unidades${before?` (${number(Math.abs(delta)*100/before)}%)`:''}`}</p>
   {delta!==null&&<p>{number(before)} elegíveis → {number(after)} entregues <span className="text-xs">(estimativa em bytes)</span></p>}
   <p>{number(data.measuredActions)} de {number(data.successfulActions)} execuções concluídas com medição · {number(data.failedActions)} falhas</p>
   <p className="text-xs text-[#626f86]">{number(data.successfulActions-data.preparedActions)} sem compilação registrada · {number(data.preparedActions-data.measuredActions)} com compilação e sem entrega mensurável</p>
  </>}
 </article>;
}
