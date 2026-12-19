"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine, Boxes, LoaderCircle, PackageCheck, Search } from "lucide-react";
import { api, send } from "@/lib/api-client";
import type { Board, User } from "@/lib/api-contract";
import { getToken } from "@/lib/session";
import { AppHeader, WorkspaceSidebar } from "@/components/ui";

type StorePlugin={id:string;name:string;version:string;description?:string;dependencies:string[];parentPlugin?:string|null;coreCompatibility?:unknown};
type PluginSelection={action:"install"|"remove";boardIds:string[]};

export default function PluginStorePage(){
  const router=useRouter();
  const [user,setUser]=useState<User|null>(null);
  const [boards,setBoards]=useState<Board[]>([]);
  const [plugins,setPlugins]=useState<StorePlugin[]>([]);
  const [demands,setDemands]=useState<Record<string,PluginSelection>>({});
  const [search,setSearch]=useState("");
  const [loading,setLoading]=useState(true);
  const [submitting,setSubmitting]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  useEffect(()=>{
    if(!getToken()){router.push("/");return;}
    let active=true;
    Promise.all([api<User>("/auth/me"),api<Board[]>("/boards"),api<{plugins:StorePlugin[]}>("/plugin-store/catalog")])
      .then(([account,allBoards,catalog])=>{
        if(!active)return;
        setUser(account);
        const available=allBoards.filter(board=>!board.closed_at&&!board.is_inbox&&!board.is_collection&&Boolean(board.project_environment_id));
        setBoards(available);
        setPlugins(catalog.plugins||[]);
      })
      .catch(value=>{if(active)setError((value as Error).message||"Não foi possível carregar a Loja do Forge.")})
      .finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[router]);

  const visible=useMemo(()=>{
    const query=search.trim().toLocaleLowerCase("pt-BR");
    return plugins.filter(plugin=>!query||`${plugin.name} ${plugin.id} ${plugin.description||""}`.toLocaleLowerCase("pt-BR").includes(query));
  },[plugins,search]);
  const chosen=Object.entries(demands).flatMap(([pluginId,selection])=>selection.boardIds.map(targetBoardId=>({pluginId,action:selection.action,boardId:targetBoardId})));

  async function createDemands(){
    if(!chosen.length)return;
    setSubmitting(true);setError("");setNotice("");
    try{
      const result=await send<{demands:Array<{id:string;title:string;pluginId:string;action:string}>}>("/plugin-store/demands","POST",{changes:chosen});
      setNotice(`${result.demands.length} demanda(s) criada(s) nos quadros dos projetos selecionados. Abra e execute os cartões; o processamento de código é encaminhado ao Forge.`);
      setDemands({});
    }catch(value){setError((value as Error).message||"Não foi possível registrar as demandas.")}
    finally{setSubmitting(false)}
  }

  function choose(pluginId:string,action:"install"|"remove"){
    setDemands(current=>{const next={...current};const existing=next[pluginId];if(existing?.action===action){delete next[pluginId];return next;}next[pluginId]={action,boardIds:existing?.boardIds.length?existing.boardIds:boards.slice(0,1).map(board=>board.id)};return next});
  }
  function selectProjects(pluginId:string,boardIds:string[]){
    setDemands(current=>{const existing=current[pluginId];if(!existing)return current;return {...current,[pluginId]:{...existing,boardIds}}});
  }

  return <div className="flex min-h-screen flex-col bg-[#f7f8fa]">
    {user&&<AppHeader user={user} boards={boards}/>}
    <div className="flex min-h-0 flex-1">
      {user&&<WorkspaceSidebar boards={boards} onCreate={()=>router.push("/boards?create=1")} onChoose={id=>router.push(id?`/board/${id}`:"/boards")}/>}
      <main className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-7 lg:px-9">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[.12em] text-[#0c66e4]"><Boxes size={15}/> Orbita · Forge</p>
            <h1 className="text-3xl font-bold tracking-tight text-[#172b4d]">Loja de plugins</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#626f86]">Escolha plugins e o projeto de destino. Cada seleção cria uma demanda no quadro desse produto; a execução pelo Forge concilia dependências e trabalha com os arquivos físicos versionados do plugin.</p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-[#cce0ff] bg-[#e9f2ff] px-3 py-2 text-xs font-semibold text-[#0c66e4]"><PackageCheck size={16}/> Catálogo consultado no Forge</div>
        </div>

        {error&&<div role="alert" className="mb-5 rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</div>}
        {notice&&<div role="status" className="mb-5 rounded-lg bg-[#e3fcef] p-3 text-sm font-medium text-[#216e4e]">{notice}</div>}

        <section className="mb-5 grid gap-4 rounded-xl border border-[#dfe1e6] bg-white p-4 sm:grid-cols-[minmax(240px,1fr)_minmax(240px,2fr)_auto] sm:items-end">
          <div className="text-sm leading-5 text-[#626f86]">Selecione um ou mais projetos dentro de cada plugin. Cada combinação cria um cartão no quadro daquele ambiente.</div>
          <label className="block text-sm font-semibold text-[#172b4d]">Buscar no catálogo
            <span className="mt-2 flex min-h-11 items-center gap-2 rounded-lg border border-[#c1c7d0] px-3"><Search size={16} className="text-[#626f86]"/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Nome, ID ou descrição" className="w-full bg-transparent text-sm font-normal outline-none"/></span>
          </label>
          <button type="button" onClick={()=>void createDemands()} disabled={loading||submitting||!chosen.length} className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0c66e4] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
            {submitting?<LoaderCircle size={16} className="animate-spin"/>:<PackageCheck size={16}/>}Criar {chosen.length||""} demanda{chosen.length===1?"":"s"}
          </button>
        </section>

        {!loading&&!boards.length&&<div className="mb-5 rounded-lg border border-[#ffdf9e] bg-[#fff7d6] p-4 text-sm text-[#6b5200]">Não há quadro ativo vinculado a um projeto. Vincule o ambiente a um projeto antes de criar demandas.</div>}
        {loading?<div className="flex min-h-48 items-center justify-center rounded-xl border border-[#dfe1e6] bg-white text-sm text-[#626f86]"><LoaderCircle size={18} className="mr-2 animate-spin"/>Consultando o catálogo do Forge…</div>:<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map(plugin=>{
            const selection=demands[plugin.id];
            const action=selection?.action;
            return <article key={plugin.id} className="flex min-w-0 flex-col rounded-xl border border-[#dfe1e6] bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e9f2ff] text-[#0c66e4]"><Boxes size={21}/></span><span className="rounded-full bg-[#f1f2f4] px-2 py-1 text-[11px] font-bold text-[#44546f]">Forge · v{plugin.version}</span></div>
              <h2 className="mt-4 text-lg font-bold text-[#172b4d]">{plugin.name}</h2><p className="mt-1 font-mono text-xs text-[#626f86]">{plugin.id}</p>
              {plugin.description&&<p className="mt-3 text-sm leading-5 text-[#626f86]">{plugin.description}</p>}
              {plugin.parentPlugin&&<p className="mt-3 text-xs text-[#626f86]">Plugin base: {plugin.parentPlugin}</p>}
              <p className="mt-2 text-xs text-[#626f86]">Dependências: {plugin.dependencies.length?plugin.dependencies.join(", "):"nenhuma declarada"}</p>
              {selection&&<label className="mt-4 block text-xs font-semibold text-[#172b4d]">Projetos de destino
                <select multiple size={Math.min(Math.max(boards.length,2),5)} value={selection.boardIds} onChange={event=>selectProjects(plugin.id,Array.from(event.target.selectedOptions,option=>option.value))} className="mt-2 min-h-24 w-full rounded-lg border border-[#c1c7d0] bg-white p-2 text-sm font-normal">
                  {boards.map(board=><option key={board.id} value={board.id}>{board.project_environment_name||board.project_environment_id} · {board.title}</option>)}
                </select>
              </label>}
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button type="button" aria-pressed={action==="install"} onClick={()=>choose(plugin.id,"install")} className={`flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-semibold ${action==="install"?"border-[#216e4e] bg-[#e3fcef] text-[#216e4e]":"border-[#c1c7d0] text-[#44546f] hover:bg-[#f1f2f4]"}`}><ArrowDownToLine size={15}/>Habilitar</button>
                <button type="button" aria-pressed={action==="remove"} onClick={()=>choose(plugin.id,"remove")} className={`flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-semibold ${action==="remove"?"border-[#ae2a19] bg-[#ffebe6] text-[#ae2a19]":"border-[#c1c7d0] text-[#44546f] hover:bg-[#f1f2f4]"}`}><ArrowUpFromLine size={15}/>Remover</button>
              </div>
            </article>;
          })}
          {!visible.length&&<div className="col-span-full rounded-xl border border-dashed border-[#c1c7d0] bg-white p-12 text-center text-sm text-[#626f86]">Nenhum plugin corresponde à busca.</div>}
        </div>}
        <p className="mt-6 text-xs leading-5 text-[#626f86]">A Loja cria somente a demanda no quadro selecionado; ela não altera o checkout do produto. Quando o cartão for executado, o Forge deverá copiar ou remover arquivos físicos versionados, conciliar dependências e atualizar os metadados de exportação. Configurações e credenciais permanecem no painel do produto e não são copiadas pela Loja.</p>
      </main>
    </div>
  </div>;
}
