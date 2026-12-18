'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { architectureGraph, graphNodeHeight, graphNodeWidth } from './architecture-graph';

type Relation = { from: string; to: string; kind: string; origin: string };
type Source = { id: string; type: string; version: string; contentHash: string | null; trust: string };
type Path = { sourceId: string; seedSourceId: string; path: Relation[] };
type Snapshot = {
  catalogHash: string;
  graph: { hash: string; edges: Relation[]; nodes: { id: string }[] } | null;
  sources: Source[];
  sourceId: string | null;
  impact: Path[];
  related: Path[];
};
type KnowledgeReview = {
  runId: string;
  cardRevision: number;
  developmentFacetRevision: number;
  observationHash: string;
  status: 'current' | 'changed' | 'unavailable';
  canReconcile: boolean;
  records: { reference: string; status: 'current' | 'changed' | 'unavailable' }[];
};
const reviewLabels = { current: 'Vigente', changed: 'Alterado', unavailable: 'Indisponível' };
const relationLabels: Record<string, string> = {
  depends_on: 'Depende de', implements: 'Implementa', documents: 'Documenta', governs: 'Governa', relates_to: 'Relacionado a',
};
const originLabels: Record<string, string> = {
  project_configuration: 'Configuração do projeto', source_dependency: 'Dependência da fonte', reviewed_record: 'Registro revisado',
};

