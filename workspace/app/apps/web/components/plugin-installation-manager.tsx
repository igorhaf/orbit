"use client";

import { useEffect, useState } from "react";
import { api, send } from "@/lib/api-client";

type Installation = {
  id: string;
  name: string;
  version: string;
  installed: boolean;
  enabled: boolean;
  configuredEnabled: boolean;
  dependencies: string[];
  dependents: string[];
  unavailableDependencies: string[];
  removalProtection: string | null;
};
type InstallationCatalog = { writable: boolean; plugins: Installation[] };

export function PluginInstallationManager({dark=false}:{dark?:boolean}) {
  const [open,setOpen]=useState(false);
  const [catalog,setCatalog]=useState<InstallationCatalog|null>(null);
  const [selectedId,setSelectedId]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const selected=catalog?.plugins.find(plugin=>plugin.id===selectedId);

  useEffect(()=>{
    if(!open)return;
    let active=true;
    let pending:Promise<void>|undefined;
    let refreshAgain=false;
    const load=()=>{
      if(pending){refreshAgain=true;return;}
      pending=api<InstallationCatalog>("/plugins/lifecycle").then(value=>{
        if(!active)return;
        setCatalog(value);
        setSelectedId(current=>value.plugins.some(plugin=>plugin.id===current)?current:value.plugins[0]?.id??"");
      }).catch(value=>{if(active)setError((value as Error).message)}).finally(()=>{pending=undefined;if(active&&refreshAgain){refreshAgain=false;load()}});
    };
    load();
    window.addEventListener("plugins:changed",load);
    return ()=>{active=false;window.removeEventListener("plugins:changed",load)};
  },[open]);

  async function changeInstallation(plugin:Installation) {
    setBusy(true);setError("");setNotice("");
    try {
      const result=await send<{id:string;installed:boolean;order:string[];enabled:boolean}>("/plugins/lifecycle","POST",{
        id:plugin.id,installed:!plugin.installed,expectedVersion:plugin.version,
      });
      setCatalog(current=>current?{...current,plugins:current.plugins.map(item=>result.order.includes(item.id)?{...item,installed:result.installed,enabled:item.id===result.id?result.enabled:item.enabled}:item)}:current);
      setNotice(result.installed?"Instalação concluída.":"Instalação removida. Dados e configuração preservados.");
      window.dispatchEvent(new Event("plugins:changed"));
    } catch(value) {setError((value as Error).message)}
    finally {setBusy(false)}
  }

  const blocked=selected?.installed?Boolean(selected.removalProtection):Boolean(selected?.unavailableDependencies.length);
  const surface=dark?"border-[#3b4655] bg-[#222a35] text-[#dee4ea]":"border-[#dfe1e6] bg-white text-[#172b4d]";
  const muted=dark?"text-[#b6c2cf]":"text-[#626f86]";
  return <details className={`mb-5 rounded-xl border p-4 ${surface}`} onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">Instalação de plugins</summary>
    {open&&<div className="mt-4 space-y-3 text-sm">
      <p className={muted}>Gerencie os pacotes disponíveis neste ambiente. A instalação preserva as configurações e a remoção preserva os dados.</p>
      {error&&<p role="alert" className="text-[#c9372c]">{error}</p>}
      {notice&&<p role="status" className={muted}>{notice}</p>}
      {!catalog&&!error&&<p>Carregando pacotes...</p>}
      {catalog&&<div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1">Plugin
          <select className={`mt-1 block min-h-11 w-full rounded-md border px-3 ${surface}`} value={selectedId} onChange={event=>setSelectedId(event.target.value)} disabled={busy}>
            {catalog.plugins.map(plugin=><option key={plugin.id} value={plugin.id}>{plugin.name} · {plugin.version} · {plugin.installed?"Instalado":"Disponível"}</option>)}
          </select>
        </label>
        {selected&&<button type="button" onClick={()=>void changeInstallation(selected)} disabled={busy||!catalog.writable||blocked} className="min-h-11 rounded-md bg-[#0c66e4] px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
          {busy?"Processando...":selected.installed?"Remover instalação":"Instalar"}
        </button>}
      </div>}
      {selected&&<div className={`space-y-1 ${muted}`}>
        <p>{selected.installed?(selected.enabled?"Ativo":selected.configuredEnabled?"Bloqueado por dependências":"Desativado"):"Disponível para instalação"}</p>
        {selected.dependencies.length>0&&<p>Dependências · {selected.dependencies.join(", ")}</p>}
        {selected.installed&&selected.dependents.length>0&&<p>Dependentes que ficarão bloqueados após a remoção · {selected.dependents.join(", ")}</p>}
        {selected.removalProtection&&<p>{selected.removalProtection}</p>}
        {selected.unavailableDependencies.length>0&&<p>Dependências indisponíveis · {selected.unavailableDependencies.join(", ")}</p>}
      </div>}
      {catalog&&!catalog.writable&&<p role="status" className={muted}>A instalação depende do mecanismo autorizado de configuração deste ambiente.</p>}
    </div>}
  </details>;
}
