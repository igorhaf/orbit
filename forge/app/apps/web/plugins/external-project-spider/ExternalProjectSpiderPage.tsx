'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessShell, accessButton, accessInput, accessPanel } from '@/components/access-shell';
import { api, send } from '@/lib/api-client';
import type { User, Workspace } from '@/lib/api-contract';

type Job = {
  id: string; workspace_id: string; saas_plugin_id: string; source_url: string;
  status: 'queued' | 'running' | 'completed' | 'failed'; max_depth: number; max_pages: number;
  pages_seen: number; pages_succeeded: number; last_error_code: string | null; created_at: string; updated_at: string;
};
type Evidence = {
  id: string; source_url: string; depth: number; http_status: number | null; content_sha256: string | null;
  title: string; excerpt: string; sensitive_signals: string[]; review_state: 'pending_review' | 'approved_for_ai' | 'rejected'; fetched_at: string;
};
type Demand = {
  id: string; category: string; classification: 'observed' | 'inferred' | 'gap'; title: string;
  description: string; evidence_note: string; source_evidence_ids: string[]; review_state: 'review_required' | 'approved' | 'rejected';
};
type JobDetail = Job & { evidence: Evidence[]; demands: Demand[] };
type GroupDetail = { id: string; can_write: boolean };

const stateLabel: Record<Job['status'], string> = { queued: 'Na fila', running: 'Rastreando', completed: 'Concluído', failed: 'Falhou' };
const reviewLabel: Record<Evidence['review_state'], string> = { pending_review: 'Aguardando revisão', approved_for_ai: 'Aprovada para rascunho IA', rejected: 'Rejeitada' };
const demandLabel: Record<Demand['review_state'], string> = { review_required: 'Aguardando decisão humana', approved: 'Aprovada', rejected: 'Rejeitada' };
const classificationLabel: Record<Demand['classification'], string> = { observed: 'Observado', inferred: 'Inferido', gap: 'Lacuna' };
const badge = 'rounded-full border px-2.5 py-1 text-xs font-semibold';

