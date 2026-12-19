'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Settings2} from 'lucide-react';
import { api } from '@/lib/api-client';
import type { PluginCatalogItem } from '@/lib/api-contract';

type ModuleSetting={id:string;label:string;description?:string;href?:string};
export function ConfigurationModules(){
 const [modules,setModules]=useState<Array<{plugin:PluginCatalogItem;settings:ModuleSetting[]}>>([]);
 useEffect(()=>{let active=true;api<{plugins:PluginCatalogItem[]}>('/plugins').then(result=>{if(!active)return;setModules(result.plugins.filter(plugin=>plugin.parentPlugin==='settings'&&plugin.enabled).map(plugin=>({plugin,settings:Array.isArray(plugin.contributions?.settings)?plugin.contributions.settings as ModuleSetting[]:[]})).filter(item=>item.settings.length>0))}).catch(()=>undefined);return()=>{active=false}},[]);
 if(!modules.length)return null;
 return <section className="mb-6"><h2 className="mb-3 text-lg font-bold">Configurações por produto</h2><div className="grid gap-3 md:grid-cols-2">{modules.flatMap(({plugin,settings})=>settings.map(setting=><article key={`${plugin.id}:${setting.id}`} className="rounded-xl border border-[#dfe1e6] bg-white p-4 shadow-sm"><h3 className="flex items-center gap-2 font-semibold"><Settings2 size={17}/>{setting.label}</h3>{setting.description&&<p className="mt-1 text-sm text-[#626f86]">{setting.description}</p>}{setting.href&&<Link className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-[#0c66e4] underline" href={setting.href}>Abrir configuração</Link>}</article>))}</div></section>;
}