export function KnowledgeImpactPanel({ cardId }: { cardId: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState<KnowledgeReview | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');
  const request = useRef<AbortController | null>(null);
  const reviewRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { request.current?.abort(); reviewRequest.current?.abort(); }, []);
  const layout = useMemo(() => snapshot?.graph ? architectureGraph([
    ...snapshot.graph.nodes.map(node => [node.id]),
    ...snapshot.graph.edges.map(edge => [edge.from, edge.to]),
  ]) : null, [snapshot]);
  const selectedSource = snapshot?.sources.find(source => source.id === selected);
  const impacted = new Set(snapshot?.sourceId === selected ? snapshot.impact.map(path => path.sourceId) : []);

  async function load(sourceId?: string) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const query = sourceId ? '?' + new URLSearchParams({ source_id: sourceId }) : '';
      const result = await api<Snapshot>(`/cards/${cardId}/execution/knowledge-impact${query}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setSnapshot(result);
      if (!sourceId) setSelected('');
    } catch (failure) {
      if (controller.signal.aborted) return;
      setSnapshot(null);
      setError(failure instanceof Error ? failure.message : 'Não foi possível consultar o conhecimento deste Card.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function loadReview(apply = false) {
    if (apply && !review?.canReconcile) return;
    reviewRequest.current?.abort();
    const controller = new AbortController();
    reviewRequest.current = controller;
    const path = `/cards/${cardId}/execution/knowledge-consistency`;
    setReviewBusy(true);
    setReviewError('');
    setReviewNotice('');
    try {
      if (apply && review) {
        const result = await api<{revision: number; changed: boolean}>(path, {
          method: 'POST', signal: controller.signal,
          body: JSON.stringify({run_id: review.runId, observation_hash: review.observationHash,
            expected_card_revision: review.cardRevision, expected_development_facet_revision: review.developmentFacetRevision}),
        });
        if (!controller.signal.aborted) setReviewNotice(`Revisão de Desenvolvimento ${result.revision} registrada.`);
      }
      const result = await api<KnowledgeReview>(path, {signal: controller.signal});
      if (!controller.signal.aborted) setReview(result);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setReview(null);
        setReviewError(failure instanceof Error ? failure.message : 'Não foi possível verificar a consistência do conhecimento.');
      }
    } finally {
      if (!controller.signal.aborted) setReviewBusy(false);
    }
  }

  return <section aria-label="Grafo de conhecimento da demanda" className="space-y-3 rounded-lg border border-[#dfe1e6] p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="text-sm font-bold">Grafo de conhecimento do Card</h3><p className="text-xs text-[#626f86]">Catálogo vigente e autorizado da demanda no Workspace.</p></div>
      <button type="button" disabled={busy} onClick={() => void load()} className="rounded-md border border-[#c1c7d0] px-3 py-2 text-xs font-semibold disabled:opacity-50">{busy ? 'Consultando…' : snapshot ? 'Atualizar grafo' : 'Consultar grafo'}</button>
    </div>
    {error && <p role="alert" className="text-xs text-[#ae2a19]">{error}</p>}
    {snapshot && <>
      <p className="text-xs text-[#626f86]">{snapshot.sources.length} fontes disponíveis · {snapshot.graph?.edges.length ?? 0} relações</p>
      {layout && <div className="overflow-auto rounded-lg border border-[#dfe1e6] bg-[#f7f8fa] p-3">
        <div className="relative" style={{ width: layout.width, height: layout.height }}>
          <svg className="pointer-events-none absolute inset-0" width={layout.width} height={layout.height} aria-hidden="true">
            <defs><marker id="knowledge-edge-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 Z" fill="#8590a2" /></marker></defs>
            {layout.edges.map(edge => <line key={edge.id} x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} stroke="#8590a2" strokeWidth="2" markerEnd="url(#knowledge-edge-arrow)" />)}
          </svg>
          {layout.nodes.map(node => <button type="button" key={node.id} title={node.id} aria-pressed={selected === node.id} onClick={() => setSelected(node.id)} className={`absolute break-all rounded-lg border p-2 text-left text-xs ${selected === node.id ? 'border-[#0c66e4] bg-[#deebff]' : impacted.has(node.id) ? 'border-[#e2b203] bg-[#fff7d6]' : 'border-[#c1c7d0] bg-white'}`} style={{ left: node.x, top: node.y, width: graphNodeWidth, height: graphNodeHeight }}><span className="line-clamp-4 font-semibold">{node.id}</span></button>)}
        </div>
      </div>}
      {!layout && <p role="status" className="text-xs text-[#626f86]">Nenhuma relação disponível neste catálogo.</p>}
      {snapshot.sources.length > 0 && <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold">Fonte<select value={selected} onChange={event => setSelected(event.target.value)} className="min-h-10 max-w-full rounded-md border border-[#c1c7d0] bg-white px-2"><option value="">Selecione uma fonte</option>{snapshot.sources.map(source => <option key={source.id} value={source.id}>{source.id}</option>)}</select></label>
        <button type="button" disabled={!selected || busy} onClick={() => void load(selected)} className="rounded-md bg-[#0c66e4] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Consultar impacto</button>
      </div>}
      {selectedSource && <dl className="space-y-1 break-all rounded border border-[#dfe1e6] p-2 text-xs"><div><dt className="inline font-semibold">Versão</dt> <dd className="inline">{selectedSource.version}</dd></div><div><dt className="inline font-semibold">Tipo</dt> <dd className="inline">{selectedSource.type}</dd></div><div><dt className="inline font-semibold">Autoridade</dt> <dd className="inline">{selectedSource.trust}</dd></div><div><dt className="inline font-semibold">Hash da fonte</dt> <dd className="inline">{selectedSource.contentHash ?? 'Indisponível'}</dd></div></dl>}
      {snapshot.sourceId && snapshot.sourceId === selected && <div className="grid gap-3 text-xs md:grid-cols-2">
        <div><h4 className="font-semibold">Fontes afetadas ({snapshot.impact.length})</h4>{snapshot.impact.length ? <ul className="mt-1 space-y-1">{snapshot.impact.map(path => <li key={path.sourceId} className="break-all">{path.sourceId} <span className="text-[#626f86]">({path.path.length} relações)</span></li>)}</ul> : <p className="text-[#626f86]">Nenhuma fonte afetada identificada.</p>}</div>
        <div><h4 className="font-semibold">Fontes relacionadas ({snapshot.related.length})</h4>{snapshot.related.length ? <ul className="mt-1 space-y-1">{snapshot.related.map(path => <li key={path.sourceId} className="break-all">{path.sourceId} <span className="text-[#626f86]">({path.path.length} relações)</span></li>)}</ul> : <p className="text-[#626f86]">Nenhuma fonte relacionada identificada.</p>}</div>
      </div>}
      {snapshot.graph && <details className="text-xs"><summary className="cursor-pointer font-semibold">Relações e proveniência</summary><ul className="mt-2 space-y-2">{snapshot.graph.edges.map((edge, index) => <li key={index} className="break-all rounded border border-[#dfe1e6] p-2"><strong>{edge.from}</strong> · {relationLabels[edge.kind] || edge.kind} · <strong>{edge.to}</strong><div className="text-[#626f86]">{originLabels[edge.origin] || edge.origin}</div></li>)}</ul><p className="mt-2 break-all text-[#626f86]">Hash do grafo: {snapshot.graph.hash}</p></details>}
    </>}
    <div className="space-y-2 border-t border-[#dfe1e6] pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Consistência da última execução</h4>
        <button type="button" disabled={reviewBusy} onClick={() => void loadReview()} className="rounded-md border border-[#c1c7d0] px-3 py-2 text-xs font-semibold disabled:opacity-50">{reviewBusy ? 'Consultando…' : 'Verificar consistência'}</button>
      </div>
      {reviewError && <p role="alert" className="text-xs text-[#ae2a19]">{reviewError}</p>}
      {reviewNotice && <p role="status" className="text-xs text-[#216e4e]">{reviewNotice}</p>}
      {review && <>
        <p className="text-xs text-[#626f86]">Desenvolvimento, revisão {review.developmentFacetRevision}. {review.records.length ? reviewLabels[review.status] : 'Nenhum registro de conhecimento selecionado.'}</p>
        <ul className="space-y-1 text-xs">{review.records.map(record => <li key={record.reference} className="flex justify-between gap-3"><span className="break-all">{record.reference}</span><span className="shrink-0 font-semibold">{reviewLabels[record.status]}</span></li>)}</ul>
        {review.canReconcile && <button type="button" disabled={reviewBusy} onClick={() => void loadReview(true)} className="rounded-md bg-[#0c66e4] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Registrar nova revisão de Desenvolvimento</button>}
      </>}
    </div>
  </section>;
}