export default function ExternalProjectSpiderPage({ user, workspaces }: { user: User | null; workspaces: Workspace[] }) {
  const [workspaceId, setWorkspaceId] = useState(workspaces[0]?.id || '');
  const [groupWritable, setGroupWritable] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [detail, setDetail] = useState<JobDetail | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [maxDepth, setMaxDepth] = useState('2');
  const [maxPages, setMaxPages] = useState('30');
  const [busy, setBusy] = useState(false);
  const [submittedJobs, setSubmittedJobs] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [aiEnabled, setAiEnabled] = useState(false);
  const readOnlyActor = Boolean(user?.is_root_actor && !user?.is_root);
  const canWrite = groupWritable && !readOnlyActor;

  const refresh = useCallback(async (jobId?: string | null) => {
    if (!workspaceId) { setJobs([]); setDetail(null); setGroupWritable(false); return; }
    const [rows, group, catalog] = await Promise.all([
      api<Job[]>(`/external-project-spider/jobs?workspace_id=${encodeURIComponent(workspaceId)}`),
      api<GroupDetail>(`/workspaces/${encodeURIComponent(workspaceId)}`),
      api<{ plugins: Array<{ id: string; enabled: boolean }> }>('/plugins'),
    ]);
    setJobs(rows);
    setGroupWritable(Boolean(group.can_write));
    setAiEnabled(catalog.plugins.some(plugin => plugin.id === 'ai' && plugin.enabled));
    const selectedId = jobId || detail?.id || rows[0]?.id || null;
    if (!selectedId) { setDetail(null); return; }
    const selected = await api<JobDetail>(`/external-project-spider/jobs/${encodeURIComponent(selectedId)}`);
    setDetail(selected);
  }, [workspaceId, detail?.id]);

  useEffect(() => {
    if (!workspaceId) return;
    const initial = window.setTimeout(() => { void refresh().catch(value => setError((value as Error).message)); }, 0);
    return () => window.clearTimeout(initial);
  }, [workspaceId, refresh]);

  useEffect(() => {
    if (!workspaceId) return;
    const timer = window.setInterval(() => { void refresh().catch(() => undefined); }, 5000);
    return () => window.clearInterval(timer);
  }, [workspaceId, refresh]);

  const pendingEvidence = useMemo(() => detail?.evidence.filter(item => item.review_state === 'pending_review').length || 0, [detail]);
  const approvedEvidence = useMemo(() => detail?.evidence.filter(item => item.review_state === 'approved_for_ai').length || 0, [detail]);
  const pendingDemands = useMemo(() => detail?.demands.filter(item => item.review_state === 'review_required').length || 0, [detail]);

  async function perform(action: () => Promise<unknown>, success: string, selectedJob: string | null = detail?.id ?? null) {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await action();
      const resultId = result && typeof result === 'object' && 'id' in result && typeof result.id === 'string' ? result.id : undefined;
      await refresh(selectedJob === null ? resultId : selectedJob);
      setNotice(success);
    }
    catch (value) { setError((value as Error).message); }
    finally { setBusy(false); }
  }

  async function createJob(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await perform(async () => {
      const created = await send<Job>('/external-project-spider/jobs', 'POST', {
        workspace_id: workspaceId, saas_plugin_id: 'iclinic-project-spider', source_url: sourceUrl,
        max_depth: Number(maxDepth), max_pages: Number(maxPages),
      });
      setSourceUrl('');
      return created;
    }, 'Rastreio criado. Inicie-o quando estiver pronto.', null);
  }

  const status = detail ? stateLabel[detail.status] : 'Selecione um rastreio';
  return <AccessShell user={user} title="Rastreio externo · iClinic">
    <p className="max-w-4xl text-sm leading-6 text-[#44546f]">Rastreia páginas públicas em limites definidos, preserva evidências e prepara propostas para revisão humana. Nenhuma proposta é enviada para o Workspace automaticamente.</p>
    {readOnlyActor && <p role="status" className="rounded-lg border border-[#c1c7d0] bg-[#f1f2f4] p-3 text-sm">Simulação ROOT em modo somente leitura. Para revisar ou iniciar rastreios, use uma sessão autorizada real.</p>}
    {error && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-[#dcfff1] p-3 text-sm text-[#216e4e]">{notice}</p>}

    <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="space-y-4">
        <section className={`${accessPanel} space-y-3`}>
          <label className="block text-sm font-semibold">Grupo autorizado
            <select className={accessInput} value={workspaceId} onChange={event => { setWorkspaceId(event.target.value); setDetail(null); }}>
              {workspaces.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
          </label>
          {!workspaces.length && <p className="text-sm">Você ainda não participa de um grupo.</p>}
          <h2 className="pt-2 font-semibold">Rastreios recentes</h2>
          <div className="space-y-2">
            {jobs.map(job => <button key={job.id} type="button" onClick={() => void perform(() => api(`/external-project-spider/jobs/${job.id}`), 'Rastreio carregado.', job.id)} aria-pressed={detail?.id === job.id} className={`min-h-14 w-full rounded-lg border p-3 text-left ${detail?.id === job.id ? 'border-[#0c66e4] bg-[#e9f2ff]' : 'border-[#dfe1e6]'}`}>
              <strong className="block break-all text-sm">{new URL(job.source_url).hostname}</strong><span className="mt-1 block text-xs text-[#626f86]">{stateLabel[job.status]} · {job.pages_succeeded}/{job.max_pages} páginas</span>
            </button>)}
            {!jobs.length && <p className="text-sm text-[#626f86]">Nenhum rastreio neste grupo.</p>}
          </div>
        </section>
        <form className={`${accessPanel} space-y-3`} onSubmit={event => void createJob(event)}>
          <h2 className="font-semibold">Novo rastreio</h2>
          <label className="block text-sm">URL pública inicial<input required type="url" className={accessInput} value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} placeholder="https://exemplo.com/" disabled={!canWrite}/></label>
          <p className="text-xs leading-5 text-[#626f86]">Somente páginas públicas do mesmo host. Não inclua credenciais, tokens ou dados pessoais na URL.</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">Profundidade<select className={accessInput} value={maxDepth} onChange={event => setMaxDepth(event.target.value)} disabled={!canWrite}>{[0,1,2,3].map(value => <option key={value}>{value}</option>)}</select></label>
            <label className="text-sm">Máximo de páginas<select className={accessInput} value={maxPages} onChange={event => setMaxPages(event.target.value)} disabled={!canWrite}>{[10,30,50,80].map(value => <option key={value}>{value}</option>)}</select></label>
          </div>
          <button className={`${accessButton} w-full`} disabled={!canWrite || busy || !workspaceId}>{busy ? 'Processando…' : 'Criar rastreio'}</button>
        </form>
      </aside>

      <main className="min-w-0 space-y-5">
        {detail ? <>
          <section className={`${accessPanel} space-y-4`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-[#626f86]">Estado do rastreio</p><h2 className="mt-1 break-all text-xl font-bold">{new URL(detail.source_url).hostname}</h2><p className="mt-1 text-sm text-[#44546f]">{status} · {detail.pages_succeeded} páginas processadas de {detail.pages_seen} tentativas</p></div>
              <span className={`${badge} ${detail.status === 'failed' ? 'border-[#ffbdad] bg-[#ffebe6] text-[#ae2a19]' : detail.status === 'completed' ? 'border-[#abf5d1] bg-[#dcfff1] text-[#216e4e]' : 'border-[#c1c7d0] bg-[#f1f2f4]'}`}>{status}</span>
            </div>
            {detail.last_error_code && <p className="rounded bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">Código de falha: <code>{detail.last_error_code}</code>. Você pode solicitar uma nova tentativa.</p>}
            <div className="flex flex-wrap gap-2">
              <button className={accessButton} disabled={!canWrite || busy || !['queued', 'failed'].includes(detail.status) || submittedJobs.has(detail.id)} onClick={() => void perform(async () => { const result = await send<{ id: string }>(`/external-project-spider/jobs/${detail.id}/crawl`, 'POST'); setSubmittedJobs(current => new Set(current).add(detail.id)); return result; }, 'Rastreio enviado à fila.')}>{submittedJobs.has(detail.id) ? 'Rastreio solicitado' : detail.status === 'failed' ? 'Tentar novamente' : 'Iniciar rastreio'}</button>
              <button className="min-h-11 rounded-lg border border-[#0c66e4] px-4 py-2 font-semibold text-[#0c66e4] disabled:opacity-50" disabled={!canWrite || busy || !aiEnabled || approvedEvidence === 0} title={!aiEnabled ? 'Ative a IA no Forge para preparar rascunhos.' : approvedEvidence === 0 ? 'Aprove evidências antes de usar IA.' : undefined} onClick={() => void perform(() => send(`/external-project-spider/jobs/${detail.id}/ai-drafts`, 'POST'), 'Rascunhos preparados e enviados para revisão.')}>Gerar rascunhos IA ({approvedEvidence} evidências aprovadas)</button>
            </div>
            {!aiEnabled && <p className="text-xs text-[#626f86]">A IA do Forge está desativada; rascunhos indisponíveis.</p>}
            <p className="text-xs leading-5 text-[#626f86]">Conteúdo rastreado é material não confiável. Só evidências aprovadas por uma pessoa podem ser enviadas à IA; ainda assim, todas as propostas exigem decisão humana.</p>
          </section>

          <section className={`${accessPanel} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Evidências públicas</h2><span className={`${badge} border-[#c1c7d0] bg-[#f1f2f4]`}>{pendingEvidence} aguardando · {approvedEvidence} aprovadas</span></div>
            {detail.evidence.map(item => <article key={item.id} className="rounded-lg border border-[#dfe1e6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><strong className="break-words">{item.title || 'Página sem título'}</strong><span className={`${badge} ${item.review_state === 'approved_for_ai' ? 'border-[#abf5d1] bg-[#dcfff1] text-[#216e4e]' : item.review_state === 'rejected' ? 'border-[#ffbdad] bg-[#ffebe6] text-[#ae2a19]' : 'border-[#c1c7d0] bg-[#f1f2f4]'}`}>{reviewLabel[item.review_state]}</span></div>
              <a className="mt-1 block break-all text-xs text-[#0c66e4] underline" href={item.source_url} target="_blank" rel="noreferrer">{item.source_url}</a>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{item.excerpt || 'Sem trecho de conteúdo armazenado.'}</p>
              <p className="mt-2 text-xs text-[#626f86]">HTTP {item.http_status ?? '—'} · nível {item.depth}{item.sensitive_signals?.length ? ` · sinais removidos: ${item.sensitive_signals.join(', ')}` : ''}</p>
              {item.review_state === 'pending_review' && <div className="mt-3 flex flex-wrap gap-2"><button className="min-h-10 rounded-lg bg-[#216e4e] px-3 py-2 text-sm font-semibold text-white" disabled={!canWrite || busy} onClick={() => void perform(() => send(`/external-project-spider/evidence/${item.id}/review`, 'POST', { review_state: 'approved_for_ai' }), 'Evidência aprovada para uso em rascunhos.')}>Aprovar para IA</button><button className="min-h-10 rounded-lg border border-[#ae2a19] px-3 py-2 text-sm font-semibold text-[#ae2a19]" disabled={!canWrite || busy} onClick={() => void perform(() => send(`/external-project-spider/evidence/${item.id}/review`, 'POST', { review_state: 'rejected' }), 'Evidência rejeitada.')}>Rejeitar</button></div>}
            </article>)}
            {!detail.evidence.length && <p className="text-sm text-[#626f86]">Ainda não há evidências. Inicie o rastreio para coletar páginas públicas.</p>}
            <p className="border-t border-[#dfe1e6] pt-3 text-xs leading-5 text-[#626f86]">A remoção automática cobre padrões comuns, mas não garante detectar todo dado pessoal. Revise o trecho e o contexto antes de aprová-lo para IA.</p>
          </section>

          <section className={`${accessPanel} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Demandas propostas</h2><span className={`${badge} border-[#c1c7d0] bg-[#f1f2f4]`}>{pendingDemands} aguardando decisão</span></div>
            {detail.demands.map(item => <article key={item.id} className="rounded-lg border border-[#dfe1e6] p-4">
              <div className="flex flex-wrap items-center gap-2"><strong className="min-w-0 flex-1 break-words">{item.title}</strong><span className={`${badge} border-[#c1c7d0] bg-[#f1f2f4]`}>{classificationLabel[item.classification]}</span><span className={`${badge} ${item.review_state === 'approved' ? 'border-[#abf5d1] bg-[#dcfff1] text-[#216e4e]' : item.review_state === 'rejected' ? 'border-[#ffbdad] bg-[#ffebe6] text-[#ae2a19]' : 'border-[#c1c7d0] bg-[#f1f2f4]'}`}>{demandLabel[item.review_state]}</span></div>
              <p className="mt-2 text-xs font-semibold text-[#626f86]">{item.category}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{item.description}</p>{item.evidence_note && <p className="mt-2 rounded bg-[#f1f2f4] p-3 text-sm">Nota de evidência: {item.evidence_note}</p>}
              {item.source_evidence_ids.length > 0 && <p className="mt-2 text-xs text-[#626f86]">Evidências vinculadas: {item.source_evidence_ids.length}</p>}
              {item.review_state === 'review_required' && <div className="mt-3 flex flex-wrap gap-2"><button className="min-h-10 rounded-lg bg-[#216e4e] px-3 py-2 text-sm font-semibold text-white" disabled={!canWrite || busy} onClick={() => void perform(() => send(`/external-project-spider/demands/${item.id}/review`, 'POST', { review_state: 'approved' }), 'Demanda aprovada no Forge.')}>Aprovar demanda</button><button className="min-h-10 rounded-lg border border-[#ae2a19] px-3 py-2 text-sm font-semibold text-[#ae2a19]" disabled={!canWrite || busy} onClick={() => void perform(() => send(`/external-project-spider/demands/${item.id}/review`, 'POST', { review_state: 'rejected' }), 'Demanda rejeitada.')}>Rejeitar</button></div>}
            </article>)}
            {!detail.demands.length && <p className="text-sm text-[#626f86]">Nenhuma proposta criada. Aprove evidências e solicite rascunhos IA.</p>}
            <p className="border-t border-[#dfe1e6] pt-3 text-xs leading-5 text-[#626f86]">A aprovação registra revisão humana apenas no Forge. Esta tela não cria, importa nem publica cards em Workspace.</p>
          </section>
        </> : <section className={accessPanel}>Selecione um grupo com permissão para consultar rastreios ou crie o primeiro rastreio.</section>}
      </main>
    </div>
  </AccessShell>;
}
