'use client';

import {useEffect, useState} from 'react';
import {FolderKanban, Star} from 'lucide-react';
import {api} from '../../lib/api-client';
import type {Board} from '../../lib/api-contract';
import {boardColors} from '../../lib/view-helpers';

type Props = {
  boards: Board[];
  pluginBoards: {id:string; name:string; href:string}[];
  onOpen: (id:string)=>void;
  onNavigate: (href:string)=>void;
};

const normalize = (text:string) => text.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR').trim();
const visible = (board:Board) => !board.is_inbox && !board.is_collection && !board.closed_at;

function caption(board:Board) {
  if(board.project_environment_id==='orbit-dev' && !/\bforge\b/i.test(board.title))return 'Forge · '+board.title;
  return board.title;
}

export function BoardSwitcher({boards, pluginBoards, onOpen, onNavigate}:Props) {
  // The switcher is mounted only while the menu is open. Administrative
  // screens do not preload a board directory, unlike the board page.
  const [query,setQuery] = useState('');
  const [directory,setDirectory] = useState<Board[]|null>(null);
  const [failed,setFailed] = useState(false);
  const needsDirectory = !boards.some(visible);
  useEffect(()=>{
    if(!needsDirectory)return;
    const controller=new AbortController();
    const {signal}=controller;
    void api<Board[]>('/boards',{signal}).then(rows=>{
      if(!signal.aborted)setDirectory(rows);
    }).catch(()=>{if(!signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[needsDirectory]);

  const term=normalize(query);
  const matches=(needsDirectory?directory??[]:boards).filter(board=>visible(board)&&
    normalize(caption(board)+' '+(board.project_environment_name??'')).includes(term));
  const plugins=pluginBoards.filter(item=>normalize(item.name).includes(term));
  const row='flex min-h-11 w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-[#f1f2f4] focus-visible:outline-2';
  return <>
    <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar quadro ou projeto"
      aria-label="Buscar quadro" className="mb-2 w-full rounded border border-[#8590a2] px-2 py-1.5 text-sm"/>
    <div className="scrollbar-thin max-h-[min(50dvh,360px)] overflow-y-auto">
      {matches.map(board=><button type="button" key={board.id} onClick={()=>onOpen(board.id)} className={row}>
        <span aria-hidden="true" className="h-5 w-7 shrink-0 rounded" style={{background:boardColors[board.background]||boardColors.blue}}/>
        <span className="min-w-0 flex-1 leading-5 [overflow-wrap:anywhere]">{caption(board)}</span>
        {board.starred&&<Star size={14} aria-label="Favorito" fill="currentColor" className="shrink-0 text-[#a66a00]"/>}
      </button>)}
      {needsDirectory&&directory===null?
        <p role="status" className="p-3 text-sm text-[#44546f]">{failed?'Não foi possível carregar os quadros. Feche e abra o menu para tentar novamente.':'Carregando quadros…'}</p>:
        !matches.length&&!plugins.length&&<p role="status" className="p-3 text-sm text-[#44546f]">{term?'Nenhum quadro encontrado.':'Nenhum quadro disponível.'}</p>}
      {plugins.map(item=><button type="button" key={item.id} onClick={()=>onNavigate(item.href)} className={row}>
        <FolderKanban size={18} className="shrink-0"/><span className="min-w-0 [overflow-wrap:anywhere]">{item.name}</span>
      </button>)}
    </div>
  </>;
}
