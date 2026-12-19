'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock3, ExternalLink, RefreshCw, RotateCw, Send, Unplug } from 'lucide-react';
import { AccessShell, accessButton, accessInput, accessPanel } from '@/components/access-shell';
import { AuthScreen } from '@/components/auth-screen';
import { OrbitLoadingState } from '@/components/orbit-loading-state';
import { useConfirmModal } from '@/components/ui';
import { usePluginAvailability } from '@/lib/plugin-availability';
import { api, send } from '@/lib/api-client';
import { clearSession, getToken, getUser } from '@/lib/session';
import type { User } from '@/lib/api-contract';

type Job = { id: string; source: string | null; project: string | null; status: string; stage: string | null; createdAt: string | null; updatedAt: string | null };
type Entry = { id: string; at: string | null; level: string; stage: string | null; event: string };
type Demand = { id: string; title: string; description: string; list: string; evidenceUrl: string | null; evidenceExcerpt: string | null; confidence: number | null; classification: 'observed' | 'inferred' | 'gap'; reviewStatus: 'proposed' | 'approved' | 'rejected' };
type Overview = { connection: 'connected' | 'disconnected' | 'unavailable'; message: string; observedAt: string; jobs: Job[]; nextCursor: string | null };
type Logs = { jobId: string; observedAt: string; entries: Entry[]; nextCursor: string | null };
type DemandReport = { jobId: string; observedAt: string; demands: Demand[]; truncated: boolean };
type Group = { id: string; name: string; board_count?: number };
type ExportResult = { ok: boolean; boardId: string; title: string; listCount: number; cardCount: number; workspaceUrl: string };

const neutral = 'border-[#dfe1e6] bg-[#f1f2f4] text-[#44546f]';
function statusTone(status: string) {
  const value = status.toLowerCase();
  if (['success', 'completed', 'complete', 'passed', 'done', 'approved'].includes(value)) return 'border-[#abf5d1] bg-[#dcfff1] text-[#216e4e]';
  if (['failed', 'error', 'blocked', 'cancelled', 'rejected'].includes(value)) return 'border-[#ffbdad] bg-[#ffebe6] text-[#ae2a19]';
  if (['running', 'queued', 'pending', 'waiting', 'retrying', 'proposed'].includes(value)) return 'border-[#f5cd47] bg-[#fff7d6] text-[#7f5f01]';
  return neutral;
}
function label(value: string) { return value.replaceAll('_', ' ').replaceAll('-', ' '); }
function time(value: string | null) { return value ? new Date(value).toLocaleString('pt-BR') : '—'; }
function safeBoardTitle(value: string) {
  return value.replace(/((?:login|username|user|email|senha|password|passcode|cookie|session|credential)\s*[:=]\s*)[^\s,;]+/gi, '$1[removido]')
    .replace(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi, '[email removido]')
    .replace(/\+?\d(?:[\s().-]*\d){7,14}/g, '[telefone removido]')
    .trim().slice(0, 160);
}

