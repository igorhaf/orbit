'use client';

import {useCallback,useEffect,useState} from 'react';
import {Activity,CheckCircle2,ExternalLink,GitBranch,Lock,RefreshCw,Server,TriangleAlert} from 'lucide-react';
import {AccessShell,accessButton as button,accessPanel as panel} from '@/components/access-shell';
import {useConfirmModal} from '@/components/ui';
import {usePluginAvailability} from '@/lib/plugin-availability';
import {api,send,type User} from '@/lib/api';

type Container={name:string;state:string;health:string};
type Environment={id:string;name:string;upstream?:string;protected:boolean;reason?:string;branch:string;head?:string;dirty?:boolean;port:number;error?:string;runtime?:{core:{version:string;pluginApiVersion:number}|null;pendingBootstrap?:boolean;plugins?:Array<{id:string;version:string}>};installed?:{installedAt:string;sourceHead:string}|null;containers?:Container[]};
type Job={id:string;target:string;operation:string;status:string;createdAt:string;updatedAt:string};
type State={environments:Environment[];jobs:Job[]};
function environmentHealth(env:Environment){
 if(env.protected)return {label:'Protegido',tone:'amber' as const};
 if(env.error)return {label:'Falha de leitura',tone:'red' as const};
 const containers=env.containers||[];
 if(!containers.length)return {label:'Sem telemetria',tone:'neutral' as const};
 if(containers.some(container=>container.state==='missing'||container.health==='unhealthy'))return {label:'Atenção',tone:'red' as const};
 if(containers.every(container=>container.state==='running'&&container.health==='healthy'))return {label:'Saudável',tone:'green' as const};
 return {label:'Parcial',tone:'amber' as const};
}
function toneClass(tone:'green'|'amber'|'red'|'neutral'){
 return tone==='green'?'border-[#abf5d1] bg-[#dcfff1] text-[#216e4e]':tone==='amber'?'border-[#f5cd47] bg-[#fff7d6] text-[#7f5f01]':tone==='red'?'border-[#ffbdad] bg-[#ffebe6] text-[#ae2a19]':'border-[#dfe1e6] bg-[#f1f2f4] text-[#44546f]';
}
function Summary({label,value,detail,tone='neutral'}:{label:string;value:string|number;detail:string;tone?:'green'|'amber'|'red'|'neutral'}){
 return <div className="min-w-0 rounded-xl border border-[#dfe1e6] bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wide text-[#626f86]">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p><p className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${toneClass(tone)}`}>{detail}</p></div>;
}

export default function EnvironmentsPage(){
 const availability=usePluginAvailability();
 const canRead=availability.enabled('environment-management','environments.read');
 const canManage=availability.enabled('environment-management','environments.manage');
 const [user,setUser]=useState<User|null>(null),[state,setState]=useState<State>({environments:[],jobs:[]}),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const {confirm,confirmationModal}=useConfirmModal();
 useEffect(()=>{let active=true;void api<User>('/auth/me').then(value=>{if(active)setUser(value)}).catch(()=>undefined);return()=>{active=false}},[]);
 const refresh=useCallback(async()=>{setState(await api<State>('/environment-management'))},[]);
 useEffect(()=>{if(!canRead)return;let active=true,inFlight=false;const load=async()=>{if(inFlight)return;inFlight=true;try{const data=await api<State>('/environment-management');if(active)setState(data)}catch(cause){if(active)setError((cause as Error).message)}finally{inFlight=false}};void load();const timer=window.setInterval(()=>void load(),5000);return()=>{active=false;clearInterval(timer)}},[canRead]);
 async function validate(env:Environment){setBusy(env.id);setError('');try{await send('/environment-management/jobs','POST',{target:env.id,operation:'check'});await refresh()}catch(cause){setError((cause as Error).message)}finally{setBusy('')}}
 const healthyCount=state.environments.filter(env=>environmentHealth(env).tone==='green').length;
 const attentionCount=state.environments.filter(env=>['amber','red'].includes(environmentHealth(env).tone)).length;
 const runningCount=state.jobs.filter(job=>!['success','failed','blocked','interrupted','recovery_required','recovered'].includes(job.status)).length;
 return <AccessShell user={user} title="Ambientes">
  <div className="flex flex-wrap items-end justify-between gap-4"><p className="max-w-3xl text-sm text-[#626f86]">Estado, compatibilidade e operações do ciclo de vida em um só lugar. Os dados e as configurações continuam isolados por ambiente.</p><div className="flex flex-wrap gap-2"><a href="/release-pipeline" className={`${button} !bg-[#44546f]`}>Pipeline Forge → Produção</a><button className={`${button} !bg-[#44546f]`} disabled={Boolean(busy)} onClick={()=>{setBusy('refresh');void refresh().catch(cause=>setError((cause as Error).message)).finally(()=>setBusy(''))}}><RefreshCw size={15} className="mr-2 inline"/>Atualizar estado</button></div></div>
  {error&&<p role="alert" className="rounded-lg bg-[#ffebe6] p-4 text-[#ae2a19]">{error}</p>}
  {!availability.ready?<p>Carregando permissões…</p>:!canRead?<p className={panel}>A gestão de ambientes não está disponível para seu perfil nesta instância.</p>:<>
   <section aria-label="Resumo dos ambientes" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Summary label="Ambientes" value={state.environments.length} detail="No catálogo do Control"/><Summary label="Saudáveis" value={healthyCount} detail="Todos os serviços verificados" tone={healthyCount?'green':'neutral'}/><Summary label="Precisam de atenção" value={attentionCount} detail="Proteção, falha ou estado parcial" tone={attentionCount?'amber':'neutral'}/><Summary label="Operações em andamento" value={runningCount} detail="Atualizado automaticamente" tone={runningCount?'amber':'neutral'}/></section>
   <section aria-labelledby="environment-list-title" className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 id="environment-list-title" className="text-lg font-bold">Ambientes cadastrados</h2><p className="text-sm text-[#626f86]">Acompanhe saúde, versão e ações de cada ambiente no mesmo cartão.</p></div><span className="flex items-center gap-2 text-xs text-[#626f86]"><Activity size={15}/>Atualização a cada 5 segundos</span></div>
    <div className="grid gap-4 xl:grid-cols-2">{state.environments.map(env=>{const health=environmentHealth(env),upstreamName=state.environments.find(item=>item.id===env.upstream)?.name||env.upstream,pluginCount=env.runtime?.plugins?.length||0;return <article key={env.id} className={`${panel} flex min-w-0 flex-col gap-4`}>
     <header className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Server size={19}/><h3 className="text-xl font-bold">{env.name}</h3><span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${toneClass(health.tone)}`}>{health.label}</span></div><p className="mt-1 text-sm text-[#626f86]">{upstreamName?`Recebe atualizações de ${upstreamName}`:'Origem das evoluções da Orbita'}</p></div><a href={`http://${typeof window==='undefined'?'localhost':window.location.hostname}:${env.port}`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#c1c7d0] px-3 py-2 text-sm font-semibold hover:bg-[#f7f8fa]">Abrir aplicação <ExternalLink size={14}/></a></header>
     <div className="grid gap-2 sm:grid-cols-3"><div className="rounded-lg bg-[#f7f8fa] p-3"><p className="text-xs text-[#626f86]">Código</p><p className="mt-1 flex items-center gap-1.5 text-sm font-semibold"><GitBranch size={14}/>{env.branch}</p><p className="mt-1 truncate font-mono text-xs text-[#626f86]">{env.head?.slice(0,12)||'Commit indisponível'}</p><p className={`mt-1 text-xs ${env.dirty?'font-semibold text-[#ae2a19]':'text-[#216f4e]'}`}>{env.dirty?'Alterações locais pendentes':'Checkout limpo'}</p></div><div className="rounded-lg bg-[#f7f8fa] p-3"><p className="text-xs text-[#626f86]">Core</p><p className="mt-1 text-sm font-semibold">{env.runtime?.core?.version||'Aguardando inventário'}</p><p className="mt-1 text-xs text-[#626f86]">{env.runtime?.core?`API de plugins ${env.runtime.core.pluginApiVersion}`:'Compatibilidade não registrada'}</p></div><div className="rounded-lg bg-[#f7f8fa] p-3"><p className="text-xs text-[#626f86]">Serviços</p><p className="mt-1 text-sm font-semibold">{env.containers?.length?`${env.containers.filter(container=>container.state==='running').length}/${env.containers.length} em execução`:'Sem telemetria'}</p><p className="mt-1 text-xs text-[#626f86]">{env.containers?.filter(container=>container.health==='healthy').length||0} saudáveis</p></div></div>
     {env.error&&<p role="status" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">Não foi possível ler o estado: {env.error}</p>}{env.protected&&<p className="flex items-start gap-2 rounded-lg bg-[#fff7d6] p-3 text-sm text-[#7f5f01]"><Lock size={16} className="mt-0.5 shrink-0"/>{env.reason||'Operações estão temporariamente bloqueadas neste ambiente.'}</p>}
     <details className="rounded-lg border border-[#dfe1e6]"><summary className="min-h-11 cursor-pointer px-3 py-3 text-sm font-semibold">Detalhes técnicos e serviços</summary><div className="space-y-3 border-t border-[#dfe1e6] p-3">{env.containers?.length?<ul className="grid gap-2 sm:grid-cols-2">{env.containers.map(container=><li key={container.name} className="flex min-w-0 items-start gap-2 rounded-lg bg-[#f7f8fa] p-2 text-xs"><span className="mt-0.5">{container.health==='healthy'?<CheckCircle2 size={14} className="text-[#216f4e]"/>:<TriangleAlert size={14} className="text-[#b65c02]"/>}</span><span className="min-w-0"><span className="block break-all font-medium">{container.name}</span><span className="text-[#626f86]">{container.health==='healthy'?'Saudável':container.health==='unknown'?container.state:`${container.state} · ${container.health}`}</span></span></li>)}</ul>:<p className="text-sm text-[#626f86]">Este ambiente não reporta containers ao Control.</p>}{env.runtime?.pendingBootstrap&&<p className="rounded-lg bg-[#fff7d6] p-2 text-xs text-[#7f5f01]">Inventário inicial de compatibilidade pendente.</p>}{pluginCount>0&&<p className="text-xs text-[#626f86]">{pluginCount} plugins registrados na versão reportada.</p>}{env.installed&&<p className="text-xs text-[#626f86]">Última atualização registrada em {new Date(env.installed.installedAt).toLocaleString('pt-BR')} · origem {env.installed.sourceHead.slice(0,12)}</p>}</div></details>
     <footer className="mt-auto flex flex-wrap gap-2 border-t border-[#dfe1e6] pt-3">{canManage&&<button className={button} disabled={Boolean(busy)||env.protected} onClick={()=>confirm({title:`Validar ${env.name}`,description:'Executar build e testes no código atual. A aplicação permanece disponível.',confirmLabel:'Validar',destructive:false},()=>validate(env))}>Validar código</button>}{busy===env.id&&<span className="self-center text-sm text-[#626f86]">Validando…</span>}</footer>
    </article>})}</div>
   </section>
  </>}{confirmationModal}</AccessShell>;
}
