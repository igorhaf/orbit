'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, CalendarClock, CalendarDays, Check, Clock3, RefreshCw, Sparkles } from 'lucide-react';
import { api } from '@/lib/api-client';
import {Modal} from '@/components/modal';
import { AppHeader } from '@/components/orbit-shell-ui';
import { useGastroUnits } from '@/components/gastro-units';

type Appointment = { id: string; workspaceId: string; startsAt: string; endsAt: string; state: string; unitName: string };
type AppointmentDetail = { id: string; kind: string; workspace_id: string; title: string; state: string; payload: Record<string, unknown> };
type RelatedSummary = { title: string; payload?: Record<string, unknown> };
const stateLabels: Record<string, string> = { scheduled: 'Agendada', confirmed: 'Confirmada', waiting: 'Aguardando' };
const stateClasses: Record<string, string> = {
  scheduled: 'bg-[#e9f2ff] text-[#0747a6]',
  confirmed: 'bg-[#dcfff1] text-[#216e4e]',
  waiting: 'bg-[#fff4e5] text-[#974f0c]',
};

function formatDate(value: Date, options: Intl.DateTimeFormatOptions) {
  return value.toLocaleDateString('pt-BR', options);
}

export function GastroUpcomingAppointmentsPanel({ compact = false, limit = 10 }: { compact?: boolean; limit?: number }) {
  const router = useRouter();
  const unitContext = useGastroUnits();
  const unitLabel = unitContext.selectedUnitId
    ? unitContext.units.find(unit => unit.id === unitContext.selectedUnitId)?.name || 'unidade selecionada'
    : 'unidades autorizadas';
  const [items, setItems] = useState<Appointment[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadedScope, setLoadedScope] = useState('');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [appointmentDetail, setAppointmentDetail] = useState<AppointmentDetail | null>(null);
  const [relatedNames, setRelatedNames] = useState<Record<string, string>>({});
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const selection = useRef(0);
  const dataScope = `appointments:${compact ? `sidebar-${limit}` : 'page'}:${unitContext.selectedUnitId || 'all-authorized'}`;

  useEffect(() => {
    if (!unitContext.ready || unitContext.accessDenied) return;
    let active = true;
    const query = new URLSearchParams({ limit: String(compact ? limit : 100) });
    if (unitContext.selectedUnitId) query.set('unit', unitContext.selectedUnitId);
    const refresh = () => void api<Appointment[]>(`/gastro/sidebar/upcoming-appointments?${query}`)
      .then(value => {
        if (active) {
          setItems(value.slice(0, compact ? limit : 100));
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
  }, [compact, dataScope, limit, unitContext.accessDenied, unitContext.ready, unitContext.selectedUnitId]);

  const visibleLoading = !unitContext.ready || (!unitContext.accessDenied && (loading || loadedScope !== dataScope));
  const visibleError = unitContext.accessDenied
    ? unitContext.errorMessage || 'Unidade indisponível para este perfil.'
    : error;

  async function openAppointment(item: Appointment) {
    const request = ++selection.current;
    setSelectedAppointment(item);
    setAppointmentDetail(null);
    setRelatedNames({});
    setDetailError('');
    setDetailLoading(true);
    try {
      const detail = await api<AppointmentDetail>(`/extensions/gastro-clinic/records/${encodeURIComponent(item.id)}`);
      if (selection.current !== request) return;
      if (detail.kind !== 'appointment' || detail.workspace_id !== item.workspaceId) throw new Error('Este agendamento não está disponível na unidade selecionada.');
      const relations: Array<[string, string]> = [
        ['patient_id', 'pessoa'],
        ['professional_id', 'profissional'],
        ['service_id', 'serviço'],
        ['insurance_provider_id', 'convênio'],
      ];
      const names = await Promise.all(relations.map(async ([field, label]) => {
        const id = detail.payload[field];
        if (typeof id !== 'string') return [field, ''] as const;
        try {
          const related = await api<RelatedSummary>(`/extensions/gastro-clinic/records/${encodeURIComponent(id)}`);
          return [field, related.title || label] as const;
        } catch {
          return [field, `Registro de ${label} indisponível`] as const;
        }
      }));
      if (selection.current !== request) return;
      setAppointmentDetail(detail);
      setRelatedNames(Object.fromEntries(names));
    } catch (reason) {
      if (selection.current === request) setDetailError((reason as Error).message || 'Não foi possível carregar os dados deste agendamento.');
    } finally {
      if (selection.current === request) setDetailLoading(false);
    }
  }

  function closeAppointment() {
    selection.current++;
    setSelectedAppointment(null);
    setAppointmentDetail(null);
    setRelatedNames({});
    setDetailError('');
  }

  const detailStateLabels: Record<string, string> = { scheduled: 'Agendada', confirmed: 'Confirmada', waiting: 'Aguardando atendimento' };
  const appointmentTime = (value: string) => new Date(value).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' });
  const appointmentModal = selectedAppointment ? <Modal extraWide title="Detalhes do agendamento" onClose={closeAppointment}>
    <div className="space-y-4 p-6">
      {detailLoading && <p role="status" className="text-sm text-[#626f86]">Carregando os dados da consulta…</p>}
      {detailError && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{detailError}</p>}
      {appointmentDetail && <dl className="grid gap-4 sm:grid-cols-2">
        <div><dt className="text-sm font-semibold text-[#626f86]">Início</dt><dd className="mt-1">{typeof appointmentDetail.payload.starts_at === 'string' ? appointmentTime(appointmentDetail.payload.starts_at) : appointmentTime(selectedAppointment.startsAt)}</dd></div>
        <div><dt className="text-sm font-semibold text-[#626f86]">Fim</dt><dd className="mt-1">{typeof appointmentDetail.payload.ends_at === 'string' ? appointmentTime(appointmentDetail.payload.ends_at) : appointmentTime(selectedAppointment.endsAt)}</dd></div>
        <div><dt className="text-sm font-semibold text-[#626f86]">Situação</dt><dd className="mt-1">{detailStateLabels[appointmentDetail.state] || appointmentDetail.state}</dd></div>
        <div><dt className="text-sm font-semibold text-[#626f86]">Unidade</dt><dd className="mt-1">{selectedAppointment.unitName}</dd></div>
        {(['patient_id', 'professional_id', 'service_id', 'insurance_provider_id'] as const).map((field, index) => {
          const labels = ['Pessoa atendida', 'Profissional', 'Procedimento/serviço', 'Convênio'];
          if (typeof appointmentDetail.payload[field] !== 'string') return null;
          return <div key={field}><dt className="text-sm font-semibold text-[#626f86]">{labels[index]}</dt><dd className="mt-1 break-words">{relatedNames[field] || 'Carregando…'}</dd></div>;
        })}
        {typeof appointmentDetail.payload.purpose === 'string' && <div className="sm:col-span-2"><dt className="text-sm font-semibold text-[#626f86]">Finalidade informada</dt><dd className="mt-1 whitespace-pre-wrap">{appointmentDetail.payload.purpose}</dd></div>}
      </dl>}
      <p className="border-t pt-3 text-xs text-[#626f86]">Os dados exibidos seguem as permissões do seu perfil.</p>
    </div>
  </Modal> : null;

  if (compact) return <>{appointmentModal}<section aria-label={`${limit} próximos agendamentos`}>
    {visibleLoading ? <p className="px-2 py-5 text-sm text-[#626f86]">Carregando consultas…</p>
      : visibleError ? <p role="alert" className="rounded-lg bg-[#ffebe6] px-3 py-2 text-sm text-[#ae2a19]">{visibleError}</p>
        : items.length === 0 ? <p className="px-2 py-3 text-sm text-[#626f86]">Nenhuma consulta nos próximos 30 dias em {unitLabel}.</p>
          : <ul className="space-y-1">{items.slice(0, limit).map(item => <li key={`${item.workspaceId}:${item.id}`}>
            <button type="button" onClick={() => void openAppointment(item)} className="flex min-h-14 w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-[#f1f2f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0c66e4]">
              <CalendarClock size={17} className="mt-0.5 shrink-0 text-[#0c66e4]"/>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[#172b4d]">{new Date(item.startsAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                <span className="mt-0.5 block truncate text-xs text-[#626f86]">{item.unitName} · {stateLabels[item.state] || item.state}</span>
              </span>
            </button>
          </li>)}</ul>}
  </section></>;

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

  return <><div className="flex min-h-screen flex-col bg-[#f7f8fa]">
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
                    <button type="button" onClick={() => void openAppointment(item)} className="group flex min-h-[88px] w-full items-center gap-4 rounded-xl border border-[#dfe1e6] bg-white p-4 text-left transition hover:border-[#176d70] hover:bg-[#f5f8f6] hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#176d70] sm:px-5">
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
  </div>{appointmentModal}</>;
}
