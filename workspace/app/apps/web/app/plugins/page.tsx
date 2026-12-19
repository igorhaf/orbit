"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Boxes, Check, PlugZap, Power, RefreshCw, Settings, ShieldCheck, Zap } from "lucide-react";
import { api, send } from "@/lib/api-client";
import type { Board, PluginCatalogItem, User } from "@/lib/api-contract";
import { getToken } from "@/lib/session";
import { AppHeader, Modal, WorkspaceSidebar } from "@/components/ui";
import {CloudflareTunnelPanel} from "@/plugins/cloudflare-tunnel/CloudflareTunnelPanel";
import {AlexaOrbitPanel} from '@/plugins/alexa-orbit/AlexaOrbitPanel';
import {MetaWhatsAppAssistantPanel} from '@/plugins/meta-whatsapp-assistant/MetaWhatsAppAssistantPanel';
import { PluginConfiguration } from "@/components/plugin-configuration";
import { PluginInstallationManager } from "@/components/plugin-installation-manager";
import { OperationalAgentManager } from "@/components/operational-agent-manager";

const boardViewPluginIds=["board-view","structured-view"];
function blocksLastBoardView(plugin:PluginCatalogItem,plugins:PluginCatalogItem[]){return boardViewPluginIds.includes(plugin.id)&&plugin.enabled&&!plugins.some(other=>other.id!==plugin.id&&boardViewPluginIds.includes(other.id)&&other.enabled)}

