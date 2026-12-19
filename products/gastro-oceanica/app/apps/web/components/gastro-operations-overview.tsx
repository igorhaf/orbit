'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowUpRight, CalendarDays, ClipboardList, Users } from 'lucide-react';
import { api } from '@/lib/api-client';
import { getProfileSimulation } from '@/lib/session';
import type { User, Workspace } from '@/lib/api-contract';
import { hasEffectivePermission } from '@/lib/permissions';
import { useGastroUnits } from '@/components/gastro-units';

type Count = { kind: string; state: string; count: number };
type Summary = { counts: Count[] };
type ProfessionalOption = { id: string; label: string };
type Distribution = { label: string; count: number };
type BirthdayList = { day: string; total: number; birthdays: Array<{ name: string; day: string }> };
type DailyOverview = {
  total: number;
  patients: number;
  counts: Array<{ state: string; count: number }>;
  distributions: {
    services: Distribution[];
    insurance_providers: Distribution[];
    duration_minutes: Array<{ minutes: number; count: number }>;
    age_bands: Array<{ range: string; count: number }> | null;
    suppressed_age_bands: boolean;
    age_as_of_utc: string | null;
  };
};

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function localDayBounds(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const start = new Date(0);
  start.setHours(0, 0, 0, 0);
  start.setFullYear(year, month - 1, day);
  if (start.getFullYear() !== year || start.getMonth() !== month - 1 || start.getDate() !== day) return null;
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), through: end.toISOString() };
}

function localPeriodBounds(startDay: string, endDay: string) {
  const parseOrdinal = (value: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    const ordinal = date.getTime();
    return new Date(ordinal).toISOString().slice(0, 10) === value ? ordinal : null;
  };
  const first = parseOrdinal(startDay);
  const last = parseOrdinal(endDay);
  if (first === null || last === null || last < first || last - first >= 31 * 24 * 60 * 60 * 1000) return null;
  const start = localDayBounds(startDay);
  const end = localDayBounds(endDay);
  return start && end ? { from: start.from, through: end.through } : null;
}

const cards = [
  { kind: 'patient', label: 'Prontuários', state: null, icon: Users },
  { kind: 'professional', label: 'Profissionais ativos', state: 'active', icon: Activity },
  { kind: 'appointment', label: 'Agendamentos', state: null, icon: CalendarDays },
  { kind: 'encounter', label: 'Atendimentos em andamento', state: 'in_progress', icon: ClipboardList },
] as const;

