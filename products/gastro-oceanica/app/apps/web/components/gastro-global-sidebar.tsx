'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { CalendarClock, FileClock, UsersRound } from 'lucide-react';
import { GastroRecentRecordsPanel } from '@/plugins/gastro-recent-records/GastroRecentRecordsPanel';
import { GastroUpcomingAppointmentsPanel } from '@/plugins/gastro-upcoming-appointments/GastroUpcomingAppointmentsPanel';
import { useGastroUnits } from '@/components/gastro-units';
import { usePluginAvailability } from '@/lib/plugin-availability';
import { getToken } from '@/lib/api';

export function GastroGlobalSidebar() {
  const [authenticated, setAuthenticated] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const units = useGastroUnits();
  const plugins = usePluginAvailability();
  const canReadClinic = plugins.enabled('gastro-clinic', 'plugin.gastro-clinic.read');
  const canReadRecent = plugins.enabled('gastro-recent-records', 'plugin.gastro-clinic.read');
  const canReadUpcoming = plugins.enabled('gastro-upcoming-appointments', 'plugin.gastro-clinic.read');

  useEffect(() => {
    const sync = () => {
      const active = Boolean(getToken());
      setAuthenticated(active);
      if (active) document.documentElement.dataset.gastroAuthenticated = 'true';
      else delete document.documentElement.dataset.gastroAuthenticated;
    };
    sync();
    window.addEventListener('account:changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('account:changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  if (!authenticated) return null;
  const unitSelector = units.showUnitSelector && <label className="mb-3 block text-xs font-semibold text-[#626f86]">Unidade/Filial
    <select aria-label="Selecionar unidade para as listas clínicas" value={units.selectedUnitId || ''} onChange={event => units.selectUnit(event.target.value || null)} className="mt-1 block min-h-10 w-full rounded-lg border border-[#c1c7d0] bg-white px-2 text-sm font-medium text-[#172b4d] focus:border-[#0c66e4] focus:outline-none focus:ring-2 focus:ring-[#0c66e4]/20">
      <option value="">Todas as unidades</option>
      {units.units.filter(unit => unit.is_enabled).map(unit => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
    </select>
  </label>;

  return <>
    <aside aria-label="Acesso rápido clínico" className="scrollbar-thin fixed left-0 top-0 z-40 hidden h-dvh w-[260px] overflow-y-auto border-r border-[#dfe1e6] bg-white px-3 py-4 print:hidden lg:block">
      {unitSelector}
      <nav aria-label="Navegação clínica" className="space-y-1">
        {canReadClinic && <button type="button" onClick={() => router.push('/extensions/gastro-clinic?kind=patient')} aria-current={pathname.startsWith('/extensions/gastro-clinic') && !pathname.includes('appointment') ? 'page' : undefined} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold text-[#44546f] hover:bg-[#f1f2f4]"><UsersRound size={18}/><span>Prontuários</span></button>}
        {canReadRecent && <button type="button" onClick={() => router.push('/gastro-recent-records')} aria-current={pathname === '/gastro-recent-records' ? 'page' : undefined} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold text-[#44546f] hover:bg-[#f1f2f4]"><FileClock size={18}/><span>Últimos prontuários</span></button>}
        {canReadUpcoming && <button type="button" onClick={() => router.push('/gastro-upcoming-appointments')} aria-current={pathname === '/gastro-upcoming-appointments' ? 'page' : undefined} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold text-[#44546f] hover:bg-[#f1f2f4]"><CalendarClock size={18}/><span>Próximas consultas</span></button>}
      </nav>
      <div className="mt-3 border-t border-[#dfe1e6] pt-2">
        {!units.ready && <p role="status" className="px-2 py-3 text-xs text-[#626f86]">Carregando unidades…</p>}
        {units.ready && units.accessDenied && <p role="status" className="px-2 py-3 text-xs text-[#ae2a19]">{units.errorMessage}</p>}
        {!plugins.ready && <p role="status" className="px-2 py-3 text-xs text-[#626f86]">Verificando acessos clínicos…</p>}
        {plugins.ready && !canReadClinic && <p role="status" className="px-2 py-3 text-xs text-[#626f86]">Este perfil não tem permissão de leitura clínica.</p>}
        {plugins.ready && canReadClinic && !canReadRecent && !canReadUpcoming && <p role="status" className="px-2 py-3 text-xs text-[#626f86]">As listas clínicas estão desativadas ou indisponíveis para este perfil.</p>}
        {units.ready && !units.accessDenied && canReadRecent && <section className="mb-4"><h2 className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-[#626f86]">Últimos 5 prontuários</h2><GastroRecentRecordsPanel compact/></section>}
        {units.ready && !units.accessDenied && canReadUpcoming && <section><h2 className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-[#626f86]">Próximas consultas</h2><GastroUpcomingAppointmentsPanel compact/></section>}
      </div>
    </aside>
    <nav aria-label="Acesso clínico rápido" className="fixed inset-x-0 bottom-0 z-50 flex min-h-14 items-stretch justify-around border-t border-[#dfe1e6] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_#091e4214] print:hidden lg:hidden">
      {units.showUnitSelector && <select aria-label="Selecionar unidade para as listas clínicas" value={units.selectedUnitId || ''} onChange={event => units.selectUnit(event.target.value || null)} className="max-w-[28vw] bg-transparent px-1 text-center text-[10px] font-semibold text-[#44546f]"><option value="">Todas</option>{units.units.filter(unit => unit.is_enabled).map(unit => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select>}
      {canReadClinic && <button type="button" onClick={() => router.push('/extensions/gastro-clinic?kind=patient')} className="flex min-w-0 flex-col items-center justify-center gap-1 px-2 text-[10px] font-semibold text-[#44546f]"><UsersRound size={17}/><span>Prontuários</span></button>}
      {canReadRecent && <button type="button" onClick={() => router.push('/gastro-recent-records')} className="flex min-w-0 flex-col items-center justify-center gap-1 px-2 text-[10px] font-semibold text-[#44546f]"><FileClock size={17}/><span>Recentes</span></button>}
      {canReadUpcoming && <button type="button" onClick={() => router.push('/gastro-upcoming-appointments')} className="flex min-w-0 flex-col items-center justify-center gap-1 px-2 text-[10px] font-semibold text-[#44546f]"><CalendarClock size={17}/><span>Consultas</span></button>}
    </nav>
  </>;
}