export default function PluginsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [boards, setBoards] = useState<Board[]>([]);
  const [plugins, setPlugins] = useState<PluginCatalogItem[]>([]);
  const [extensionIds, setExtensionIds] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<PluginCatalogItem | null>(null);
  const [configuring,setConfiguring]=useState<PluginCatalogItem|null>(null);
  const [operationalAgentsOpen,setOperationalAgentsOpen]=useState(false);
  const [oauthResult,setOauthResult]=useState<{connected:boolean;error:string}|undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toggling, setToggling] = useState<string|null>(null);
  const dark = process.env.NEXT_PUBLIC_ORBIT_THEME === "dark";

  useEffect(() => {
    if (!getToken()) {
      router.push("/");
      return;
    }
    let active = true;
    Promise.all([api<User>("/auth/me"), api<Board[]>("/boards"), api<{ plugins: PluginCatalogItem[] }>("/plugins"), api<{id:string}[]>("/extensions").catch(() => [])])
      .then(([account, allBoards, catalog, extensions]) => {
        if (!active) return;
        setUser(account);
        setBoards(allBoards);
        setPlugins(catalog.plugins);
        setExtensionIds(new Set(extensions.map(extension => extension.id)));
        const query=new URLSearchParams(window.location.search),configured=catalog.plugins.find(plugin=>plugin.id===query.get('configure'));
        if(configured){setConfiguring(configured);setOauthResult({connected:query.get('connected')==='true',error:query.get('error')||''})}
      })
      .catch((value) => { if (active) setError((value as Error).message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);

  useEffect(()=>{
    if(!getToken())return;let active=true;let request:Promise<void>|undefined;let pending=false;
    const refresh=()=>{if(request){pending=true;return;}request=Promise.all([api<{plugins:PluginCatalogItem[]}>('/plugins'),api<{id:string}[]>('/extensions').catch(()=>[])]).then(([catalog,extensions])=>{if(!active)return;setPlugins(catalog.plugins);setExtensionIds(new Set(extensions.map(extension=>extension.id)));setSelected(current=>current?catalog.plugins.find(plugin=>plugin.id===current.id)||null:null);setConfiguring(current=>current?catalog.plugins.find(plugin=>plugin.id===current.id)||null:null)}).catch(()=>undefined).finally(()=>{request=undefined;if(active&&pending){pending=false;refresh()}})};
    window.addEventListener('plugins:changed',refresh);window.addEventListener('focus',refresh);
    const timer=window.setInterval(refresh,15000);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener('plugins:changed',refresh);window.removeEventListener('focus',refresh)};
  },[]);

  async function togglePlugin(plugin:PluginCatalogItem){
    setToggling(plugin.id);setError("");
    try{await send<{enabled:boolean}>(`/plugins/${plugin.id}`,"PATCH",{enabled:!(plugin.configuredEnabled??plugin.enabled)});const catalog=await api<{plugins:PluginCatalogItem[]}>('/plugins');setPlugins(catalog.plugins);setSelected(current=>current?catalog.plugins.find(item=>item.id===current.id)||null:null);window.dispatchEvent(new Event('plugins:changed'));}
    catch(value){setError((value as Error).message)}finally{setToggling(null)}
  }

  return <div className="flex min-h-screen flex-col bg-[#f7f8fa]">
    {user && <AppHeader user={user} boards={boards} />}
    <div className="flex min-h-0 flex-1">
      {user && <WorkspaceSidebar boards={boards} onCreate={() => router.push("/boards?create=1")} onChoose={id => router.push(id ? `/board/${id}` : "/boards")} />}
      <main className="mx-auto w-full max-w-[1400px] px-4 py-7 sm:px-7 lg:px-9">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[.12em] text-[#0c66e4]"><PlugZap size={15}/> Orbita Plugins</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#172b4d]">Estenda o que a Orbita faz</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#626f86]">Ative ou desative os recursos externos e módulos internos da Orbita. Um plugin desativado deixa de contribuir com navegação, automações e ações.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2"><div className="flex items-center gap-2 rounded-lg border border-[#cce0ff] bg-[#e9f2ff] px-3 py-2 text-xs font-semibold text-[#0c66e4]"><ShieldCheck size={16}/> Catálogo seguro do sistema</div>{user?.is_root&&<button type="button" onClick={()=>router.push('/card-types')} className="min-h-11 rounded-lg bg-[#403294] px-3 py-2 text-sm font-semibold text-white">Tipos de cartão</button>}</div>
      </div>
      {(user?.is_root||user?.permissions?.includes("plugins.manage")||user?.permissions?.includes("*"))&&<PluginInstallationManager dark={dark}/>}
      {error && <div role="alert" className="mb-5 flex items-center gap-2 rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]"><span className="flex-1">{error}</span><button onClick={() => window.location.reload()} className="font-semibold underline">Tentar novamente</button></div>}
      {loading ? <div className="flex items-center justify-center rounded-xl border border-[#dfe1e6] bg-white p-16 text-sm text-[#626f86]"><RefreshCw className="mr-2 animate-spin" size={17}/> Carregando catálogo...</div> : plugins.length === 0 ? <div className="rounded-xl border border-dashed border-[#c1c7d0] bg-white p-16 text-center"><Boxes className="mx-auto mb-3 text-[#0c66e4]" size={32}/><h2 className="font-bold text-[#172b4d]">Nenhum plugin disponível</h2><p className="mt-1 text-sm text-[#626f86]">Os plugins registrados no servidor aparecerão aqui.</p></div> : <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{plugins.map(plugin => <article key={plugin.id} data-plugin-id={plugin.id} data-plugin-status={plugin.status} className="min-w-0 flex flex-col rounded-xl border border-[#dfe1e6] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-start justify-between gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e9f2ff] text-[#0c66e4]"><Boxes size={23}/></span><span className={`rounded-full px-2 py-1 text-[11px] font-bold ${plugin.enabled?'bg-[#e3fcef] text-[#216e4e]':'bg-[#f1f2f4] text-[#626f86]'}`}>{plugin.status==='blocked'?'Aguardando dependência':plugin.enabled?'Ativo':'Desativado'} · v{plugin.version}</span></div>
        <h2 className="mt-5 text-lg font-bold text-[#172b4d]">{plugin.name}</h2><p className="mt-1 font-mono text-xs text-[#626f86]">{plugin.id}</p>
        <div className="mt-5 grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg bg-[#f1f2f4] p-3"><strong className="block text-base text-[#172b4d]">{plugin.actions.length}</strong><span className="text-[#626f86]">ações</span></div><div className="rounded-lg bg-[#f1f2f4] p-3"><strong className="block text-base text-[#172b4d]">{plugin.capabilities.length}</strong><span className="text-[#626f86]">capacidades</span></div></div>
        <div className="mt-5 flex-1 space-y-2">{plugin.description&&<p className="text-sm text-[#626f86]">{plugin.description}</p>}{plugin.parentPlugin&&<p className={`text-xs ${dark?"text-[#b6c2cf]":"text-[#626f86]"}`}>Extensão filha de: {plugins.find(item=>item.id===plugin.parentPlugin)?.name||plugin.parentPlugin}</p>}{Boolean(plugin.children?.length)&&<p className={`text-xs ${dark?"text-[#b6c2cf]":"text-[#626f86]"}`}>Extensões filhas: {plugin.children!.map(id=>plugins.find(item=>item.id===id)?.name||id).join(", ")}</p>}{plugin.status==='blocked'&&Boolean(plugin.blockedBy?.length)&&<p role="status" className="rounded-lg bg-[#fff7d6] p-2 text-xs text-[#6b5200]">Suspenso por: {plugin.blockedBy!.map(id=>plugins.find(item=>item.id===id)?.name||`${id} (não instalado)`).join(", ")}. Retorna quando as bases forem reativadas, se este plugin continuar habilitado.</p>}{Boolean(plugin.dependents?.length)&&<p className="text-xs text-[#626f86]">Ao desativar, ficam indisponíveis: {plugin.dependents!.map(id=>plugins.find(item=>item.id===id)?.name||id).join(", ")}</p>}{Boolean(plugin.dependencies?.length)&&<p className="text-xs text-[#626f86]">Depende de: {plugin.dependencies!.map(id=>plugins.find(item=>item.id===id)?.name||id).join(", ")}{!plugin.enabled&&plugin.configuredEnabled&&" · indisponível enquanto a dependência estiver desativada"}</p>}{plugin.actions.slice(0, 3).map(action => <div key={action.id} className="flex items-center gap-2 text-sm text-[#44546f]"><Check size={15} className="shrink-0 text-[#22a06b]"/><span className="truncate">{action.name}</span></div>)}{plugin.actions.length > 3 && <p className="text-xs text-[#626f86]">+ {plugin.actions.length - 3} outras ações</p>}</div>
        <div className="mt-6 flex flex-wrap gap-2"><button onClick={() => void togglePlugin(plugin)} disabled={toggling===plugin.id||blocksLastBoardView(plugin,plugins)} title={blocksLastBoardView(plugin,plugins)?'Mantenha ativo pelo menos um modo de quadro.':''} className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold disabled:opacity-50 ${plugin.enabled?'border border-[#dfe1e6] text-[#44546f] hover:bg-[#f1f2f4]':'bg-[#0c66e4] text-white hover:bg-[#0055cc]'}`}><Power size={15}/>{toggling===plugin.id?'Salvando…':(plugin.configuredEnabled??plugin.enabled)?'Desativar':'Ativar'}</button><button onClick={() => plugin.id==='workspaces'?router.push('/workspaces'):setConfiguring(plugin)} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#0c66e4] px-3 py-2.5 text-sm font-semibold text-[#0c66e4] hover:bg-[#e9f2ff]"><Settings size={15}/> Configurar</button><button onClick={() => setSelected(plugin)} className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0c66e4] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#0055cc]">Ações <ArrowRight size={16}/></button></div>{blocksLastBoardView(plugin,plugins)&&<p className="mt-2 text-xs text-[#626f86]">Ao menos uma visualização de quadro precisa permanecer ativa.</p>}
        {plugin.enabled && extensionIds.has(plugin.id) && <button type="button" onClick={() => router.push(`/extensions/${plugin.id}`)} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#c1c7d0] px-3 py-2.5 text-sm font-semibold text-[#44546f] hover:bg-[#f1f2f4]">Abrir extensão <ArrowRight size={16}/></button>}
        {plugin.id==='ai' && plugin.enabled && <button type="button" onClick={() => setOperationalAgentsOpen(true)} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#c1c7d0] px-3 py-2.5 text-sm font-semibold text-[#44546f] hover:bg-[#f1f2f4]"><Settings size={16}/> Agentes operacionais</button>}
      </article>)}</div>}
      <p className="mt-8 flex items-center gap-2 text-xs text-[#626f86]"><Zap size={14} className="text-[#e2b203]"/> O estado é global nesta instalação; ações de execução ainda respeitam as permissões configuradas em cada projeto.</p>
      </main>
    </div>
    {selected && <Modal onClose={() => setSelected(null)} title={selected.name} wide theme={dark ? "dark" : "light"}><div className={`p-6 ${dark ? "text-[#dee4ea]" : "text-[#172b4d]"}`}><p className={`text-xs font-bold uppercase tracking-wide ${dark ? "text-cyan-200" : "text-[#0c66e4]"}`}>Plugin</p><h2 className="mt-1 text-xl font-bold">{selected.name}</h2><p className={`mt-1 font-mono text-xs ${dark ? "text-[#b6c2cf]" : "text-[#626f86]"}`}>{selected.id} · v{selected.version}</p><ul aria-label={`Ações de ${selected.name}`} className="mt-6 space-y-2">{selected.actions.map(action => <li key={action.id} className={`rounded-lg border p-3 ${dark ? "border-[#3b4754] bg-white/[0.02]" : "border-[#dfe1e6]"}`}><div className="flex items-center gap-2"><Check size={15} aria-hidden="true" className={dark ? "text-emerald-200" : "text-[#22a06b]"}/><strong className="text-sm">{action.name}</strong></div><p className={`mt-1 pl-6 font-mono text-xs ${dark ? "text-[#b6c2cf]" : "text-[#626f86]"}`}>{selected.id}.{action.id}</p>{action.permissions?.length ? <p className={`mt-2 pl-6 text-xs ${dark ? "text-[#b6c2cf]" : "text-[#626f86]"}`}>Permissões: {action.permissions.join(", ")}</p> : null}</li>)}</ul><button type="button" onClick={() => setSelected(null)} className={`mt-6 min-h-10 w-full rounded-lg border px-4 py-2 text-sm font-semibold ${dark ? "border-[#80909d] text-[#dee4ea] hover:bg-white/[0.05]" : "border-[#c1c7d0] text-[#172b4d] hover:bg-[#f1f2f4]"}`}>Fechar</button></div></Modal>}
    {operationalAgentsOpen && <Modal onClose={() => setOperationalAgentsOpen(false)} title="Agentes operacionais" wide theme={dark ? "dark" : "light"}><OperationalAgentManager /></Modal>}
    {configuring?.id==='meta-whatsapp-assistant'?<MetaWhatsAppAssistantPanel onClose={()=>{setConfiguring(null);window.history.replaceState(null,'','/plugins')}}/>:configuring?.id==='alexa-orbit'?<AlexaOrbitPanel onClose={()=>{setConfiguring(null);window.history.replaceState(null,'','/plugins')}}/>:configuring?.id==='cloudflare-tunnel'?<CloudflareTunnelPanel onEnabledChanged={enabled=>{setPlugins(current=>current.map(item=>item.id==='cloudflare-tunnel'?{...item,enabled}:item));}} onClose={()=>{setConfiguring(null);window.history.replaceState(null,'','/plugins')}}/>:configuring&&<PluginConfiguration key={configuring.id} plugin={configuring} oauthResult={oauthResult} onClose={()=>{setConfiguring(null);setOauthResult(undefined);window.history.replaceState(null,'','/plugins')}}/>}
  </div>;
}
