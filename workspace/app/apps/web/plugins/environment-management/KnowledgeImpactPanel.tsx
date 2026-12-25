'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api-client';
import { architectureGraph, graphNodeHeight, graphNodeWidth } from './architecture-graph';

type Relation = { from: string; to: string; kind: string; origin: string };
const referenceKindLabels: Record<string,string> = {technology:"Tecnologias",business_rules:"Regras de negócio",architecture_decisions:"Decisões arquiteturais",documentation:"Documentação",dependencies:"Dependências",features:"Funcionalidades",contracts:"Contratos",versions:"Versões"};
type Source = { id: string; projectReferenceKinds?: string[]; type: string; label?:string; anchorSourceId?:string; version: string; contentHash: string | null; trust: string; reviewedRecord?: { reference: string; revision: number; digest: string } };
type Path = { sourceId: string; seedSourceId: string; path: Relation[] };
type Snapshot = {
  catalogHash: string;
  graph: { hash: string; edges: Relation[]; nodes: { id: string }[] } | null;
  sources: Source[];
  sourceId: string | null;
  impact: Path[];
  related: Path[];
  unavailableReviewedRecords?: string[];
  functionalGraph?:{status:'current'|'unavailable';entities?:number;relations?:number;recordDigest?:string}|null;
};
type HistoricalResult = {
  reference: string; revision: number; digest: string; baselineCommit: string | null;
  execution: { runId: string; cardRevision: number; commit: string | null } | null;
  results: Array<{startLine: number; endLine: number; text: string; bodyHash: string}>;
};
type KnowledgeReview = {
  runId: string;
  cardRevision: number;
  developmentFacetRevision: number;
  observationHash: string;
  status: 'current' | 'changed' | 'unavailable';
  canReconcile: boolean;
  records: { reference: string; status: 'current' | 'changed' | 'unavailable'; contentComparison?: { baselineContentHash: string; observedContentHash: string; semantic?: {equivalentStatements:number;conflicts:Array<{baselineStatement:number;observedStatement:number;modalityBefore:string;modalityAfter:string}>} } }[];
  semanticAdvisories?:Array<{reference:string;status:'available'|'unavailable';omittedBaseline:number;omittedObserved:number;relatedPairs:Array<{baselineStatement:number;observedStatement:number;similarity:number}>}>;
};
const reviewLabels = { current: 'Vigente', changed: 'Alterado', unavailable: 'Indisponível' };
const modalityLabels:Record<string,string>={required:'obrigatório',permitted:'permitido',prohibited:'proibido'};
const relationLabels: Record<string, string> = {
  depends_on: 'Depende de', implements: 'Implementa', documents: 'Documenta', governs: 'Governa', relates_to: 'Relacionado a',
};
const originLabels: Record<string, string> = {
  project_configuration: 'Configuração do projeto', source_dependency: 'Dependência da fonte', reviewed_record: 'Registro revisado',
  functional_catalog: 'Catálogo funcional revisado', source_reference: 'Referência explícita da fonte',
};