export function GastroOperationsOverview({ user }: { user: User }) {
  const unitContext = useGastroUnits();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState('');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [periodStart, setPeriodStart] = useState(localDateValue);
  const [periodEnd, setPeriodEnd] = useState(localDateValue);
  const [professionalId, setProfessionalId] = useState('');
  const [professionals, setProfessionals] = useState<ProfessionalOption[]>([]);
  const [professionalsWorkspaceId, setProfessionalsWorkspaceId] = useState('');
  const [dailyOverview, setDailyOverview] = useState<DailyOverview | null>(null);
  const [birthdayState, setBirthdayState] = useState<{ scope: string; list: BirthdayList | null; unavailable: boolean; loading: boolean; requested: boolean; expanded: boolean }>({ scope: '', list: null, unavailable: false, loading: false, requested: false, expanded: false });
  const [activeProfileSimulation, setActiveProfileSimulation] = useState('');
  const [profileSimulationVersion, setProfileSimulationVersion] = useState(0);
  const birthdayRequestScope = JSON.stringify([user.id, user.is_root, [...(user.permissions || [])].sort(), activeProfileSimulation, profileSimulationVersion, workspaceId]);
  const birthdayScopeRef = useRef(birthdayRequestScope);
  const currentBirthdayState = birthdayState.scope === birthdayRequestScope ? birthdayState : null;
  const birthdayList = currentBirthdayState?.list ?? null;
  const birthdayUnavailable = currentBirthdayState?.unavailable ?? false;
  const loadingBirthdays = currentBirthdayState?.loading ?? false;
  const birthdaysExpanded = currentBirthdayState?.expanded ?? false;
  const birthdaysRequested = currentBirthdayState?.requested ?? false;
  const updateBirthdayState = useCallback((update: Partial<Omit<typeof birthdayState, 'scope'>>) => {
    setBirthdayState(current => ({
      scope: birthdayRequestScope,
      list: current.scope === birthdayRequestScope ? current.list : null,
      unavailable: current.scope === birthdayRequestScope ? current.unavailable : false,
      loading: current.scope === birthdayRequestScope ? current.loading : false,
      requested: current.scope === birthdayRequestScope ? current.requested : false,
      expanded: current.scope === birthdayRequestScope ? current.expanded : false,
      ...update,
    }));
  }, [birthdayRequestScope]);
  const [dailyUnavailable, setDailyUnavailable] = useState(false);
  const [loadingDailyOverview, setLoadingDailyOverview] = useState(false);
  const hasPermission = (permission: string) => hasEffectivePermission(user, permission);
  const canReadClinic = hasPermission('plugin.gastro-clinic.read');
  const canReadReports = hasPermission('plugin.gastro-reports.read');
  const canReadBirthdays = canReadClinic && canReadReports && !activeProfileSimulation;
  const canReadProfessionals = canReadReports && canReadClinic;
  const canReadEncounters = canReadClinic;
  const activeProfessionalId = canReadProfessionals && professionalsWorkspaceId === workspaceId ? professionalId : '';
  const periodInvalid = localPeriodBounds(periodStart, periodEnd) === null;
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);
  const [workspaceLoadFailed, setWorkspaceLoadFailed] = useState(false);
  const activeUnitId = unitContext.soleActiveUnitId;
  const availableUnits = useMemo(() => unitContext.units.filter(unit => unit.is_enabled).map(unit => ({ id: unit.id, name: unit.name, board_count: unit.board_count || 0 })), [unitContext.units]);
  const unitAccessible = Boolean(activeUnitId && availableUnits.some(row => row.id === activeUnitId));
  const unitAccessUnavailable = unitContext.ready && !unitContext.showUnitSelector && !unitAccessible;
  const [workspaceReload, setWorkspaceReload] = useState(0);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!unitContext.ready) return;
    const timer = window.setTimeout(() => {
      setWorkspaces(availableUnits);
      setWorkspaceId(current => !unitContext.showUnitSelector ? (unitAccessible ? activeUnitId || '' : '') : availableUnits.some(workspace => workspace.id === current) ? current
        : availableUnits[0]?.id || '');
      setWorkspaceLoadFailed(false);
      setLoadingWorkspaces(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user.id, workspaceReload, unitContext.ready, unitContext.showUnitSelector, activeUnitId, unitAccessible, availableUnits]);

  const loadSummary = useCallback(async () => {
    if (!workspaceId || !canReadClinic) { setSummary(null); setUnavailable(false); return; }
    setLoadingSummary(true);
    try {
      const result = await api<Summary>(`/extensions/gastro-clinic/workspaces/${encodeURIComponent(workspaceId)}/summary`);
      setSummary(result);
      setUnavailable(false);
    } catch {
      setSummary(null);
      setUnavailable(true);
    } finally {
      setLoadingSummary(false);
    }
  }, [canReadClinic, workspaceId]);

  const loadDailyOverview = useCallback(async () => {
    const bounds = localPeriodBounds(periodStart, periodEnd);
    if (!workspaceId || !bounds || !canReadReports) { setDailyOverview(null); setDailyUnavailable(false); return; }
    setLoadingDailyOverview(true);
    try {
      const query = new URLSearchParams({ from: bounds.from, through: bounds.through });
      if (activeProfessionalId) query.set('professional_id', activeProfessionalId);
      const result = await api<DailyOverview>(`/gastro-reports/workspaces/${encodeURIComponent(workspaceId)}/agenda-overview?${query}`);
      setDailyOverview(result);
      setDailyUnavailable(false);
    } catch {
      setDailyOverview(null);
      setDailyUnavailable(true);
    } finally {
      setLoadingDailyOverview(false);
    }
  }, [activeProfessionalId, canReadReports, periodEnd, periodStart, workspaceId]);

  const loadBirthdays = useCallback(async () => {
    if (!workspaceId || !canReadBirthdays) { updateBirthdayState({ list: null, unavailable: false }); return; }
    updateBirthdayState({ requested: true, loading: true });
    try {
      const query = new URLSearchParams({ day: localDateValue() });
      const result = await api<BirthdayList>(`/gastro-reports/workspaces/${encodeURIComponent(workspaceId)}/birthdays?${query}`);
      if (birthdayScopeRef.current !== birthdayRequestScope) return;
      updateBirthdayState({ list: result, unavailable: false });
    } catch {
      if (birthdayScopeRef.current !== birthdayRequestScope) return;
      updateBirthdayState({ list: null, unavailable: true });
    } finally {
      if (birthdayScopeRef.current === birthdayRequestScope) updateBirthdayState({ loading: false });
    }
  }, [birthdayRequestScope, canReadBirthdays, updateBirthdayState, workspaceId]);

  useEffect(() => {
    birthdayScopeRef.current = birthdayRequestScope;
  }, [birthdayRequestScope]);

  useEffect(() => {
    const updateSimulation = () => {
      birthdayScopeRef.current = `invalid:${birthdayScopeRef.current}`;
      setActiveProfileSimulation(getProfileSimulation());
      setProfileSimulationVersion(version => version + 1);
    };
    updateSimulation();
    window.addEventListener('orbit:profile-simulation-changed', updateSimulation);
    return () => window.removeEventListener('orbit:profile-simulation-changed', updateSimulation);
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void loadSummary(); }, 0);
    const refresh = () => { void loadSummary(); };
    window.addEventListener('data:changed', refresh);
    return () => { window.clearTimeout(initialLoad); window.removeEventListener('data:changed', refresh); };
  }, [loadSummary]);

  useEffect(() => {
    if (!workspaceId || !canReadProfessionals) return;
    let active = true;
    api<ProfessionalOption[]>(`/gastro-reports/workspaces/${encodeURIComponent(workspaceId)}/professionals`)
      .then(rows => {
        if (!active) return;
        setProfessionals(rows);
        setProfessionalsWorkspaceId(workspaceId);
        setProfessionalId(current => rows.some(row => row.id === current) ? current : '');
      })
      .catch(() => { if (active) setProfessionals([]); });
    return () => { active = false; };
  }, [canReadProfessionals, workspaceId]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void loadDailyOverview(); }, 0);
    const refresh = () => { void loadDailyOverview(); };
    window.addEventListener('data:changed', refresh);
    return () => { window.clearTimeout(initialLoad); window.removeEventListener('data:changed', refresh); };
  }, [loadDailyOverview]);

  const countFor = (kind: string, state: string | null) => {
    if (!summary) return null;
    const matches = summary.counts.filter(item => item.kind === kind && (!state || item.state === state));
    return matches.reduce((total, item) => total + item.count, 0);
  };

  return <section aria-labelledby="gastro-operations-title" className="mb-7 rounded-2xl border border-[#d9e3e8] bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.12em] text-[#52716f]">ROTINA ASSISTENCIAL E ADMINISTRATIVA</p>
        <h2 id="gastro-operations-title" className="mt-1 text-xl font-bold tracking-tight text-[#193b3b]">Painel operacional</h2>
        <p className="mt-1 max-w-2xl text-sm text-[#52666a]">Indicadores agregados dos registros que sua conta pode consultar. O painel não exibe nomes, contatos nem finalidade de atendimentos.</p>
      </div>
      {unitContext.showUnitSelector && <label className="min-w-[220px] text-sm font-medium text-[#33494d]">Unidade/Filial
        <select aria-label="Selecionar unidade/filial da Gastro Oceânica" disabled={loadingWorkspaces || workspaces.length === 0} value={workspaceId} onChange={event => setWorkspaceId(event.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-[#9aaeb1] bg-white px-3 text-sm text-[#193b3b] focus:border-[#176c67] focus:outline-none focus:ring-2 focus:ring-[#176c67]/20">
          {workspaces.length === 0 && <option value="">{loadingWorkspaces ? 'Carregando…' : 'Nenhuma unidade disponível'}</option>}
          {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
        </select>
      </label>}
    </div>

    {workspaces.length > 0 && <>
      {canReadClinic && <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-live="polite">
        {cards.map(card => {
          const Icon = card.icon;
          const value = countFor(card.kind, card.state);
          const content = <>
            <div className="flex items-center gap-2 text-sm font-medium text-[#52666a]"><Icon size={17} aria-hidden="true"/><span>{card.label}</span></div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-[#193b3b]">{loadingSummary ? '…' : value === null ? '—' : value}</p>
            {card.kind === 'encounter' && canReadEncounters && workspaceId && <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#176c67] group-hover:underline">Abrir registros de atendimento <ArrowUpRight size={16} aria-hidden="true"/></span>}
          </>;
          const cardClass = 'rounded-xl border border-[#e0e9e9] bg-[#f7faf9] p-4';
          return card.kind === 'encounter' && canReadEncounters && workspaceId
            ? <Link key={card.kind} href={`/extensions/gastro-clinic?workspace=${encodeURIComponent(workspaceId)}&kind=encounter`} aria-label={`Abrir registros de atendimento no escopo selecionado; ${card.label}: ${value ?? 'indisponível'}`} className={`${cardClass} group block min-h-11 hover:border-[#176c67] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176c67]`}>{content}</Link>
            : <article key={card.kind} className={cardClass}>{content}</article>;
        })}
      </div>}
      <p className="mt-3 min-h-5 text-xs text-[#52666a]" role={unavailable || !canReadClinic ? 'status' : undefined}>
        {canReadClinic ? loadingSummary ? 'Atualizando indicadores…' : unavailable ? 'Indicadores indisponíveis para a unidade/filial selecionada ou perfil.' : summary?.counts.length === 0 ? 'Nenhum indicador foi disponibilizado no escopo atual.' : 'Os valores refletem apenas registros autorizados no escopo selecionado.' : 'Os indicadores de cadastros clínicos não estão disponíveis para este perfil.'}
      </p>
      {canReadReports && <section aria-labelledby="gastro-daily-title" className="mt-6 border-t border-[#e0e9e9] pt-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="gastro-daily-title" className="text-base font-bold text-[#193b3b]">Movimento da agenda</h3>
            <p className="mt-1 text-sm text-[#52666a]">Totais do período selecionado; sem nomes ou finalidade de atendimento.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="text-sm font-medium text-[#33494d]">De
              <input aria-label="Início do período da agenda" type="date" value={periodStart} onChange={event => setPeriodStart(event.target.value)} className="mt-1 block min-h-11 rounded-lg border border-[#9aaeb1] bg-white px-3 text-sm text-[#193b3b] focus:border-[#176c67] focus:outline-none focus:ring-2 focus:ring-[#176c67]/20"/>
            </label>
            <label className="text-sm font-medium text-[#33494d]">Até
              <input aria-label="Fim do período da agenda" type="date" value={periodEnd} onChange={event => setPeriodEnd(event.target.value)} className="mt-1 block min-h-11 rounded-lg border border-[#9aaeb1] bg-white px-3 text-sm text-[#193b3b] focus:border-[#176c67] focus:outline-none focus:ring-2 focus:ring-[#176c67]/20"/>
            </label>
            {canReadProfessionals && <label className="min-w-[220px] text-sm font-medium text-[#33494d]">Profissional
              <select aria-label="Filtrar movimento por profissional" value={professionalId} onChange={event => setProfessionalId(event.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-[#9aaeb1] bg-white px-3 text-sm text-[#193b3b] focus:border-[#176c67] focus:outline-none focus:ring-2 focus:ring-[#176c67]/20">
                <option value="">Todos os profissionais</option>
                {(professionalsWorkspaceId === workspaceId ? professionals : []).map(professional => <option key={professional.id} value={professional.id}>{professional.label}</option>)}
              </select>
            </label>}
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-live="polite">
          {[
            ['patients', 'Prontuários'], ['scheduled', 'Agendados'], ['confirmed', 'Confirmados'], ['waiting', 'Aguardando atendimento'],
            ['completed', 'Atendidos'], ['no_show', 'Não compareceram'], ['cancelled', 'Cancelados'],
          ].map(([state, label]) => <article key={state} className="rounded-xl border border-[#e0e9e9] bg-[#f7faf9] p-4">
            <p className="text-sm font-medium text-[#52666a]">{label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#193b3b]">{loadingDailyOverview ? '…' : dailyUnavailable || periodInvalid ? '—' : state === 'patients' ? dailyOverview?.patients ?? 0 : dailyOverview?.counts.find(item => item.state === state)?.count ?? 0}</p>
          </article>)}
        </div>
        <p className="mt-3 min-h-5 text-xs text-[#52666a]" role={dailyUnavailable || periodInvalid ? 'status' : undefined}>
          {loadingDailyOverview ? 'Atualizando movimento…' : periodInvalid ? 'Selecione um intervalo válido de até 31 dias.' : dailyUnavailable ? 'Movimento indisponível para a unidade/filial selecionada ou perfil.' : `${dailyOverview?.total ?? 0} agendamento(s) no período selecionado.`}
        </p>
        {!dailyUnavailable && !periodInvalid && <div className="mt-5 grid gap-3 lg:grid-cols-2 2xl:grid-cols-4">
          {[
            { id: 'services', title: 'Procedimentos e serviços', rows: dailyOverview?.distributions.services.map(item => ({ label: item.label, value: item.count })) || [] },
            { id: 'insurance', title: 'Convênios', rows: dailyOverview?.distributions.insurance_providers.map(item => ({ label: item.label, value: item.count })) || [] },
            { id: 'duration', title: 'Duração registrada', rows: dailyOverview?.distributions.duration_minutes.map(item => ({ label: `${item.minutes} min`, value: item.count })) || [] },
            ...(canReadClinic ? [{ id: 'age', title: 'Distribuição etária · faixas de 10 anos', rows: (dailyOverview?.distributions.age_bands || []).map(item => ({ label: `${item.range} anos`, value: item.count })) }] : []),
          ].map(group => <section key={group.id} aria-labelledby={`gastro-daily-${group.id}`} className="rounded-xl border border-[#e0e9e9] bg-[#f7faf9] p-4">
            <h4 id={`gastro-daily-${group.id}`} className="text-sm font-bold text-[#193b3b]">{group.title}</h4>
            {loadingDailyOverview ? <p className="mt-3 text-sm text-[#52666a]">Carregando…</p> : group.rows.length ? <ul className="mt-3 space-y-2 text-sm">
              {group.rows.map((item, index) => <li key={`${item.label}-${index}`} className="flex items-start justify-between gap-3 text-[#52666a]"><span className="min-w-0 break-words">{item.label}</span><span className="shrink-0 font-semibold tabular-nums text-[#193b3b]">{item.value}</span></li>)}
            </ul> : <p className="mt-3 text-sm text-[#52666a]">Sem dados autorizados neste dia.</p>}
            {group.id === 'age' && dailyOverview?.distributions.suppressed_age_bands && <p className="mt-3 text-xs text-[#52666a]">Faixas com menos de cinco pessoas foram omitidas para proteger a privacidade.</p>}
            {group.id === 'age' && dailyOverview?.distributions.age_as_of_utc && <p className="mt-1 text-xs text-[#52666a]">Idades calculadas em {new Date(`${dailyOverview.distributions.age_as_of_utc}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}.</p>}
          </section>)}
        </div>}
      </section>}
      {canReadBirthdays && <section aria-labelledby="gastro-birthdays-title" className="mt-6 border-t border-[#e0e9e9] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 id="gastro-birthdays-title" className="text-base font-bold text-[#193b3b]">Aniversariantes do dia</h3>
            <p className="mt-1 text-sm text-[#52666a]">Nomes exibidos para quem tem acesso aos cadastros clínicos; o ano de nascimento não é retornado.</p>
          </div>
          <button type="button" onClick={() => { if (!birthdaysRequested || birthdayUnavailable || (birthdayList && birthdayList.total <= 5)) void loadBirthdays(); else updateBirthdayState({ expanded: !birthdaysExpanded }); }} disabled={loadingBirthdays || !workspaceId} className="inline-flex min-h-11 items-center rounded-lg border border-[#9aaeb1] px-4 text-sm font-semibold text-[#193b3b] hover:bg-[#f1f6f5] disabled:opacity-60">
            {loadingBirthdays ? 'Carregando…' : birthdayUnavailable ? 'Tentar novamente' : birthdaysRequested && birthdayList?.total && birthdayList.total > 5 ? birthdaysExpanded ? 'Mostrar menos' : 'Ver lista completa' : birthdaysRequested ? 'Atualizar lista' : 'Carregar lista'}
          </button>
        </div>
        {birthdayUnavailable && <p className="mt-3 text-sm text-[#52666a]" role="status">Não foi possível consultar a lista. Unidades com mais de 5.000 cadastros precisam de uma projeção indexada antes de habilitar esta consulta.</p>}
        {birthdayList && <>
          <p className="mt-3 text-xs text-[#52666a]">{birthdayList.total} pessoa(s) fazem aniversário hoje, conforme a data local do navegador.</p>
          {birthdayList.total === 0 ? <p className="mt-3 rounded-xl border border-[#e0e9e9] bg-[#f7faf9] p-4 text-sm text-[#52666a]">Nenhum aniversário encontrado para hoje.</p> : <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-live="polite">
            {(birthdaysExpanded ? birthdayList.birthdays : birthdayList.birthdays.slice(0, 5)).map((birthday, index) => <li key={`${birthday.day}-${birthday.name}-${index}`} className="rounded-xl border border-[#e0e9e9] bg-[#f7faf9] p-3 text-sm font-medium text-[#193b3b]">{birthday.name}</li>)}
          </ul>}
          {!birthdaysExpanded && birthdayList.total > 5 && <p className="mt-2 text-xs text-[#52666a]">Mostrando 5 de {birthdayList.total}.</p>}
        </>}
      </section>}
    </>}

    {(workspaces.length === 0 || unitAccessUnavailable) && !loadingWorkspaces && <div className="mt-5 rounded-lg bg-[#f7faf9] p-4 text-sm text-[#52666a]">
      <p>{unitAccessUnavailable ? 'Seu perfil não tem acesso à unidade ativa. Peça ao ROOT para conceder acesso em Acessos → Unidades / Filiais.' : workspaceLoadFailed ? 'Não foi possível carregar as unidades agora.' : 'Crie ou peça acesso a uma unidade para visualizar a operação.'}</p>
      {workspaceLoadFailed && <button type="button" onClick={() => setWorkspaceReload(value => value + 1)} className="mt-2 min-h-10 rounded-lg border border-[#9aaeb1] px-3 font-semibold text-[#193b3b] hover:bg-[#f1f6f5]">Tentar novamente</button>}
    </div>}

    <nav aria-label="Acessos rápidos da Gastro Oceânica" className="mt-4 flex flex-wrap gap-2">
      {canReadClinic && <>
        <Link href="/extensions/gastro-clinic" className="inline-flex min-h-11 items-center rounded-lg bg-[#176c67] px-4 text-sm font-semibold text-white hover:bg-[#125a56]">Abrir cadastros</Link>
        <Link href="/extensions/gastro-clinic?kind=patient" className="inline-flex min-h-11 items-center rounded-lg border border-[#176c67] px-4 text-sm font-semibold text-[#193b3b] hover:bg-[#f1f6f5]">Abrir prontuários</Link>
        <Link href="/extensions/gastro-clinic?kind=appointment" className="inline-flex min-h-11 items-center rounded-lg border border-[#9aaeb1] px-4 text-sm font-semibold text-[#193b3b] hover:bg-[#f1f6f5]">Agendamentos</Link>
        <Link href="/calendar" className="inline-flex min-h-11 items-center rounded-lg border border-[#9aaeb1] px-4 text-sm font-semibold text-[#193b3b] hover:bg-[#f1f6f5]">Abrir agenda</Link>
      </>}
      {canReadReports && <Link href="/gastro-reports" className="inline-flex min-h-11 items-center rounded-lg border border-[#9aaeb1] px-4 text-sm font-semibold text-[#193b3b] hover:bg-[#f1f6f5]">Relatórios</Link>}
      {hasPermission('plugin.gastro-inventory.read') && <Link href="/gastro-inventory" className="inline-flex min-h-11 items-center rounded-lg border border-[#9aaeb1] px-4 text-sm font-semibold text-[#193b3b] hover:bg-[#f1f6f5]">Abrir estoque</Link>}
      {hasPermission('plugin.gastro-finance.read') && <Link href="/gastro-finance" className="inline-flex min-h-11 items-center rounded-lg border border-[#9aaeb1] px-4 text-sm font-semibold text-[#193b3b] hover:bg-[#f1f6f5]">Abrir financeiro</Link>}
    </nav>
  </section>;
}