export default function SpiderOperationsPage() {
  const availability = usePluginAvailability();
  const canRead = availability.enabled('environment-management', 'environments.read');
  const canManage = availability.enabled('environment-management', 'environments.manage');
  const [user, setUser] = useState<User | null>(null);
  const [sessionResolved, setSessionResolved] = useState(false);
  const [report, setReport] = useState<Overview | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [logs, setLogs] = useState<Logs | null>(null);
  const [demandReport, setDemandReport] = useState<DemandReport | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupId, setGroupId] = useState('');
  const [boardTitle, setBoardTitle] = useState('');
  const [approvalReasons, setApprovalReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [groupError, setGroupError] = useState('');
  const [busy, setBusy] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const { confirm, confirmationModal } = useConfirmModal();

  useEffect(() => { let active = true; const cached = getUser(); if (!getToken()) { queueMicrotask(() => { if (active) setSessionResolved(true); }); return () => { active = false; }; } void api<User>('/auth/me').then(value => { if (active) setUser(value); }).catch(error => { if (!active) return; const status = (error as Error & { status?: number }).status; if (status === 401 || status === 403) clearSession(); else if (cached) setUser(cached); }).finally(() => { if (active) setSessionResolved(true); }); return () => { active = false; }; }, []);

  const refresh = useCallback(async () => {
    const next = await api<Overview>('/spider-operations');
    setReport(next);
    setError('');
    setSelectedId(current => current && next.jobs.some(job => job.id === current) ? current : next.jobs[0]?.id || '');
  }, []);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    let inFlight = false;
    const load = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const next = await api<Overview>('/spider-operations');
        if (active) {
          setReport(next);
          setError('');
          setSelectedId(current => current && next.jobs.some(job => job.id === current) ? current : next.jobs[0]?.id || '');
          setBoardTitle(current => current || safeBoardTitle(next.jobs[0]?.project || next.jobs[0]?.source || 'Projeto externo'));
        }
      } catch (cause) { if (active) setError((cause as Error).message); }
      finally { inFlight = false; }
    };
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [canRead]);

  const selected = useMemo(() => report?.jobs.find(job => job.id === selectedId) || null, [report, selectedId]);
  const selectedLogs = logs?.jobId === selected?.id ? logs : null;
  const selectedDemands = demandReport?.jobId === selected?.id ? demandReport : null;
  const approvedDemands = selectedDemands?.demands.filter(demand => demand.reviewStatus === 'approved') || [];
  const lists = [...new Set(approvedDemands.map(demand => demand.list.trim()).filter(Boolean))];
  const canExport = Boolean(canManage && selected && selectedDemands && !selectedDemands.truncated && approvedDemands.length > 0 && approvedDemands.length <= 500 && groupId && safeBoardTitle(boardTitle) && lists.length > 0 && lists.length <= 20);

  useEffect(() => {
    if (!canRead || !selected) return;
    let active = true;
    let inFlight = false;
    const load = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const next = await api<Logs>(`/spider-operations/jobs/${encodeURIComponent(selected.id)}/logs`);
        if (active) { setLogs(next); setError(''); }
      } catch (cause) { if (active) setError((cause as Error).message); }
      finally { inFlight = false; }
    };
    void load();
    const timer = window.setInterval(() => void load(), 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [canRead, selected]);

  useEffect(() => {
    if (!canRead || !selected) return;
    let active = true;
    let inFlight = false;
    const load = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const next = await api<DemandReport>(`/spider-operations/jobs/${encodeURIComponent(selected.id)}/demands`);
        if (active) { setDemandReport(next); setError(''); }
      } catch (cause) { if (active) setError((cause as Error).message); }
      finally { inFlight = false; }
    };
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [canRead, selected]);

  useEffect(() => {
    if (!canManage) return;
    let active = true;
    void api<Group[]>('/environment-management/provision/workspaces').then(value => {
      if (!active) return;
      setGroups(Array.isArray(value) ? value : []);
      setGroupId(current => current || (Array.isArray(value) ? value[0]?.id || '' : ''));
      setGroupError('');
    }).catch(cause => { if (active) setGroupError((cause as Error).message); });
    return () => { active = false; };
  }, [canManage]);

  async function approve(demand: Demand) {
    const reason = approvalReasons[demand.id]?.trim();
    if (!selected || !reason) return;
    setBusy(`approve:${demand.id}`);
    setError('');
    try {
      await send(`/spider-operations/jobs/${encodeURIComponent(selected.id)}/demands/${encodeURIComponent(demand.id)}/approve`, 'POST', { reason });
      setApprovalReasons(current => ({ ...current, [demand.id]: '' }));
      const latest = await api<DemandReport>(`/spider-operations/jobs/${encodeURIComponent(selected.id)}/demands`);
      setDemandReport(latest);
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(''); }
  }

  async function exportProject() {
    if (!selected || !selectedDemands || !canExport) return;
    setBusy('export');
    setError('');
    setExportResult(null);
    try {
      const requestId = window.crypto.randomUUID();
      const result = await send<ExportResult>('/environment-management/provision/workspace-project', 'POST', {
        requestId,
        title: safeBoardTitle(boardTitle),
        groupId,
        sourceJobId: selected.id,
        demandIds: approvedDemands.map(demand => demand.id),
        lists,
      });
      setExportResult(result);
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(''); }
  }

  function requestExport() {
    if (!selected || !canExport) return;
    const groupName = groups.find(group => group.id === groupId)?.name || 'Grupo selecionado';
    confirm({
      title: 'Criar quadro no Workspace?',
      description: `O Forge será consultado novamente para validar ${approvedDemands.length} demanda(s) aprovada(s). O quadro “${safeBoardTitle(boardTitle)}” será criado no Grupo “${groupName}”, com as listas: ${lists.join(', ')}. O Workspace enviará somente IDs de demandas e metadados operacionais; textos, logins e dados pessoais não são enviados pelo navegador.`,
      confirmLabel: 'Criar quadro',
      destructive: false,
    }, exportProject);
  }

  async function submitAction(action: 'retry' | 'intervene') {
    if (!selected || !actionReason.trim()) return;
    setBusy(action);
    setError('');
    try {
      await send(`/spider-operations/jobs/${encodeURIComponent(selected.id)}/actions`, 'POST', { action, reason: actionReason.trim() });
      setActionReason('');
      await refresh();
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(''); }
  }

  if (!sessionResolved) return <OrbitLoadingState/>;
  if (!user) return <AuthScreen onDone={setUser}/>;
  return <AccessShell user={user} title="Rastreios externos">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="max-w-3xl text-sm text-[#626f86]">Acompanhe rastreios de projetos externos executados pelo Forge. Demandas precisam de aprovação explícita antes de virarem cartões no Workspace.</p>{report && <p className="mt-2 text-xs text-[#626f86]">Última consulta: {time(report.observedAt)} · atualização automática a cada 5 segundos</p>}</div>
      <button type="button" className={`${accessButton} !bg-[#44546f]`} disabled={Boolean(busy) || !canRead} onClick={() => { setBusy('refresh'); void refresh().catch(cause => setError((cause as Error).message)).finally(() => setBusy('')); }}><RefreshCw size={15} className="mr-2 inline"/>Atualizar</button>
    </header>

    {error && <p role="alert" className="rounded-lg bg-[#ffebe6] p-4 text-sm text-[#ae2a19]">{error}</p>}
    {!availability.ready && <p className={accessPanel}>Carregando permissões…</p>}
    {availability.ready && !canRead && <p className={accessPanel}>O acompanhamento de rastreios não está disponível para seu perfil.</p>}
    {canRead && !report && !error && <p className={accessPanel}>Consultando a API de rastreios do Forge…</p>}

    {canRead && report?.connection !== 'connected' && report && <section className={`${accessPanel} flex items-start gap-3`} role="status"><Unplug className="mt-0.5 shrink-0 text-[#0c66e4]" size={20}/><div><h2 className="font-bold">{report.connection === 'disconnected' ? 'Integração desconectada' : 'Forge indisponível'}</h2><p className="mt-1 text-sm text-[#626f86]">{report.message}</p><p className="mt-2 text-xs text-[#626f86]">Configure `ORBIT_SPIDER_FORGE_API_URL` e `ORBIT_SPIDER_FORGE_API_TOKEN` no serviço do Workspace. Nenhum dado local é apresentado como estado atual.</p></div></section>}

    {canRead && report?.connection === 'connected' && <>
      <section aria-label="Resumo dos rastreios" className="grid gap-3 sm:grid-cols-3"><Summary label="Jobs observados" value={report.jobs.length} icon={<Activity size={16}/>}/><Summary label="Em andamento" value={report.jobs.filter(job => ['running', 'queued', 'pending', 'retrying'].includes(job.status.toLowerCase())).length} icon={<Clock3 size={16}/>}/><Summary label="Com falha" value={report.jobs.filter(job => ['failed', 'error', 'blocked'].includes(job.status.toLowerCase())).length} icon={<AlertTriangle size={16}/>}/></section>
      <section className="grid items-start gap-4 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.2fr)]">
        <div className={`${accessPanel} space-y-3`}><div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Jobs de spider</h2><span className="rounded-full border border-[#abf5d1] bg-[#dcfff1] px-2.5 py-1 text-xs font-semibold text-[#216e4e]">Conectado ao Forge</span></div>
          {report.jobs.length === 0 && <p className="rounded-lg bg-[#f7f8fa] p-3 text-sm text-[#626f86]">Nenhum job de rastreio informado pelo Forge.</p>}
          <ul className="space-y-2">{report.jobs.map(job => <li key={job.id}><button type="button" aria-current={selectedId === job.id ? 'true' : undefined} onClick={() => { setSelectedId(job.id); setBoardTitle(safeBoardTitle(job.project || job.source || 'Projeto externo')); }} className={`w-full rounded-lg border p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0c66e4] ${selectedId === job.id ? 'border-[#0c66e4] bg-[#e9f2ff]' : 'border-[#dfe1e6] hover:bg-[#f7f8fa]'}`}><span className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 truncate font-semibold">{job.project || job.source || job.id}</span><span className={`rounded-full border px-2 py-1 text-[11px] font-bold ${statusTone(job.status)}`}>{label(job.status)}</span></span><span className="mt-1 block text-xs text-[#626f86]">{job.stage ? `${label(job.stage)} · ` : ''}{time(job.updatedAt)}</span></button></li>)}</ul>
        </div>
        <div className={`${accessPanel} min-w-0 space-y-4`}>
          {selected ? <>
            <header className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h2 className="break-words text-lg font-bold">{selected.project || selected.source || selected.id}</h2><p className="mt-1 break-all font-mono text-xs text-[#626f86]">Job {selected.id}</p></div><span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${statusTone(selected.status)}`}>{label(selected.status)}</span></header>
            <div className="grid gap-2 sm:grid-cols-3"><Meta label="Fonte" value={selected.source}/><Meta label="Etapa" value={selected.stage}/><Meta label="Atualizado" value={time(selected.updatedAt)}/></div>
            <section aria-labelledby="spider-log-title"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 id="spider-log-title" className="font-bold">Eventos operacionais</h3><span className="text-xs text-[#626f86]">{selectedLogs ? `Consultado ${time(selectedLogs.observedAt)}` : 'Aguardando eventos'}</span></div><div className="max-h-52 min-h-24 space-y-2 overflow-auto rounded-lg bg-[#172b4d] p-3 font-mono text-xs text-[#deebff]" aria-live="polite">{selectedLogs?.entries.length ? selectedLogs.entries.map(entry => <article key={entry.id} className="grid grid-cols-[auto_1fr] gap-x-3 border-b border-white/10 pb-2 last:border-0"><time className="text-[#a9b8ca]">{time(entry.at)}</time><span className="min-w-0"><strong className="mr-2 text-[#79c0ff]">{entry.level.toUpperCase()}{entry.stage ? ` · ${label(entry.stage)}` : ''}</strong><span className="whitespace-pre-wrap break-words">{label(entry.event)}</span></span></article>) : <p className="text-[#a9b8ca]">{selectedLogs ? 'O Forge não retornou eventos.' : 'Consultando eventos…'}</p>}</div><p className="mt-1 text-xs text-[#626f86]">Somente códigos e metadados operacionais; sem corpos, conteúdo de página ou credenciais.</p></section>

            <section aria-labelledby="spider-demands-title" className="space-y-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 id="spider-demands-title" className="text-lg font-bold">Demandas identificadas</h3><p className="text-xs text-[#626f86]">Somente demandas explicitamente aprovadas podem seguir para o Workspace.</p></div><span className="text-xs text-[#626f86]">{selectedDemands ? `${selectedDemands.demands.length} demandas · consultado ${time(selectedDemands.observedAt)}` : 'Aguardando demandas'}</span></div>
              {selectedDemands?.truncated && <p role="alert" className="rounded-lg bg-[#fff7d6] p-3 text-sm text-[#7f5f01]">Este rastreio excede 500 demandas. Reduza o escopo no Forge antes de exportar.</p>}
              {!selectedDemands && <p className="rounded-lg bg-[#f7f8fa] p-3 text-sm text-[#626f86]">Consultando catálogo de demandas…</p>}
              {selectedDemands?.demands.length === 0 && <p className="rounded-lg bg-[#f7f8fa] p-3 text-sm text-[#626f86]">Este job ainda não apresenta demandas.</p>}
              <ul className="space-y-3">{selectedDemands?.demands.map(demand => <li key={demand.id} className="rounded-lg border border-[#dfe1e6] p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h4 className="break-words font-semibold">{demand.title}</h4><p className="mt-1 text-xs text-[#626f86]">{label(demand.classification)} · lista “{demand.list}” · {demand.confidence === null ? 'confiança não informada' : `${Math.round(demand.confidence * 100)}% de confiança`}</p></div><span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${statusTone(demand.reviewStatus)}`}>{demand.reviewStatus === 'approved' ? 'Aprovada' : demand.reviewStatus === 'rejected' ? 'Rejeitada' : 'Pendente de aprovação'}</span></div>
                {demand.description && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-[#44546f]">{demand.description}</p>}
                {demand.evidenceExcerpt && <blockquote className="mt-3 border-l-2 border-[#c1c7d0] pl-3 text-xs text-[#626f86]">Evidência observada: {demand.evidenceExcerpt}</blockquote>}
                {demand.evidenceUrl && <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0c66e4] underline" href={demand.evidenceUrl} target="_blank" rel="noreferrer">Fonte da evidência <ExternalLink size={12}/></a>}
                {canManage && demand.reviewStatus === 'proposed' && <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]"><label className="sr-only" htmlFor={`approve-reason-${demand.id}`}>Motivo para aprovar demanda</label><input id={`approve-reason-${demand.id}`} className={accessInput} value={approvalReasons[demand.id] || ''} maxLength={4000} onChange={event => setApprovalReasons(current => ({ ...current, [demand.id]: event.target.value }))} placeholder="Motivo para aprovar esta demanda"/><button type="button" disabled={Boolean(busy) || !(approvalReasons[demand.id] || '').trim()} onClick={() => void approve(demand)} className={accessButton}>{busy === `approve:${demand.id}` ? 'Aprovando…' : 'Aprovar no Forge'}</button></div>}
              </li>)}</ul>
            </section>

            {canManage && <section className="space-y-3 rounded-lg border border-[#dfe1e6] p-3"><div><h3 className="font-bold">Criar quadro no Workspace</h3><p className="mt-1 text-xs text-[#626f86]">A API do Workspace reconsulta o Forge e valida os IDs e aprovações no momento da criação. Até 500 demandas. O navegador envia apenas IDs aprovados e metadados do quadro.</p></div>
              {groupError && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">Não foi possível carregar os Grupos: {groupError}</p>}
              <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Nome do quadro<input className={`${accessInput} mt-1`} value={boardTitle} maxLength={160} onChange={event => setBoardTitle(event.target.value)} placeholder="Projeto externo"/></label><label className="block text-sm font-medium">Grupo do Workspace<select className={`${accessInput} mt-1`} value={groupId} onChange={event => setGroupId(event.target.value)} disabled={!groups.length}><option value="">{groups.length ? 'Selecione um Grupo' : 'Nenhum Grupo disponível'}</option>{groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label></div>
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-[#626f86]">{approvedDemands.length} aprovada(s) · {lists.length} lista(s){lists.length > 20 ? ' · limite máximo: 20 listas' : ''}</p><button type="button" disabled={!canExport || Boolean(busy)} className={accessButton} onClick={requestExport}>{busy === 'export' ? 'Criando quadro…' : 'Criar quadro com aprovadas'}</button></div>
              {exportResult && <p role="status" className="rounded-lg border border-[#abf5d1] bg-[#dcfff1] p-3 text-sm text-[#216e4e]">Quadro “{exportResult.title}” criado com {exportResult.cardCount} cartões em {exportResult.listCount} listas. <a className="font-semibold underline" href={exportResult.workspaceUrl} target="_blank" rel="noreferrer">Abrir quadro</a></p>}
            </section>}
            {canManage && <section className="space-y-3 rounded-lg border border-[#dfe1e6] p-3"><div><h3 className="font-bold">Solicitar retry ou intervenção</h3><p className="mt-1 text-xs text-[#626f86]">A solicitação é encaminhada ao Forge com justificativa; o Workspace encaminha a solicitação ao Forge e não executa jobs localmente.</p></div><label className="block text-sm font-medium" htmlFor="spider-action-reason">Justificativa<textarea id="spider-action-reason" value={actionReason} onChange={event => setActionReason(event.target.value)} maxLength={4000} rows={2} className="mt-1 min-h-16 w-full rounded-lg border border-[#8590a2] bg-white p-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0c66e4]" placeholder="Descreva o motivo da solicitação"/></label><div className="flex flex-wrap gap-2"><button type="button" className={accessButton} disabled={Boolean(busy) || !actionReason.trim()} onClick={() => void submitAction('retry')}><RotateCw size={15} className="mr-2 inline"/>{busy === 'retry' ? 'Enviando…' : 'Solicitar retry'}</button><button type="button" className={`${accessButton} !bg-[#44546f]`} disabled={Boolean(busy) || !actionReason.trim()} onClick={() => void submitAction('intervene')}><Send size={15} className="mr-2 inline"/>{busy === 'intervene' ? 'Enviando…' : 'Solicitar intervenção'}</button></div></section>}
          </> : <p className="text-sm text-[#626f86]">Selecione um job para acompanhar as etapas e as demandas identificadas pelo Forge.</p>}
        </div>
      </section>
      <p className="flex items-center gap-2 text-xs text-[#626f86]"><CheckCircle2 size={14}/>A aprovação e a criação do quadro são ações explícitas; demandas pendentes ou rejeitadas não são exportadas.</p>
    </>}
    {confirmationModal}
  </AccessShell>;
}

function Summary({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) { return <div className={accessPanel}><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#626f86]">{icon}{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-[#626f86]">Estado observado no Forge</p></div>; }
function Meta({ label, value }: { label: string; value: string | null }) { return <div className="min-w-0 rounded-lg bg-[#f7f8fa] p-3"><p className="text-xs text-[#626f86]">{label}</p><p className="mt-1 break-words text-sm font-semibold">{value || '—'}</p></div>; }
