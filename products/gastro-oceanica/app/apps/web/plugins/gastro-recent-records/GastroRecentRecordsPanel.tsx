'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Clock3, FileClock, FileText, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { useGastroUnits } from '@/components/gastro-units';

type RecentRecord = { id: string; workspaceId: string; title: string; state: string; updatedAt: string; unitName: string };
const recordStateLabels: Record<string, string> = { active: 'Ativo', inactive: 'Inativo' };

export function GastroRecentRecordsPanel({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const unitContext = useGastroUnits();
  const unitLabel = unitContext.selectedUnitId ? unitContext.units.find(unit => unit.id === unitContext.selectedUnitId)?.name || 'unidade selecionada' : 'unidades autorizadas';
  const [items, setItems] = useState<RecentRecord[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadedScope, setLoadedScope] = useState('');
  const dataScope = `recent:${compact ? 'sidebar' : 'page'}:${unitContext.selectedUnitId || 'all-authorized'}`;
  useEffect(() => {
    if (!unitContext.ready || unitContext.accessDenied) return;
    let active = true;
    const query = new URLSearchParams({ limit: String(compact ? 5 : 100) });
    if (unitContext.selectedUnitId) query.set('unit', unitContext.selectedUnitId);
    const refresh = () => void api<RecentRecord[]>(`/gastro/sidebar/recent-records?${query}`)
      .then(value => { if (active) { setItems(value.slice(0, compact ? 5 : 100)); setError(''); setLoading(false); setLoadedScope(dataScope); } })
      .catch(reason => { if (active) { setError((reason as Error).message || 'Não foi possível carregar os prontuários.'); setLoading(false); setLoadedScope(dataScope); } });
    refresh();
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('data:changed', refresh);
    window.addEventListener('account:changed', refresh);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener('data:changed', refresh); window.removeEventListener('account:changed', refresh); };
  }, [compact, dataScope, unitContext.accessDenied, unitContext.ready, unitContext.selectedUnitId]);
  const openRecord = (item: RecentRecord) => router.push(`/extensions/gastro-clinic?kind=patient&workspace=${encodeURIComponent(item.workspaceId)}&record=${encodeURIComponent(item.id)}`);
  const updatedAt = (value: string) => value ? new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Data não informada';
  const visibleLoading = !unitContext.ready || (!unitContext.accessDenied && (loading || loadedScope !== dataScope));
  const visibleError = unitContext.accessDenied ? unitContext.errorMessage || 'Unidade indisponível para este perfil.' : error;

  if (compact) return <section aria-label="Últimos prontuários">
    {visibleLoading ? <p className="px-2 py-5 text-sm text-[#626f86]">Carregando prontuários…</p> : visibleError ? <p role="alert" className="rounded-lg bg-[#ffebe6] px-3 py-2 text-sm text-[#ae2a19]">{visibleError}</p> : items.length === 0 ? <p className="px-2 py-3 text-sm text-[#626f86]">Nenhum prontuário acessível em {unitLabel}.</p> : <ul className="space-y-1">{items.slice(0, 5).map(item => <li key={`${item.workspaceId}:${item.id}`}><button type="button" onClick={() => openRecord(item)} className="flex min-h-14 w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-[#f1f2f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0c66e4]">
      <FileText size={17} className="mt-0.5 shrink-0 text-[#0c66e4]"/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[#172b4d]">{item.title || 'Prontuário'}</span><span className="mt-0.5 block truncate text-xs text-[#626f86]">{item.unitName} · {updatedAt(item.updatedAt)}</span></span><Clock3 size={14} className="mt-1 shrink-0 text-[#8590a2]"/>
    </button></li>)}</ul>}
    <button type="button" onClick={() => router.push('/gastro-recent-records')} className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold text-[#0c66e4] hover:bg-[#f1f2f4]"><ArrowUpRight size={14}/> Ver todos os prontuários</button>
  </section>;

  return <main className="min-h-full w-full bg-[#f5f8f6] p-4 sm:p-6 lg:p-8">
    <div className="mx-auto w-full max-w-[1400px] space-y-6">
      <header className="relative isolate overflow-hidden rounded-2xl border border-[#dfe1e6] border-t-4 border-t-[#176d70] bg-white px-6 py-7 shadow-sm sm:px-8 sm:py-8">
        <div aria-hidden="true" className="absolute -right-12 -top-20 -z-10 h-64 w-64 rounded-full border-[36px] border-white/60"/>
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <span className="mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.12em] text-[#176d70]"><FileClock size={15}/> PRONTUÁRIOS · ACOMPANHAMENTO</span>
            <h1 className="text-[27px] font-bold tracking-tight text-[#172b4d] sm:text-[31px]">Últimos prontuários</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-[#626f86]">Acesse rapidamente os registros criados ou atualizados na unidade selecionada.</p>
          </div>
          <button type="button" onClick={() => window.dispatchEvent(new Event('data:changed'))} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#dfe1e6] bg-white px-4 text-sm font-semibold text-[#124e50] transition hover:bg-[#e3f2ef]"><RefreshCw size={16}/> Atualizar lista</button>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-3" aria-label="Resumo da listagem">
        <section className="flex min-h-[104px] items-center gap-4 rounded-xl border border-[#dfe1e6] bg-white px-5 py-4 shadow-sm"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e3f2ef] text-[#176d70]"><FileText size={21}/></span><div><p className="text-sm font-medium text-[#626f86]">Prontuários carregados</p><p className="mt-1 text-2xl font-bold text-[#172b4d]">{visibleLoading ? '—' : items.length}</p></div></section>
        <section className="flex min-h-[104px] items-center gap-4 rounded-xl border border-[#dfe1e6] bg-white px-5 py-4 shadow-sm"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e3f2ef] text-[#176d70]"><FileClock size={21}/></span><div className="min-w-0"><p className="text-sm font-medium text-[#626f86]">Escopo da consulta</p><p className="mt-1 truncate font-semibold text-[#172b4d]" title={unitLabel}>{unitLabel}</p></div></section>
        <section className="flex min-h-[104px] items-center gap-4 rounded-xl border border-[#dfe1e6] bg-white px-5 py-4 shadow-sm"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f5ede6] text-[#ad7347]"><Clock3 size={21}/></span><div><p className="text-sm font-medium text-[#626f86]">Sincronização</p><p className="mt-1 font-semibold text-[#172b4d]">Atualiza a cada 30 segundos</p></div></section>
      </div>

      <section aria-label="Lista de prontuários recentes" className="rounded-3xl border border-[#dfe7eb] bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[#edf0f2] pb-4">
          <div><p className="text-xs font-bold uppercase tracking-[.12em] text-[#176d70]">Prontuários</p><h2 className="mt-1 text-xl font-bold text-[#172b4d]">Acessados recentemente</h2><p className="mt-1 text-sm text-[#626f86]">Ordenados pela última atualização · até 100 registros</p></div>
          {!visibleLoading && !visibleError && <span className="rounded-full bg-[#e3f2ef] px-3 py-1 text-sm font-semibold text-[#124e50]">{items.length} {items.length === 1 ? 'registro' : 'registros'}</span>}
        </div>
        {visibleLoading ? <div className="grid gap-3 lg:grid-cols-2" aria-label="Carregando prontuários">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-[96px] animate-pulse rounded-xl bg-[#f1f2f4]"/>)}</div> : visibleError ? <div role="alert" className="rounded-xl border border-[#ffbdad] bg-[#fff4f2] p-5 text-sm text-[#ae2a19]">{visibleError}</div> : items.length === 0 ? <div className="flex flex-col items-center rounded-xl border border-dashed border-[#c1c7d0] bg-[#f7f8fa] px-6 py-16 text-center"><span className="flex h-16 w-16 items-center justify-center rounded-xl bg-white text-[#626f86] shadow-sm"><FileText size={28}/></span><h3 className="mt-4 text-lg font-semibold text-[#172b4d]">Nenhum prontuário encontrado</h3><p className="mt-1 max-w-md text-sm leading-6 text-[#626f86]">Não há registros acessíveis em {unitLabel}. Se você tiver acesso a outras unidades, selecione uma no menu lateral.</p></div> : <ul className="grid gap-3 lg:grid-cols-2">{items.map(item => <li key={`${item.workspaceId}:${item.id}`}><button type="button" onClick={() => openRecord(item)} className="group flex min-h-[104px] w-full items-center gap-4 rounded-xl border border-[#dfe1e6] bg-white p-4 text-left transition hover:border-[#176d70] hover:bg-[#f5f8f6] hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#176d70] sm:p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e3f2ef] text-[#176d70]"><FileText size={20}/></span>
          <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="truncate font-semibold text-[#172b4d]">{item.title || 'Prontuário'}</span><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${item.state === 'active' ? 'bg-[#dcfff1] text-[#216e4e]' : 'bg-[#f1f2f4] text-[#626f86]'}`}>{recordStateLabels[item.state] || item.state}</span></span><span className="mt-2 block truncate text-sm text-[#526b7a]">{item.unitName}</span><span className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#778792]"><Clock3 size={13}/>{updatedAt(item.updatedAt)}</span></span>
          <ArrowUpRight size={18} className="shrink-0 text-[#8590a2] transition group-hover:text-[#176d70]"/>
        </button></li>)}</ul>}
          {!visibleLoading && !visibleError && items.length > 0 && <p className="mt-5 border-t border-[#edf0f2] pt-4 text-xs text-[#778792]">A lista é atualizada automaticamente a cada 30 segundos.</p>}
      </section>
    </div>
  </main>;
}
