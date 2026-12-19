'use client';

import {useEffect,useState} from 'react';
import {Activity,Database,RefreshCw,Sparkles} from 'lucide-react';
import {AccessShell,accessPanel as panel} from '@/components/access-shell';
import {AuthScreen} from '@/components/auth-screen';
import {OrbitLoadingState} from '@/components/orbit-loading-state';
import { api } from '@/lib/api-client';
import { clearSession, getToken, getUser } from '@/lib/session';
import type { User } from '@/lib/api-contract';

type Metric={status:'available'|'unavailable'|'partial';[key:string]:unknown};
type Environment={id:string;name:string;status:'available'|'partial'|'unavailable';databaseConnected:boolean;embeddingsEnabled:boolean;ai:{mode:'none'|'assistive'|'development';enabled:boolean|null};projectRetrieval:Metric;dynamicSearch:Metric;domainAssistant:Metric;vectorStore:Metric;activity:{status:string;cardExecutions:Metric;aiExecutions:Metric;aiComments:Metric};architecture:Record<string,Metric>};
type KnowledgeBank={status:'available'|'unavailable';indexedAt?:string;documents?:number;chunks?:number;uniqueBodies?:number;databaseBytes?:number;scopes?:Array<{runtime:string;documents:number;chunks:number}>};
type Report={knowledgeBank?:KnowledgeBank;window:string;observedAt:string;sharedPackages:{runtimes:number;core:string|null;ui:string|null};environments:Environment[]};
const fmt=(n:unknown)=>typeof n==='number'?new Intl.NumberFormat('pt-BR').format(n):'—';
const statusLabel=(value:string)=>value==='available'?'Disponível':value==='partial'?'Parcial':'Indisponível';
const card=(title:string,metric:Metric)=><div className="rounded-lg bg-[#f7f8fa] p-3" key={title}><p className="text-xs text-[#626f86]">{title}</p><p className="mt-1 text-sm font-semibold">{statusLabel(metric.status)}</p><p className="mt-1 text-xs text-[#626f86]">{Object.entries(metric).filter(([key,value])=>key!=='status'&&typeof value==='number').slice(0,4).map(([key,value])=>`${key.replaceAll('_',' ')} ${fmt(value)}`).join(' · ')||'Sem eventos no período'}</p></div>;
export default function RagMonitoringPage(){
 const [user,setUser]=useState<User|null>(null),[sessionResolved,setSessionResolved]=useState(false),[report,setReport]=useState<Report|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;const cached=getUser();if(!getToken()){queueMicrotask(()=>{if(active)setSessionResolved(true)});return()=>{active=false}}void api<User>('/auth/me').then(value=>{if(active)setUser(value)}).catch(error=>{if(!active)return;const status=(error as Error&{status?:number}).status;if(status===401||status===403)clearSession();else if(cached)setUser(cached)}).finally(()=>{if(active)setSessionResolved(true)});return()=>{active=false}},[]);
 useEffect(()=>{let active=true,inFlight=false;const load=async()=>{if(inFlight)return;inFlight=true;try{const result=await api<Report>('/environment-management/rag');if(active){setReport(result);setError('')}}catch(cause){if(active)setError((cause as Error).message)}finally{inFlight=false}};void load();const timer=window.setInterval(()=>void load(),10000);return()=>{active=false;clearInterval(timer)}},[]);
 if(!sessionResolved)return <OrbitLoadingState/>;
 if(!user)return <AuthScreen onDone={setUser}/>;
 return <AccessShell user={user} title="Monitoramento RAG">
  <header><p className="max-w-3xl text-sm text-[#626f86]">Telemetria somente leitura dos sistemas de recuperação, contexto e atividade de IA nos produtos Orbita.</p>{report&&<p className="mt-1 text-xs text-[#626f86]">Observado em {new Date(report.observedAt).toLocaleString('pt-BR')} · atualização automática a cada 10 segundos</p>}</header>
  {error&&<p role="alert" className="rounded-lg bg-[#ffebe6] p-4 text-sm text-[#ae2a19]">Não foi possível consultar os ambientes: {error}</p>}
  {!report&&!error&&<p className={panel}>Conectando às fontes de telemetria…</p>}
  {report&&<>
   <section className="grid gap-3 sm:grid-cols-3"><Summary icon={<Database size={17}/>} label="Produtos monitorados" value={report.environments.length} detail="bancos isolados consultados"/><Summary icon={<Activity size={17}/>} label="Fontes disponíveis" value={report.environments.filter(env=>env.status==='available').length} detail="telemetria consultada"/><Summary icon={<Sparkles size={17}/>} label="Pacote Core" value={report.sharedPackages.core||'—'} detail={`${report.sharedPackages.runtimes} runtimes`}/></section>
   <KnowledgeBankCard bank={report.knowledgeBank}/>
   <section className="space-y-3"><h2 className="text-lg font-bold">Estado RAG por produto</h2><div className="grid gap-4 xl:grid-cols-2">{report.environments.map(env=><article key={env.id} className={`${panel} min-w-0 space-y-3`}><header className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{env.name}</h3><p className="text-xs text-[#626f86]">{env.id}</p></div><div className="flex flex-wrap gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${env.status==='available'?'bg-[#dcfff1] text-[#216e4e]':env.status==='partial'?'bg-[#fff7d6] text-[#7f5f01]':'bg-[#e9f2ff] text-[#0c66e4]'}`}>{statusLabel(env.status)}</span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${env.ai.mode==='none'?'bg-[#e9f2ff] text-[#0c66e4]':'bg-[#dcfff1] text-[#216e4e]'}`}>{env.ai.mode==='none'?'IA não habilitada':env.ai.mode==='assistive'?'IA assistiva':'IA de desenvolvimento'}</span></div></header><div className="grid grid-cols-2 gap-2 text-sm"><div className="rounded-lg bg-[#f7f8fa] p-3"><p className="text-xs text-[#626f86]">Banco</p><p className="mt-1 font-semibold">{env.databaseConnected?'Conectado':'Indisponível'}</p></div><div className="rounded-lg bg-[#f7f8fa] p-3"><p className="text-xs text-[#626f86]">Embeddings</p><p className="mt-1 font-semibold">{env.embeddingsEnabled?'Habilitados':'Desabilitados'}</p></div></div>{env.ai.mode!=='none'&&<><h4 className="text-sm font-bold">Recuperação e contexto</h4><div className="grid gap-2 sm:grid-cols-2">{card('Recuperação lexical',env.projectRetrieval)}{card('Busca dinâmica',env.dynamicSearch)}{card('Assistente de domínio',env.domainAssistant)}{card('Armazenamento vetorial',env.vectorStore)}</div><h4 className="text-sm font-bold">Atividade e arquitetura</h4><div className="grid gap-2 sm:grid-cols-2">{card('Execuções de cards',env.activity.cardExecutions)}{card('Execuções de IA',env.activity.aiExecutions)}{card('Comentários de IA',env.activity.aiComments)}{Object.entries(env.architecture).slice(0,3).map(([key,value])=>card(key.replaceAll(/([A-Z])/g,' $1'),value))}</div></>}</article>)}</div></section>
   <p className="flex items-center gap-2 text-xs text-[#626f86]"><RefreshCw size={13}/>Consultas read-only. Produtos sem IA não exibem sistemas RAG.</p>
  </>}
 </AccessShell>;
}
function Summary({icon,label,value,detail}:{icon:React.ReactNode;label:string;value:string|number;detail:string}){return <div className={`${panel} min-w-0`}><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#626f86]">{icon}{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-[#626f86]">{detail}</p></div>}


function KnowledgeBankCard({ bank }: { bank?: KnowledgeBank }) {
 const names: Record<string,string> = {dev:'Forge',prod:'Workspace',rumo:'Rumo','gastro-oceanica':'Gastro Oceânica',shared:'Compartilhado'};
 return <section aria-label="Banco de conhecimento OKE" className={`${panel} space-y-3`}>
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Banco de conhecimento OKE</h2><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${bank?.status==='available'?'bg-[#dcfff1] text-[#216e4e]':'bg-[#fff7d6] text-[#7f5f01]'}`}>{bank?.status==='available'?'Disponível':'Indisponível'}</span></div>
  {bank?.status==='available'&&<><div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-sm">{[
    ['Fontes',fmt(bank.documents)],['Trechos',fmt(bank.chunks)],['Trechos únicos',fmt(bank.uniqueBodies)],['Banco local',typeof bank.databaseBytes==='number'?`${(bank.databaseBytes/1048576).toFixed(1)} MiB`:'—'],
   ].map(([label,value])=><div key={label} className="rounded-lg bg-[#f7f8fa] p-3"><p className="text-xs text-[#626f86]">{label}</p><p className="mt-1 font-semibold">{value}</p></div>)}</div>
   {bank.indexedAt&&<p className="text-xs text-[#626f86]">Indexado em {new Date(bank.indexedAt).toLocaleString('pt-BR')}</p>}
   {!!bank.scopes?.length&&<div className="overflow-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-[#dfe1e6]"><th className="p-2">Escopo</th><th className="p-2 text-right">Fontes</th><th className="p-2 text-right">Trechos</th></tr></thead><tbody>{bank.scopes.map(scope=><tr key={scope.runtime} className="border-b border-[#dfe1e6]"><td className="p-2">{names[scope.runtime]||scope.runtime}</td><td className="p-2 text-right tabular-nums">{fmt(scope.documents)}</td><td className="p-2 text-right tabular-nums">{fmt(scope.chunks)}</td></tr>)}</tbody></table></div>}
  </>}
 </section>;
}
