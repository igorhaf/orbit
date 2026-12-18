'use client';
import {useSyncExternalStore} from 'react';
import {ExternalLink} from 'lucide-react';

const subscribeLocation=()=>()=>{};
const getLocation=()=>window.location.href;
const getServerLocation=()=>'';

const projects:Record<string,{name:string;port?:number}>= {
 core:{name:'Core'},
 rumo:{name:'Rumo',port:3012},
 'gastro-oceanica':{name:'Gastro Oceânica',port:3011},
 orbit:{name:'Workspace',port:3000},
 'orbit-dev':{name:'Forge',port:3001},
};

export function ProjectRuntimeLink({projectId}:{projectId?:string|null}){
 const currentLocation=useSyncExternalStore(subscribeLocation,getLocation,getServerLocation);
 const project=projectId?projects[projectId]:undefined;
 const href=(()=>{
  if(!project||!currentLocation)return '';
  const url=new URL(currentLocation);
  if(project.port)url.port=String(project.port);
  url.pathname='/';url.search='';url.hash='';return url.toString();
 })();
 if(!project||!href)return null;
 return <a href={href} target="_blank" rel="noopener noreferrer" title={`Ir ao projeto ${project.name} · ${href}`} aria-label={`Ir ao projeto ${project.name}`} className="inline-flex min-h-9 items-center gap-1.5 rounded px-2 text-xs font-semibold text-white hover:bg-white/20"><ExternalLink size={15}/><span className="hidden md:inline">Ir ao projeto</span></a>;
}
