'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock } from 'lucide-react';
import { api } from '@/lib/api';

type Appointment = { id: string; workspaceId: string; startsAt: string; endsAt: string; state: string; unitName: string };
const stateLabels: Record<string, string> = { scheduled: 'Agendada', confirmed: 'Confirmada', waiting: 'Aguardando' };

export function GastroUpcomingAppointmentsPanel({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState<Appointment[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const refresh = () => void api<Appointment[]>(`/gastro/sidebar/upcoming-appointments?limit=${compact ? 8 : 100}`)
      .then(value => { if (active) { setItems(value); setError(''); setLoading(false); } })
      .catch(reason => { if (active) { setError((reason as Error).message || 'Não foi possível carregar as consultas.'); setLoading(false); } });
    refresh();
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('data:changed', refresh);
    window.addEventListener('account:changed', refresh);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener('data:changed', refresh); window.removeEventListener('account:changed', refresh); };
  }, [compact]);
  return <section aria-label="Próximas consultas" className={compact ? '' : 'mx-auto w-full max-w-3xl p-4 sm:p-6'}>
    {!compact && <header className="mb-5"><h1 className="text-xl font-bold text-[#172b4d]">Próximas consultas</h1><p className="mt-1 text-sm text-[#626f86]">Agendamentos autorizados para os próximos 30 dias.</p></header>}
    {loading ? <p className="px-2 py-5 text-sm text-[#626f86]">Carregando consultas…</p> : error ? <p role="alert" className="px-2 py-3 text-sm text-[#ae2a19]">{error}</p> : items.length === 0 ? <p className="px-2 py-5 text-sm text-[#626f86]">Nenhuma consulta futura disponível.</p> : <ul className="space-y-1">{items.map(item => <li key={`${item.workspaceId}:${item.id}`}><button type="button" onClick={() => router.push(`/extensions/gastro-clinic?kind=appointment&workspace=${encodeURIComponent(item.workspaceId)}&record=${encodeURIComponent(item.id)}`)} className="flex min-h-14 w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-[#f1f2f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0c66e4]">
      <CalendarClock size={17} className="mt-0.5 shrink-0 text-[#0c66e4]"/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[#172b4d]">{new Date(item.startsAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span><span className="mt-0.5 block truncate text-xs text-[#626f86]">{item.unitName} · {stateLabels[item.state] || item.state}</span></span>
    </button></li>)}</ul>}
    {compact && <button type="button" onClick={() => router.push('/gastro-upcoming-appointments')} className="mt-2 min-h-10 w-full rounded-lg text-xs font-semibold text-[#0c66e4] hover:bg-[#f1f2f4]">Ver agenda</button>}
  </section>;
}
