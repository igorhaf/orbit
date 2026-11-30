'use client';
import {createContext,useContext,useEffect,useState,ReactNode} from 'react';
import Image from 'next/image';
import {api} from '@/lib/api';
import {NavigationAnnouncer} from './navigation-announcer';

export type WorkspaceBrand={public_name:string|null;logo_url:string|null;primary_color:string;accent_color:string};
export type AppBrand={app_name:string;icon_kind:'orbit'|'tree_of_life'|'custom';custom_icon_data:string|null;login_tagline:string;login_description:string;login_benefits:string[];workspace?:WorkspaceBrand|null};
const defaultBrand:AppBrand={app_name:"Suindá",icon_kind:'orbit',custom_icon_data:null,login_tagline:"Aprendizagem, docência e gestão acadêmica.",login_description:"Uma plataforma de aprendizagem organizada em trilhas, turmas e acompanhamento.",login_benefits:["Trilhas de aprendizagem", "Trabalho de turma", "Acompanhamento acadêmico"]};
const productName=process.env.NEXT_PUBLIC_ORBIT_PRODUCT_NAME || 'Suindá';
const BrandContext=createContext<AppBrand>(defaultBrand);
export function BrandProvider({children}:{children:ReactNode}){
  const [brand,setBrand]=useState<AppBrand>(()=>productName?{...defaultBrand,app_name:productName}:defaultBrand);
  useEffect(()=>{
    let alive=true;
    const refresh=()=>{api<AppBrand>('/branding').then(value=>{if(alive)setBrand(productName?{...value,app_name:productName}:value)}).catch(()=>undefined)};
    const refreshWorkspace=()=>{api<WorkspaceBrand|null>('/public/workspace-branding/host',{headers:{'X-Forwarded-Host':window.location.host}}).then(value=>{if(alive)setBrand(current=>({...current,workspace:value}))}).catch(()=>undefined)};
    refresh();
    refreshWorkspace();
    window.addEventListener('orbit:branding-updated',refresh);
    return()=>{alive=false;window.removeEventListener('orbit:branding-updated',refresh)};
  },[]);
  useEffect(()=>{
    const appName=brand.workspace?.public_name||brand.app_name;
    document.title=productName||brand.workspace?.public_name?appName:`${appName} | Organize seu trabalho`;
    if(brand.workspace){
      document.documentElement.dataset.workspaceBrand='true';
      document.documentElement.style.setProperty('--workspace-primary',brand.workspace.primary_color);
      document.documentElement.style.setProperty('--workspace-accent',brand.workspace.accent_color);
    }else{
      delete document.documentElement.dataset.workspaceBrand;
      document.documentElement.style.removeProperty('--workspace-primary');
      document.documentElement.style.removeProperty('--workspace-accent');
    }
    let icon=document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.appendChild(icon)}
    if(brand.icon_kind==='custom'&&brand.custom_icon_data)icon.href=brand.custom_icon_data;
    else if(brand.icon_kind==='tree_of_life')icon.href='/brand-tree-of-life.svg';
    else icon.href='/brand-suinda.svg';
  },[brand]);
  return <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>;
}
export function useBranding(){return useContext(BrandContext)}
export function BrandAwareNavigationAnnouncer(){const brand=useBranding();return <NavigationAnnouncer productName={brand.workspace?.public_name||brand.app_name}/>}
export function BrandName(){const brand=useBranding();return <>{brand.workspace?.public_name||brand.app_name}</>}
export function BrandMark({className='h-8 w-8'}:{className?:string}){
  const brand=useBranding();
  if(brand.workspace?.logo_url)return <Image src={brand.workspace.logo_url} alt="" width={64} height={64} unoptimized className={`${className} rounded object-contain`} />;
  if(brand.icon_kind==='custom'&&brand.custom_icon_data)return <Image src={brand.custom_icon_data} alt="" width={64} height={64} unoptimized className={`${className} rounded object-contain`} />;
  if(brand.icon_kind==='tree_of_life')return <svg viewBox="0 0 40 40" aria-hidden="true" className={`${className} rounded-lg bg-white p-0.5`}>
    <circle cx="20" cy="20" r="19" fill="#fff" stroke="#68251d" strokeWidth="1.2"/>
    <path d="M20 30c1-6 0-10 0-16m0 8c-5-2-8-5-9-9m9 12c5-3 8-6 10-11m-10 5c-3-2-4-5-4-8m4 13c-4 0-7 2-10 5m10-4c4 0 7 2 10 4m-10 1-5 5m5-5 5 5" fill="none" stroke="#74311f" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M11 13c-3-2-2-5 0-5 2 0 3 2 3 4m6 1c-3-3-1-7 1-7s4 4 1 7m7 1c0-3 2-5 4-4 1 2-1 4-4 5M13 20c-3-2-5 0-4 2 1 2 4 1 6 0m12-1c3-3 6-2 6 0-1 2-4 3-7 2" fill="#b30a50"/>
    <path d="M17 12c-3-3-6-2-5 0 1 2 3 3 6 3m9 1c3-3 6-2 5 0-1 2-3 3-6 4m-12 5-5 3m21-3 4 3" fill="#59623b"/>
  </svg>;
  if(brand.icon_kind==='orbit'&&!brand.workspace)return <Image src="/brand-suinda.svg" alt="" width={64} height={64} unoptimized className={`${className} rounded object-contain`} />;
  return <span style={brand.workspace?{backgroundColor:'var(--workspace-primary)'}:undefined} className={`${className} flex items-center justify-center rounded bg-[#0c66e4] text-white`}><svg viewBox="0 0 24 24" aria-hidden="true" className="h-[72%] w-[72%] fill-none stroke-current" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></svg></span>;
}
