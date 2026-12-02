'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, CalendarClock, CalendarDays, Check, Clock3, RefreshCw, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { AppHeader } from '@/components/ui';
import { useGastroUnits } from '@/components/gastro-units';

type Appointment = { id: string; workspaceId: string; startsAt: string; endsAt: string; state: string; unitName: string };
const stateLabels: Record<string, string> = { scheduled: 'Agendada', confirmed: 'Confirmada', waiting: 'Aguardando' };
const stateClasses: Record<string, string> = {
  scheduled: 'bg-[#e9f2ff] text-[#0747a6]',
  confirmed: 'bg-[#dcfff1] text-[#216e4e]',
  waiting: 'bg-[#fff4e5] text-[#974f0c]',
};

function formatDate(value: Date, options: Intl.DateTimeFormatOptions) {
  return value.toLocaleDateString('pt-BR', options);
}

function appointmentHref(item: Appointment) {
  return `/extensions/gastro-clinic?kind=appointment&workspace=${encodeURIComponent(item.workspaceId)}&record=${encodeURIComponent(item.id)}`;
}

export function GastroUpcomingAppointmentsPanel({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const unitContext = useGastroUnits();
  const unitLabel = unitContext.selectedUnitId
    ? unitContext.units.find(unit => unit.id === unitContext.selectedUnitId)?.name || 'unidade selecionada'
    : 'unidades autorizadas';
  const [items, setItems] = useState<Appointment[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadedScope, setLoadedScope] = useState('');
  const dataScope = `appointments:${compact ? 'sidebar' : 'page'}:${unitContext.selectedUnitId || 'all-authorized'}`;

  useEffect(() => {
    if (!unitContext.ready || unitContext.accessDenied) return;
    let active = true;
    const query = new URLSearchParams({ limit: String(compact ? 10 : 100) });
    if (unitContext.selectedUnitId) query.set('unit', unitContext.selectedUnitId);
    const refresh = () => void api<Appointment[]>(`/gastro/sidebar/upcoming-appointments?${query}`)
      .then(value => {
        if (active) {
          setItems(value.slice(0, compact ? 10 : 100));
          setError('');
          setLoading(false);
          setLoadedScope(dataScope);
        }
      })
      .catch(reason => {
        if (active) {
          setError((reason as Error).message || 'Não foi possível carregar as consultas.');
          setLoading(false);
          setLoadedScope(dataScope);
        }
      });
    refresh();
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('data:changed', refresh);
    window.addEventListener('account:changed', refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('data:changed', refresh);
      window.removeEventListener('account:changed', refresh);
    };
  }, [compact, dataScope, unitContext.accessDenied, unitContext.ready, unitContext.selectedUnitId]);

  const visibleLoading = !unitContext.ready || (!unitContext.accessDenied && (loading || loadedScope !== dataScope));
  const visibleError = unitContext.accessDenied
    ? unitContext.errorMessage || 'Unidade indisponível para este perfil.'
    : error;

  if (compact) return <section aria-label="Próximas consultas">
    {visibleLoading ? <p className="px-2 py-5 text-sm text-[#626f86]">Carregando consultas…</p>
      : visibleError ? <p role="alert" className="rounded-lg bg-[#ffebe6] px-3 py-2 text-sm text-[#ae2a19]">{visibleError}</p>
        : items.length === 0 ? <p className="px-2 py-3 text-sm text-[#626f86]">Nenhuma consulta nos próximos 30 dias em {unitLabel}.</p>
          : <ul className="space-y-1">{items.slice(0, 10).map(item => <li key={`${item.workspaceId}:${item.id}`}>
            <button type="button" onClick={() => router.push(appointmentHref(item))} className="flex min-h-14 w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-[#f1f2f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0c66e4]">
              <CalendarClock size={17} className="mt-0.5 shrink-0 text-[#0c66e4]"/>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[#172b4d]">{new Date(item.startsAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                <span className="mt-0.5 block truncate text-xs text-[#626f86]">{item.unitName} · {stateLabels[item.state] || item.state}</span>
              </span>
            </button>
          </li>)}</ul>}
    <button type="button" onClick={() => router.push('/gastro-upcoming-appointments')} className="mt-2 min-h-10 w-full rounded-lg text-xs font-semibold text-[#0c66e4] hover:bg-[#f1f2f4]">Ver agenda</button>
  </section>;

  const dayGroups = Array.from(items.reduce((groups, item) => {
    const date = new Date(item.startsAt);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    groups.set(key, [...(groups.get(key) || []), item]);
    return groups;
  }, new Map<string, Appointment[]>()).entries());
  const now = new Date();
  const endDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const nextDate = items[0]?.startsAt ? new Date(items[0].startsAt) : null;
  const stateCounts = [
    { key: 'scheduled', label: 'Agendadas', count: items.filter(item => item.state === 'scheduled').length, color: '#0c66e4' },
    { key: 'confirmed', label: 'Confirmadas', count: items.filter(item => item.state === 'confirmed').length, color: '#22a06b' },
    { key: 'waiting', label: 'Aguardando', count: items.filter(item => item.state === 'waiting').length, color: '#d97706' },
  ];
  const dayLabel = (value: string) => new Date(value).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });

  return <div className="flex min-h-screen flex-col bg-[#f7f8fa]">
    <AppHeader user={null} boards={[]} showBoards={false}/>
    <main className="min-h-0 w-full min-w-0 flex-1 bg-[#f5f8f6] p-4 sm:p-6 lg:p-8">
      <div className="w-full space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[#dfe1e6] border-t-4 border-t-[#176d70] bg-white px-6 py-7 shadow-sm sm:px-8">
          <div className="max-w-3xl">
            <p className="mb-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.12em] text-[#176d70]"><CalendarDays size={15}/> Agenda · Atendimentos</p>
            <h1 className="text-[27px] font-bold tracking-tight text-[#172b4d] sm:text-[31px]">Próximas consultas</h1>
            <p className="mt-1 text-sm leading-6 text-[#626f86]">Acompanhe os agendamentos autorizados para os próximos 30 dias.</p>
            <p className="mt-2 text-xs font-medium text-[#778792]">{formatDate(now, { day: '2-digit', month: 'long' })} — {formatDate(endDate, { day: '2-digit', month: 'long', year: 'numeric' })}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.dispatchEvent(new Event('data:changed'))} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#dfe1e6] bg-white px-4 text-sm font-semibold text-[#124e50] transition hover:bg-[#e3f2ef]"><RefreshCw size={16}/> Atualizar agenda</button>
            <button type="button" onClick={() => router.push('/calendar')} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#176d70] px-4 text-sm font-semibold text-white transition hover:bg-[#124e50]">Agenda completa<ArrowUpRight size={16}/></button>
          </div>
        </header>

        <div className="grid gap-4 md:grid-cols-3" aria-label="Resumo da agenda">
          <section className="flex min-h-[104px] items-center gap-4 rounded-xl border border-[#dfe1e6] bg-white px-5 py-4 shadow-sm"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e3f2ef] text-[#176d70]"><CalendarClock size={21}/></span><div><p className="text-sm font-medium text-[#626f86]">Consultas no período</p><p className="mt-1 text-2xl font-bold text-[#172b4d]">{visibleLoading ? '—' : items.length}</p></div></section>
          <section className="flex min-h-[104px] items-center gap-4 rounded-xl border border-[#dfe1e6] bg-white px-5 py-4 shadow-sm"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#fff4e5] text-[#974f0c]"><Clock3 size={21}/></span><div className="min-w-0"><p className="text-sm font-medium text-[#626f86]">Próxima consulta</p><p className="mt-1 truncate font-semibold capitalize text-[#172b4d]">{nextDate ? formatDate(nextDate, { day: '2-digit', month: 'short', year: 'numeric' }) : 'Nenhuma prevista'}</p>{nextDate && <p className="mt-0.5 text-xs text-[#778792]">{nextDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>}</div></section>
          <section className="flex min-h-[104px] items-center gap-4 rounded-xl border border-[#dfe1e6] bg-white px-5 py-4 shadow-sm"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e3f2ef] text-[#176d70]"><CalendarDays size={21}/></span><div className="min-w-0"><p className="text-sm font-medium text-[#626f86]">Unidade consultada</p><p className="mt-1 truncate font-semibold text-[#172b4d]" title={unitLabel}>{unitLabel}</p></div></section>
        </div>

        <section aria-label="Agenda dos próximos 30 dias" className="rounded-3xl border border-[#dfe7eb] bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[#edf0f2] pb-4">
            <div><p className="text-xs font-bold uppercase tracking-[.12em] text-[#176d70]">Agenda clínica</p><h2 className="mt-1 text-xl font-bold text-[#172b4d]">Agendamentos próximos</h2><p className="mt-1 text-sm text-[#626f86]">Organizados por data e horário · {unitLabel}</p></div>
            {!visibleLoading && !visibleError && <span className="rounded-full bg-[#e3f2ef] px-3 py-1 text-sm font-semibold text-[#124e50]">{items.length} {items.length === 1 ? 'consulta' : 'consultas'}</span>}
          </div>
          {!visibleLoading && !visibleError && <div className="mb-5 flex flex-wrap gap-2" aria-label="Quantidade por situação">{stateCounts.map(state => <span key={state.key} className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${stateClasses[state.key]}`}><span className="font-bold">{state.count}</span>{state.label}</span>)}</div>}
          {visibleLoading ? <div className="grid gap-3 lg:grid-cols-2" aria-label="Carregando agenda">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-[96px] animate-pulse rounded-xl bg-[#f1f2f4]"/>)}</div>
            : visibleError ? <div role="alert" className="rounded-xl border border-[#ffbdad] bg-[#fff4f2] p-5 text-sm text-[#ae2a19]">{visibleError}</div>
              : items.length === 0 ? <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-[#c1c7d0] bg-[#f7f8fa] px-6 py-12 text-center">
                <span className="relative flex h-16 w-16 items-center justify-center rounded-xl bg-white text-[#176d70] shadow-sm"><CalendarDays size={28}/><span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#dcfff1] text-[#216e4e]"><Check size={12} strokeWidth={3}/></span></span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.12em] text-[#176d70]"><Sparkles size={13}/> Agenda em dia</span>
                <h3 className="mt-1 text-lg font-semibold text-[#172b4d]">Nenhuma consulta próxima</h3>
                <p className="mt-1 max-w-lg text-sm leading-6 text-[#626f86]">Não há agendamentos acessíveis em {unitLabel} para os próximos 30 dias.</p>
                <button type="button" onClick={() => router.push('/calendar')} className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#176d70] px-4 text-sm font-semibold text-white transition hover:bg-[#124e50]">Abrir agenda completa<ArrowUpRight size={16}/></button>
              </div>
                : <div className="space-y-6">{dayGroups.map(([key, dayItems]) => <section key={key} aria-label={dayLabel(dayItems[0].startsAt)}>
                  <div className="mb-3 flex items-center gap-3"><span className="h-2 w-2 rounded-full bg-[#176d70]"/><h3 className="text-sm font-bold capitalize text-[#44546f]">{dayLabel(dayItems[0].startsAt)}</h3><span className="text-xs text-[#8590a2]">{dayItems.length} {dayItems.length === 1 ? 'consulta' : 'consultas'}</span></div>
                  <ul className="space-y-2 border-l border-[#dfe1e6] pl-4 sm:ml-1 sm:pl-6">{dayItems.map(item => <li key={`${item.workspaceId}:${item.id}`}>
                    <button type="button" onClick={() => router.push(appointmentHref(item))} className="group flex min-h-[88px] w-full items-center gap-4 rounded-xl border border-[#dfe1e6] bg-white p-4 text-left transition hover:border-[#176d70] hover:bg-[#f5f8f6] hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#176d70] sm:px-5">
                      <span className="flex min-w-[78px] flex-col items-center justify-center rounded-lg bg-[#e3f2ef] px-3 py-2 text-[#124e50]"><Clock3 size={15}/><span className="mt-1 text-sm font-bold">{new Date(item.startsAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span><span className="mt-0.5 text-[10px] text-[#526b7a]">até {new Date(item.endsAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span></span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-[#172b4d]">Consulta</span><span className="mt-1 block truncate text-sm text-[#526b7a]">{item.unitName}</span></span>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${stateClasses[item.state] || 'bg-[#f1f2f4] text-[#626f86]'}`}>{stateLabels[item.state] || item.state}</span><ArrowUpRight size={17} className="shrink-0 text-[#8590a2] transition group-hover:text-[#176d70]"/>
                    </button>
                  </li>)}</ul>
                </section>)}</div>}
          {!visibleLoading && !visibleError && items.length > 0 && <p className="mt-5 border-t border-[#edf0f2] pt-4 text-xs text-[#778792]">A lista é atualizada automaticamente a cada 30 segundos.</p>}
        </section>
      </div>
    </main>
  </div>;
}
