'use client';

import {useEffect,useState} from 'react';
import {GitBranch,LoaderCircle,Save} from 'lucide-react';
import {AccessShell,accessButton as button,accessPanel as panel} from '@/components/access-shell';
import {api,send} from '@/lib/api-client';
import type {User} from '@/lib/api-contract';
import {usePluginAvailability} from '@/lib/plugin-availability';

type Repository={component_id:string;project_environment_id:string;checkout_path:string;remote_url:string|null;dev_branch:string;hom_branch:string;prod_branch:string;updated_at:string};
type Snapshot={supervisor:{repository:string;branch:string;remote:string|null};repositories:Repository[]};
const names:Record<string,string>={workspace:'Workspace',forge:'Forge',core:'Core',rumo:'Rumo','gastro-oceanica':'Gastro Oceânica'};
const copy=(row:Repository)=>({...row,remote_url:row.remote_url||'',dev_branch:row.dev_branch,hom_branch:row.hom_branch,prod_branch:row.prod_branch});

export default function RepositoriesPage(){
 const permissions=usePluginAvailability(),canRead=permissions.enabled('environment-management','environments.read'),canManage=permissions.enabled('environment-management','environments.manage');
 const [user,setUser]=useState<User|null>(null),[snapshot,setSnapshot]=useState<Snapshot|null>(null),[drafts,setDrafts]=useState<Record<string,Repository>>({}),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function refresh(){const data=await api<Snapshot>('/environment-management/repositories');setSnapshot(data);setDrafts(Object.fromEntries(data.repositories.map(row=>[row.component_id,copy(row)])))}
 useEffect(()=>{let live=true;void api<User>('/auth/me').then(value=>{if(live)setUser(value)}).catch(()=>undefined);if(canRead)void api<Snapshot>('/environment-management/repositories').then(data=>{if(!live)return;setSnapshot(data);setDrafts(Object.fromEntries(data.repositories.map(row=>[row.component_id,copy(row)])))}).catch(cause=>{if(live)setError((cause as Error).message)});return()=>{live=false}},[canRead]);
 async function save(id:string){const row=drafts[id];if(!row)return;setBusy(id);setError('');setNotice('');try{await send<Repository>(`/environment-management/repositories/${encodeURIComponent(id)}`,'PUT',{remoteUrl:row.remote_url||null,devBranch:row.dev_branch,homBranch:row.hom_branch,prodBranch:row.prod_branch});await refresh();setNotice(`${names[id]||id}: configuração salva no Workspace.`)}catch(cause){setError((cause as Error).message)}finally{setBusy('')}}
 function edit(id:string,key:keyof Repository,value:string){setDrafts(current=>({...current,[id]:{...current[id],[key]:value}}))}
 return <AccessShell user={user} title="Repositórios dos produtos">
  <header className="mb-5"><h1 className="text-2xl font-bold">Repositórios e branches</h1><p className="mt-2 max-w-3xl text-sm text-[#626f86]">Configure os destinos Git que o Workspace usará como catálogo para o Forge. Remotes ficam vazios até você cadastrá-los. Esta tela não publica nem altera branches.</p></header>
  {error&&<p role="alert" className={`${panel} border-red-300 text-sm text-red-900`}>{error}</p>}{notice&&<p role="status" className={`${panel} border-emerald-300 text-sm text-emerald-900`}>{notice}</p>}
  {!canRead?<p className={panel}>Seu perfil não pode consultar a configuração dos repositórios.</p>:!snapshot?<p className={panel} role="status"><LoaderCircle size={16} className="mr-2 inline animate-spin"/>Carregando composição…</p>:<div className="space-y-4">
   <section className={`${panel} border-blue-200`}><h2 className="font-bold">Repositório supervisor</h2><p className="mt-2 text-sm">{snapshot.supervisor.repository} · branch <code>{snapshot.supervisor.branch}</code> · remote <code>{snapshot.supervisor.remote}</code></p><p className="mt-1 text-xs text-[#626f86]">A BIOS e o supervisor permanecem na raiz em main.</p></section>
   <div className="grid gap-4 xl:grid-cols-2">{snapshot.repositories.map(row=>{const draft=drafts[row.component_id]||copy(row);return <section key={row.component_id} className={`${panel} space-y-3`}>
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">{names[row.component_id]||row.component_id}</h2><p className="text-xs text-[#626f86]">Projeto de ambiente: <code>{row.project_environment_id}</code> · checkout previsto: <code>{row.checkout_path}</code>{row.component_id==='core'?' · faixa de validação, sem runtime':''}</p></div><GitBranch size={19} className="text-[#0c66e4]"/></div>
    <label className="block text-sm font-semibold">Remote Git<input aria-label={`${names[row.component_id]} remote Git`} value={draft.remote_url||''} disabled={!canManage||busy===row.component_id} onChange={event=>edit(row.component_id,'remote_url',event.target.value)} placeholder="Deixe vazio para configurar depois" className="mt-1 min-h-10 w-full rounded-lg border border-[#c1c7d0] px-3 font-mono text-xs font-normal"/></label>
    <div className="grid gap-2 sm:grid-cols-3">{([['dev_branch','DEV'],['hom_branch','HOMOLOG'],['prod_branch','PRODUÇÃO']] as const).map(([key,label])=><label key={key} className="block text-xs font-semibold">Branch {label}<input value={draft[key]} disabled={!canManage||busy===row.component_id} onChange={event=>edit(row.component_id,key,event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-[#c1c7d0] px-2 font-mono text-xs font-normal"/></label>)}</div>
    <button type="button" className={button} disabled={!canManage||Boolean(busy)} onClick={()=>void save(row.component_id)}>{busy===row.component_id?<LoaderCircle size={15} className="mr-2 inline animate-spin"/>:<Save size={15} className="mr-2 inline"/>}Salvar configuração</button>
   </section>})}</div>
  </div>}
 </AccessShell>
}
