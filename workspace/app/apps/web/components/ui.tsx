'use client';

import {BoardPromotion} from '@/plugins/project-boards/BoardPromotion';
import dynamic from 'next/dynamic';
import type {ComponentProps} from 'react';
import {WorkspaceSidebar as OrbitWorkspaceSidebar} from './orbit-shell-ui';

const InboxPanel = dynamic(() => import('./orbit-inbox-panel').then((module) => module.InboxPanel));


import { Star } from 'lucide-react';

import type { Board } from '@/lib/api-contract';
import { boardColors } from '@/lib/view-helpers';

export { Modal, useConfirmModal } from './modal';


export function BoardTile({ board, onClick, action }: { board: Board; onClick: () => void; action?: 'favorite' | 'reorder' }) {
  const total = board.card_count || 0;
  const project = board.project_environment_name || board.project_environment_id;
  const background = board.background_image ? `url("${board.background_image}") center/cover` : boardColors[board.background] || boardColors.blue;
  return <button type="button" onClick={onClick} title={board.title}
    className="relative flex h-full min-h-24 sm:min-h-32 w-full min-w-0 flex-col items-start gap-4 rounded-xl p-4 text-left text-white shadow-sm transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0c66e4]"
    style={{background:`linear-gradient(115deg,#061b34a8,#061b3466),${background}`}}>
    <strong className="line-clamp-3 text-base font-bold leading-5 [overflow-wrap:anywhere]">{board.title}</strong>
    <span className={`mt-auto flex w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium ${action==='reorder'?'pr-20':action==='favorite'||board.starred?'pr-9':''}`}>
      {project && !board.title.toLocaleLowerCase('pt-BR').startsWith(project.toLocaleLowerCase('pt-BR')) &&
        <span className="max-w-full truncate rounded bg-black/25 px-2 py-1">{project}</span>}
      <BoardPromotion board={board}/>
      <span>{total} {Number(total) === 1 ? 'cartão' : 'cartões'}</span>
    </span>
    {board.starred && !action && <Star size={17} aria-label="Favorito" fill="currentColor" className="absolute bottom-4 right-4 text-amber-300"/>}
  </button>;
}

export const CreateBoardModal=dynamic(()=>import('@/plugins/project-boards/WorkspaceCreateBoardModal').then(module=>module.WorkspaceCreateBoardModal));

export function EmptyHint({children}:{children:React.ReactNode}) { return <div className="rounded-lg border border-dashed border-[#c1c7d0] bg-white p-8 text-center text-sm text-[#626f86]">{children}</div>; }

export { Avatar, AppHeader, boardColorLabels } from './orbit-shell-ui';
export function WorkspaceSidebar(props:Omit<ComponentProps<typeof OrbitWorkspaceSidebar>,'InboxPanel'>){
  return <OrbitWorkspaceSidebar {...props} InboxPanel={InboxPanel}/>;
}
