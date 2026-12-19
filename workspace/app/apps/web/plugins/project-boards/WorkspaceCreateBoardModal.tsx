'use client';
import {useEffect,useState} from 'react';
import {Modal} from '@/components/modal';
import { api } from '@/lib/api-client';
import { boardColors } from '@/lib/view-helpers';
import type { ProjectEnvironment } from '@/lib/api-contract';
import {usePluginAvailability} from '@/lib/plugin-availability';

export function WorkspaceCreateBoardModal({ onClose, onCreate, restoreFocusTo }: { onClose:()=>void; onCreate:(title:string,background:string,workspaceId:string|undefined,projectEnvironmentId:string,projectEnvironmentName:string)=>Promise<void>; restoreFocusTo?: HTMLElement | null }) {
  const {enabled}=usePluginAvailability();
  const canCreateBoard=enabled('project-boards','boards.write'),canCreateProject=enabled('project-boards','projects.write');
  const [title,setTitle]=useState('');
  const [background,setBackground]=useState('blue');
  const [environments,setEnvironments]=useState<ProjectEnvironment[]>([]);
  const [projectEnvironmentId,setProjectEnvironmentId]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const dark = process.env.NEXT_PUBLIC_ORBIT_THEME === 'dark';
  useEffect(()=>{api<ProjectEnvironment[]>('/project-environments').then(items=>{setEnvironments(items);setProjectEnvironmentId(items[0]?.id||'')}).catch(err=>setError((err as Error).message))},[]);
  async function create(event: React.FormEvent) {
    event.preventDefault(); if (!title.trim()||!projectEnvironmentId) return;
    setBusy(true); setError('');
    try { const project=environments.find(item=>item.id===projectEnvironmentId);if(!project)throw new Error('Selecione um projeto.');await onCreate(title,background,undefined,project.id,project.name); onClose(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }
  if(!canCreateBoard||!canCreateProject)return null;
  return <Modal title="Criar quadro" theme={dark ? 'dark' : 'light'} onClose={onClose} restoreFocusTo={restoreFocusTo}><form onSubmit={create} className={`p-6 ${dark ? 'text-[#dee4ea]' : 'text-[#172b4d]'}`}><h2 className="mb-5 text-center text-sm font-bold">Criar quadro</h2>
    <div className="mx-auto mb-5 flex h-28 max-w-[240px] items-center justify-center rounded text-xl font-bold text-white shadow" style={{background:boardColors[background]}}>▦</div>
    <p className="mb-2 text-xs font-bold">Plano de fundo</p><div className="mb-5 grid grid-cols-8 gap-1.5">{Object.entries(boardColors).map(([key,color]) => <button type="button" key={key} onClick={() => setBackground(key)} aria-label={`Plano de fundo ${key}`} aria-pressed={background===key} className={`h-8 rounded focus-visible:outline focus-visible:outline-2 ${dark?'focus-visible:outline-cyan-200':'focus-visible:outline-[#0c66e4]'} ${background===key?(dark?'ring-2 ring-cyan-200 ring-offset-2':'ring-2 ring-[#0c66e4] ring-offset-2'): ''}`} style={{background:color}}/>)}</div>
    <label className={`mb-2 block text-xs font-bold ${dark ? 'text-[#dee4ea]' : 'text-[#172b4d]'}`} htmlFor="board-project">Projeto <span className={dark ? 'text-rose-300' : 'text-red-500'}>*</span></label><select id="board-project" required value={projectEnvironmentId} onChange={event=>setProjectEnvironmentId(event.target.value)} disabled={busy||!environments.length} className={`mb-4 w-full rounded border px-3 py-2 text-sm ${dark?'border-[#80909d] bg-[#2c333a] text-white':'border-[#8590a2] bg-white text-[#172b4d]'}`}><option value="">{environments.length?'Selecione o projeto':'Nenhum projeto cadastrado'}</option>{environments.map(project=><option key={project.id} value={project.id}>{project.name}</option>)}</select>
    <label className={`mb-2 block text-xs font-bold ${dark ? 'text-[#dee4ea]' : 'text-[#172b4d]'}`} htmlFor="board-title">Título do quadro <span className={dark ? 'text-rose-300' : 'text-red-500'}>*</span></label><input id="board-title" data-autofocus autoFocus required maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} className={`mb-4 w-full rounded border px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 ${dark ? 'border-[#80909d] bg-[#2c333a] text-white placeholder:text-[#b6c2cf] focus-visible:outline-cyan-200' : 'border-[#8590a2] bg-white text-[#172b4d] placeholder:text-[#626f86] focus-visible:outline-[#0c66e4]'}`} placeholder="Ex.: Projeto de lançamento"/>
    <p className="mb-3 text-xs text-[#626f86]">Você pode criar vários quadros para organizar o mesmo projeto. Cada quadro continua vinculado ao projeto selecionado.</p>
    {error && <p role="alert" className="mb-3 rounded bg-[#ffebe6] p-2 text-xs text-[#ae2a19]">{error}</p>}
    <button disabled={busy || !title.trim()||!projectEnvironmentId} className="w-full rounded bg-[#0c66e4] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0055cc]">{busy ? 'Criando...' : 'Criar quadro'}</button>
  </form></Modal>;
}
