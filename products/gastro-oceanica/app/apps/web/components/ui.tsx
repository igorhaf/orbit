'use client';

import dynamic from 'next/dynamic';


import { Star } from 'lucide-react';

import type { Board } from '@/lib/api-contract';
import { boardColors } from '@/lib/view-helpers';
import type { ComponentProps } from 'react';
import { AppHeader as OrbitAppHeader, WorkspaceSidebar as OrbitWorkspaceSidebar } from './orbit-shell-ui';

const InboxPanel = dynamic(() => import('./orbit-inbox-panel').then((module) => module.InboxPanel));
const GastroRecentRecordsPanel=dynamic(()=>import('@/plugins/gastro-recent-records/GastroRecentRecordsPanel').then(module=>module.GastroRecentRecordsPanel));
const GastroUpcomingAppointmentsPanel=dynamic(()=>import('@/plugins/gastro-upcoming-appointments/GastroUpcomingAppointmentsPanel').then(module=>module.GastroUpcomingAppointmentsPanel));

export { Modal, useConfirmModal } from './modal';


export function BoardTile({ board, onClick }: { board: Board; onClick: () => void }) {
  const total = board.card_count || 0;
  return <button onClick={onClick} className="group relative flex h-[112px] w-full flex-col overflow-hidden rounded-[5px] p-3 text-left text-white shadow-sm transition hover:brightness-90" style={{background:board.background_image ? `linear-gradient(#0005,#0005),url("${board.background_image}") center/cover` : boardColors[board.background] || boardColors.blue}}>
    <span className="relative z-10 rounded bg-black/35 px-1.5 py-1 text-[10px] font-semibold">{total} cartões</span>
    <strong className="relative z-10 mt-auto max-w-[90%] truncate text-[16px] leading-5">{board.title}</strong>
    <span className="absolute -bottom-6 -right-6 h-28 w-28 rounded-full bg-white/10"/>
    <span className="absolute -top-10 right-8 h-28 w-28 rounded-full bg-white/5"/>
    {board.starred && <Star size={15} fill="currentColor" className="absolute bottom-3 right-3"/>}
  </button>;
}

export const CreateBoardModal=dynamic(()=>import('@/plugins/project-boards/CreateBoardModal').then(module=>module.CreateBoardModal));

export function EmptyHint({children}:{children:React.ReactNode}) { return <div className="rounded-lg border border-dashed border-[#c1c7d0] bg-white p-8 text-center text-sm text-[#626f86]">{children}</div>; }

export { Avatar, boardColorLabels } from './orbit-shell-ui';
export function AppHeader(props: ComponentProps<typeof OrbitAppHeader>) {
  return <OrbitAppHeader {...props} showBoards={false} />;
}
export function WorkspaceSidebar(props: Omit<ComponentProps<typeof OrbitWorkspaceSidebar>,'InboxPanel'|'GastroRecentRecordsPanel'|'GastroUpcomingAppointmentsPanel'>) {
  // Gastro mounts its clinical quick access once from the product layout.
  // Page-level shells may still render this compatibility wrapper.
  return props.globalGastro ? <OrbitWorkspaceSidebar {...props} InboxPanel={InboxPanel} GastroRecentRecordsPanel={GastroRecentRecordsPanel} GastroUpcomingAppointmentsPanel={GastroUpcomingAppointmentsPanel}/> : null;
}