export function KnowledgeImpactPanel({ cardId, cardCode }: { cardId: string; cardCode?: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState<KnowledgeReview | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');
  const [historyReference, setHistoryReference] = useState('');
  const [historyRevision, setHistoryRevision] = useState('');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyRun, setHistoryRun] = useState(false);
  const [history, setHistory] = useState<HistoricalResult | null>(null);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const request = useRef<AbortController | null>(null);
  const reviewRequest = useRef<AbortController | null>(null);
  const historyRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { request.current?.abort(); reviewRequest.current?.abort(); historyRequest.current?.abort(); }, []);
  const layout = useMemo(() => snapshot?.graph ? architectureGraph([
    ...snapshot.graph.nodes.map(node => [node.id]),
    ...snapshot.graph.edges.map(edge => [edge.from, edge.to]),
  ]) : null, [snapshot]);
  const selectedSource = snapshot?.sources.find(source => source.id === selected);
  const sourceLabels=useMemo(()=>new Map(snapshot?.sources.map(source=>[source.id,source.label??source.id])??[]),[snapshot]);
  const impacted = new Set(snapshot?.sourceId === selected ? snapshot.impact.map(path => path.sourceId) : []);
  const historyReferences = [...new Set([...(snapshot?.sources.flatMap(source => source.reviewedRecord ? [source.reviewedRecord.reference] : []) ?? []), ...(snapshot?.unavailableReviewedRecords ?? []), ...(review?.records.map(record => record.reference) ?? [])])];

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

  async function loadHistory() {
    if (!historyReference || !historyQuery.trim() || (historyRun ? !review?.runId : !Number.isSafeInteger(Number(historyRevision)) || Number(historyRevision) < 1)) return;
    historyRequest.current?.abort();
    const controller = new AbortController();
    historyRequest.current = controller;
    setHistoryBusy(true);
    setHistoryError('');
    setHistory(null);
    try {
      const result = await api<HistoricalResult>(`/cards/${cardId}/execution/knowledge-history`, {
        method: 'POST', signal: controller.signal,
        body: JSON.stringify({reference:historyReference,query:historyQuery,limit:3,...(historyRun?{run_id:review!.runId}:{revision:Number(historyRevision)})}),
      });
      if (!controller.signal.aborted) setHistory(result);
    } catch (failure) {
      if (!controller.signal.aborted) setHistoryError(failure instanceof Error ? failure.message : 'Não foi possível consultar esta versão histórica.');
    } finally {
      if (!controller.signal.aborted) setHistoryBusy(false);
    }
  }

  return <section aria-label="Grafo de conhecimento da demanda" className="space-y-3 rounded-lg border border-[#dfe1e6] p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="text-sm font-bold">Grafo de conhecimento do Card</h3><p className="text-xs text-[#626f86]">Catálogo vigente e autorizado da demanda no Workspace.</p></div>
      <button type="button" disabled={busy} onClick={() => void load()} className="rounded-md border border-[#c1c7d0] px-3 py-2 text-xs font-semibold disabled:opacity-50">{busy ? 'Consultando…' : snapshot ? 'Atualizar grafo' : 'Consultar grafo'}</button>
    </div>
    {error && <p role="alert" className="text-xs text-[#ae2a19]">{error}</p>}
    {snapshot && <>
      <p className="break-all text-xs">Card {cardCode||cardId}{review?.runId && ` · execução ${review.runId}`}</p>
      <p className="text-xs text-[#626f86]">{snapshot.sources.length} elementos disponíveis · {snapshot.graph?.edges.length ?? 0} relações{snapshot.functionalGraph?.status === 'current' ? ` · ${snapshot.functionalGraph.entities} entidades funcionais revisadas` : ''}</p>
      {layout && <div className="overflow-auto rounded-lg border border-[#dfe1e6] bg-[#f7f8fa] p-3">
        <div className="relative" style={{ width: layout.width, height: layout.height }}>
          <svg className="pointer-events-none absolute inset-0" width={layout.width} height={layout.height} aria-hidden="true">
            <defs><marker id="knowledge-edge-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 Z" fill="#8590a2" /></marker></defs>
            {layout.edges.map(edge => <line key={edge.id} x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} stroke="#8590a2" strokeWidth="2" markerEnd="url(#knowledge-edge-arrow)" />)}
          </svg>
          {layout.nodes.map(node => <button type="button" key={node.id} title={node.id} aria-pressed={selected === node.id} onClick={() => setSelected(node.id)} className={`absolute break-all rounded-lg border p-2 text-left text-xs ${selected === node.id ? 'border-[#0c66e4] bg-[#deebff]' : impacted.has(node.id) ? 'border-[#e2b203] bg-[#fff7d6]' : 'border-[#c1c7d0] bg-white'}`} style={{ left: node.x, top: node.y, width: graphNodeWidth, height: graphNodeHeight }}><span className="line-clamp-4 font-semibold">{sourceLabels.get(node.id)??node.id}</span></button>)}
        </div>
      </div>}
      {!layout && <p role="status" className="text-xs text-[#626f86]">Nenhuma relação disponível neste catálogo.</p>}
      {snapshot.sources.length > 0 && <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold">Elemento<select value={selected} onChange={event => setSelected(event.target.value)} className="min-h-10 max-w-full rounded-md border border-[#c1c7d0] bg-white px-2"><option value="">Selecione um elemento</option>{snapshot.sources.map(source => <option key={source.id} value={source.id}>{source.label??source.id}{source.anchorSourceId?` (${source.type === 'functional_plugin' ? 'plugin' : 'regra'})`:null}</option>)}</select></label>
        <button type="button" disabled={!selected || busy} onClick={() => void load(selected)} className="rounded-md bg-[#0c66e4] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Consultar impacto</button>
      </div>}
      {selectedSource && <dl className="space-y-1 break-all rounded border border-[#dfe1e6] p-2 text-xs"><div><dt className="inline font-semibold">Versão</dt> <dd className="inline">{selectedSource.version}</dd></div><div><dt className="inline font-semibold">Tipo</dt> <dd className="inline">{selectedSource.type}</dd></div>{!!selectedSource.projectReferenceKinds?.length&&<div><dt className="inline font-semibold">Referência do projeto</dt> <dd className="inline">{selectedSource.projectReferenceKinds.map(kind=>referenceKindLabels[kind]??kind).join(", ")}</dd></div>}<div><dt className="inline font-semibold">Autoridade</dt> <dd className="inline">{selectedSource.trust}</dd></div><div><dt className="inline font-semibold">Hash</dt> <dd className="inline">{selectedSource.contentHash ?? 'Indisponível'}</dd></div>{selectedSource.anchorSourceId&&<div><dt className="inline font-semibold">Registro de origem</dt> <dd className="inline">{selectedSource.anchorSourceId}</dd></div>}</dl>}
      {snapshot.sourceId && snapshot.sourceId === selected && <div className="grid gap-3 text-xs md:grid-cols-2">
        <div><h4 className="font-semibold">Elementos afetados ({snapshot.impact.length})</h4>{snapshot.impact.length ? <ul className="mt-1 space-y-1">{snapshot.impact.map(path => <li key={path.sourceId} className="break-all">{sourceLabels.get(path.sourceId)??path.sourceId} <span className="text-[#626f86]">({path.path.length} relações)</span></li>)}</ul> : <p className="text-[#626f86]">Nenhuma fonte afetada identificada.</p>}</div>
        <div><h4 className="font-semibold">Elementos relacionados ({snapshot.related.length})</h4>{snapshot.related.length ? <ul className="mt-1 space-y-1">{snapshot.related.map(path => <li key={path.sourceId} className="break-all">{sourceLabels.get(path.sourceId)??path.sourceId} <span className="text-[#626f86]">({path.path.length} relações)</span></li>)}</ul> : <p className="text-[#626f86]">Nenhuma fonte relacionada identificada.</p>}</div>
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
        <ul className="space-y-2 text-xs">{review.records.map(record=>{
          const semantic=record.contentComparison?.semantic;
          const equivalent=record.status==='current'&&record.contentComparison?.baselineContentHash===record.contentComparison?.observedContentHash&&!!record.contentComparison;
          const label=equivalent?'Conteúdo equivalente':record.status==='current'&&semantic?.equivalentStatements?'Equivalência normativa':semantic?.conflicts.length?'Conflito normativo':reviewLabels[record.status];
          const advisory=review.semanticAdvisories?.find(row=>row.reference===record.reference);
          return <li key={record.reference} className="border-b border-[#dfe1e6] pb-2"><div className="flex justify-between gap-3"><span className="break-all">{record.reference}</span><span className={`shrink-0 font-semibold ${semantic?.conflicts.length?'text-[#ae2a19]':''}`}>{label}</span></div>
            {semantic?.conflicts.map(pair=><p key={`${pair.baselineStatement}:${pair.observedStatement}`} className="mt-1 text-[#ae2a19]">Declaração anterior {pair.baselineStatement} ({modalityLabels[pair.modalityBefore]}) · atual {pair.observedStatement} ({modalityLabels[pair.modalityAfter]}).</p>)}
            {advisory&&<div className="mt-1 text-[#626f86]"><p>Similaridade de declarações para revisão</p>{advisory.status==='unavailable'?<p>Modelo local indisponível.</p>:advisory.relatedPairs.length?advisory.relatedPairs.map(pair=><p key={`${pair.baselineStatement}:${pair.observedStatement}`}>Anterior {pair.baselineStatement} · atual {pair.observedStatement} · {Math.round(pair.similarity*100)}%</p>):<p>Nenhuma relação acima do limiar de recuperação.</p>}{(advisory.omittedBaseline||advisory.omittedObserved)>0&&<p>{advisory.omittedBaseline+advisory.omittedObserved} declarações aguardam análise adicional.</p>}</div>}
          </li>;
        })}</ul>
        {review.canReconcile && <button type="button" disabled={reviewBusy} onClick={() => void loadReview(true)} className="rounded-md bg-[#0c66e4] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Registrar nova revisão de Desenvolvimento</button>}
      </>}
    </div>
    {historyReferences.length > 0 && <div className="space-y-2 border-t border-[#dfe1e6] pt-3">
      <h4 className="text-sm font-semibold">Histórico de conhecimento</h4>
      <div className="grid gap-2 text-xs">
        <label className="grid gap-1 font-semibold">Registro<select value={historyReference} onChange={event => {setHistoryReference(event.target.value);setHistory(null);}} className="min-h-10 rounded-md border border-[#c1c7d0] bg-white px-2"><option value="">Selecione um registro</option>{historyReferences.map(reference => <option key={reference} value={reference}>{reference}</option>)}</select></label>
        {review?.runId && <label className="flex items-center gap-2"><input type="checkbox" checked={historyRun} onChange={event => {setHistoryRun(event.target.checked);setHistory(null);}}/>Versão capturada pela execução consultada</label>}
        {!historyRun && <label className="grid gap-1 font-semibold">Revisão<input type="number" min="1" step="1" value={historyRevision} onChange={event => setHistoryRevision(event.target.value)} className="min-h-10 rounded-md border border-[#c1c7d0] px-2"/></label>}
        <label className="grid gap-1 font-semibold">Termos de busca<input value={historyQuery} maxLength={1024} onChange={event => setHistoryQuery(event.target.value)} className="min-h-10 rounded-md border border-[#c1c7d0] px-2"/></label>
        <button type="button" disabled={historyBusy || !historyReference || !historyQuery.trim() || (historyRun ? !review?.runId : !Number.isSafeInteger(Number(historyRevision)) || Number(historyRevision)<1)} onClick={() => void loadHistory()} className="justify-self-start rounded-md border border-[#c1c7d0] px-3 py-2 font-semibold disabled:opacity-50">{historyBusy ? 'Consultando…' : 'Consultar versão histórica'}</button>
      </div>
      {historyError && <p role="alert" className="text-xs text-[#ae2a19]">{historyError}</p>}
      {history && <div className="space-y-2 rounded-md border border-[#dfe1e6] bg-[#f7f8fa] p-2 text-xs">
        <p className="font-semibold">Revisão {history.revision} · Referência histórica, vigência não reavaliada</p>
        <p className="break-all text-[#626f86]">Digest: {history.digest}</p>
        {history.baselineCommit && <p className="break-all text-[#626f86]">Commit de baseline: {history.baselineCommit}</p>}
        {history.execution && <p className="break-all text-[#626f86]">Execução: {history.execution.runId} · Card revisão {history.execution.cardRevision}{history.execution.commit?` · Commit ${history.execution.commit}`:''}</p>}
        {history.results.length ? history.results.map(item => <div key={`${item.startLine}-${item.bodyHash}`} className="rounded border border-[#dfe1e6] bg-white p-2"><p className="text-[#626f86]">Linhas {item.startLine}–{item.endLine}</p><p className="whitespace-pre-wrap break-words">{item.text}</p></div>) : <p>Nenhuma correspondência nesta versão.</p>}
      </div>}
    </div>}
  </section>;
}
