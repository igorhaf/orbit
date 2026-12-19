"use client";
import { useEffect, useRef, useState } from "react";
import { api, send } from "../lib/api-client";
import type { Board, Card } from "../lib/api-contract";
import type { CardFacetName, CardFacets } from "../lib/card-facets";
import { Modal } from "./modal";

export function parseFacetContent(text: string): Record<string, unknown> {
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("O conteúdo deve ser um objeto JSON.");
  if (new TextEncoder().encode(JSON.stringify(value)).length > 60000) throw new Error("O conteúdo excede o limite de 60.000 bytes.");
  return value as Record<string, unknown>;
}

export type FacetProposal = { id: string; state: string; source_facet: CardFacetName; destination_facet: CardFacetName; source_revision: number; destination_revision: number; source_hash: string; destination_hash: string; proposal: Record<string, unknown> };
export const facetLabel = (facet: CardFacetName) => facet === "management" ? "Gestão" : "Desenvolvimento";
export function proposalRequest(source: CardFacetName, facets: CardFacets, requestKey: string) {
  const target = source === "management" ? "development" : "management";
  return { source, sourceRevision: facets[source].revision, targetRevision: facets[target].revision, request_key: requestKey };
}
export function proposalDiff(current: Record<string, unknown>, proposed: Record<string, unknown>) {
  return Array.from(new Set([...Object.keys(current), ...Object.keys(proposed)])).map(field => ({ field, current: current[field], proposed: Object.hasOwn(proposed, field) ? proposed[field] : current[field], changed: Object.hasOwn(proposed, field) && JSON.stringify(current[field]) !== JSON.stringify(proposed[field]), added: !Object.hasOwn(current, field) }));
}

const labels: Record<string, string> = { title: "Título legado", description: "Descrição preservada", functional_guidance: "Orientação de negócio", objective: "Objetivo", expected_result: "Resultado esperado", acceptance_criteria: "Critérios de aceitação", functional_summary: "Resumo da funcionalidade", delivered_result: "Resultado implementado", scope_impact: "Impacto no escopo técnico", components: "Componentes afetados", dependencies: "Dependências" };
const facetFields: Record<CardFacetName, string[]> = {
  management: ["objective", "functional_guidance", "expected_result", "acceptance_criteria"],
  development: ["objective", "expected_result", "acceptance_criteria", "functional_summary", "delivered_result", "scope_impact", "components", "dependencies"],
};
type DependencyKind = "mandatory" | "contextual" | "informative" | "execution";
type DependencyLink = { cardId: string; kind: DependencyKind; capturedRevision?: number; currentRevision?: number; stale?: boolean };
type DependencySet = { cardId: string; cardRevision: number; dependencyRevision: number; dependencies: DependencyLink[] };
type DependencyCause = { sourceCardId: string; previousCardId: string; kind: DependencyKind; distance: number };
type DependencyImpact = { affected: { cardId: string; changedSources: string[]; kinds: DependencyKind[]; causes?: DependencyCause[]; reviewRequired: boolean; contextRefreshRequired: boolean; executionRevalidationRequired: boolean; noticeOnly: boolean }[]; issueCount: number; issues: { code: string; cardId: string; dependsOnCardId?: string }[]; issuesTruncated: boolean };
type DependencyHistory = { history: { revision: number; cardRevision: number; createdAt: string; dependencies: DependencyLink[]; redactedCount: number }[] };
type SuccessionLink = { visible: false } | { visible: true; cardId: string; boardId: string; title: string;
  capturedRevision: number; currentRevision: number; reason: string; createdAt: string };
type SuccessionState = { cardId: string; cardRevision: number; predecessor: SuccessionLink | null; successor: SuccessionLink | null };
const dependencyLabels: Record<DependencyKind, string> = { mandatory: "Obrigatória", contextual: "Contextual", informative: "Informativa", execution: "Execução" };

function CardDependenciesPanel({ cardId }: { cardId: string }) {
  const [saved, setSaved] = useState<DependencySet | null>(null);
  const [draft, setDraft] = useState<DependencyLink[]>([]);
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [selectedBoard, setSelectedBoard] = useState("");
  const [boardCards, setBoardCards] = useState<Board["lists"]>([]);
  const [selectedCard, setSelectedCard] = useState("");
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [impact, setImpact] = useState<DependencyImpact | null>(null);
  const [history, setHistory] = useState<DependencyHistory | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const path = `/cards/${encodeURIComponent(cardId)}/dependencies`;
  useEffect(() => {
    let active = true;
    api<DependencySet>(path).then(value => { if (active) { setSaved(value); setDraft(value.dependencies); } })
      .catch((reason: Error) => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [path]);
  async function openPicker() {
    setError("");
    try {
      const result = await api<Board[]>("/boards");
      setBoards(result.filter(board => !board.is_inbox && !board.is_collection));
    } catch (reason) { setError((reason as Error).message); }
  }
  async function selectBoard(id: string) {
    setSelectedBoard(id); setSelectedCard(""); setBoardCards([]); setError("");
    if (!id) return;
    try {
      const board = await api<Board>(`/boards/${encodeURIComponent(id)}`);
      setBoardCards(board.lists || []);
      setTitles(previous => ({ ...previous, ...Object.fromEntries((board.lists || []).flatMap(list => list.cards.map(card => [card.id, card.title]))) }));
    } catch (reason) { setError((reason as Error).message); }
  }
  async function saveDependencies() {
    if (!saved || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const value = await send<DependencySet>(path, "PATCH", { expectedCardRevision: saved.cardRevision,
        expectedDependencyRevision: saved.dependencyRevision, dependencies: draft.map(link => ({ cardId: link.cardId, kind: link.kind })) });
      setSaved(value); setDraft(value.dependencies); setImpact(null); setHistory(null);
      setNotice(`Vínculos salvos na revisão ${value.dependencyRevision}.`);
    } catch (reason) {
      const failure = reason as Error & { status?: number };
      setError(`${failure.message} ${failure.status === 409 ? "Seu rascunho foi preservado; revise a versão atual antes de salvar novamente." : ""}`);
      if (failure.status === 409) {
        try { setSaved(await api<DependencySet>(path)); } catch { /* O rascunho permanece disponível. */ }
      }
    } finally { setBusy(false); }
  }
  const changed = saved && (draft.length !== saved.dependencies.length || draft.some(link => !saved.dependencies.some(item => item.cardId === link.cardId && item.kind === link.kind)));
  const stale = saved?.dependencies.some(link => link.stale && link.kind !== "informative");
  const candidates = (boardCards || []).flatMap(list => list.cards).filter(card => card.id !== cardId && card.kind !== "separator" && card.kind !== "mirror");
  return <section className="mt-5 space-y-3 rounded border border-gray-300 p-3 text-sm" aria-label="Vínculos entre cartões">
    <div><h3 className="font-semibold">Vínculos entre cartões</h3><p className="text-gray-600">Relações técnicas versionadas. Alterações nos cartões relacionados podem exigir revisão antes da execução.</p></div>
    {error && <p role="alert" className="text-red-700">{error}</p>}{notice && <p role="status" className="text-green-800">{notice}</p>}
    {!saved ? <p>{error ? "Não foi possível carregar os vínculos." : "Carregando vínculos…"}</p> : <>
      <p>Revisão dos vínculos: {saved.dependencyRevision}{stale ? " · Há relações desatualizadas" : ""}</p>
      {draft.length === 0 ? <p>Nenhum vínculo registrado.</p> : <ul className="space-y-2">{draft.map(link => {
        const persisted = saved.dependencies.find(item => item.cardId === link.cardId);
        return <li key={link.cardId} className="flex flex-wrap items-center gap-2 rounded border border-gray-200 p-2">
          <span className="min-w-0 flex-1 break-all">{titles[link.cardId] || link.cardId}{titles[link.cardId] && <span className="block text-xs text-gray-600">{link.cardId}</span>}{persisted?.stale && <span className="block text-amber-800">Revisão alterada: {persisted.capturedRevision} → {persisted.currentRevision}</span>}</span>
          <select aria-label={`Tipo do vínculo com ${titles[link.cardId] || link.cardId}`} value={link.kind} disabled={busy} onChange={event => setDraft(current => current.map(item => item.cardId === link.cardId ? { ...item, kind: event.target.value as DependencyKind } : item))} className="rounded border p-2">{Object.entries(dependencyLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          <button type="button" disabled={busy} onClick={() => setDraft(current => current.filter(item => item.cardId !== link.cardId))} className="rounded border px-2 py-2">Remover</button>
        </li>;
      })}</ul>}
      {boards === null ? <button type="button" disabled={busy || draft.length >= 100} onClick={() => void openPicker()} className="rounded border px-3 py-2">Adicionar vínculo</button> : <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Quadro do cartão relacionado" value={selectedBoard} onChange={event => void selectBoard(event.target.value)} className="min-w-0 rounded border p-2"><option value="">Selecione um quadro</option>{boards.map(board => <option key={board.id} value={board.id}>{board.title}</option>)}</select>
        <select aria-label="Cartão relacionado" value={selectedCard} onChange={event => setSelectedCard(event.target.value)} disabled={!selectedBoard} className="min-w-0 max-w-full rounded border p-2"><option value="">Selecione um cartão</option>{candidates.map(card => <option key={card.id} value={card.id}>{card.title}</option>)}</select>
        <button type="button" disabled={!selectedCard || busy || draft.length >= 100 || draft.some(link => link.cardId === selectedCard)} onClick={() => { setDraft(current => [...current, { cardId: selectedCard, kind: "mandatory" }]); setSelectedCard(""); }} className="rounded border px-3 py-2 disabled:opacity-50">Adicionar</button>
      </div>}
      <div className="flex flex-wrap gap-2"><button type="button" disabled={busy || (!changed && !stale)} onClick={() => void saveDependencies()} className="rounded border border-blue-700 px-3 py-2 font-semibold disabled:opacity-50">{busy ? "Salvando…" : stale && !changed ? "Reconciliar revisões" : "Salvar vínculos"}</button>
        <button type="button" disabled={busy || !changed} onClick={() => setDraft(saved.dependencies)} className="rounded border px-3 py-2 disabled:opacity-50">Descartar rascunho</button>
        <button type="button" disabled={busy} onClick={() => void api<DependencyImpact>(`${path}/impact`).then(setImpact).catch((reason: Error) => setError(reason.message))} className="rounded border px-3 py-2">Analisar impacto</button>
        <button type="button" disabled={busy} onClick={() => void api<DependencyHistory>(`${path}/history`).then(setHistory).catch((reason: Error) => setError(reason.message))} className="rounded border px-3 py-2">Ver histórico</button></div>
      {impact && <div>
        <h4 className="font-semibold">Impacto</h4>
        <p>{impact.affected.length} cartão(ões) afetado(s) · {impact.issueCount} problema(s){impact.issuesTruncated ? " (lista limitada)" : ""}</p>
        <ul className="space-y-2">{impact.affected.map(item => <li key={item.cardId} className="break-all">
          {titles[item.cardId] || item.cardId} · {[item.reviewRequired && "revisão", item.contextRefreshRequired && "contexto", item.executionRevalidationRequired && "execução", item.noticeOnly && "aviso"].filter(Boolean).join(", ")}
          {item.causes?.map(cause => <div key={cause.sourceCardId} className="text-xs text-gray-600">
            {cause.distance === 1 ? "Impacto direto" : `Impacto indireto (${cause.distance} vínculos)`} · {dependencyLabels[cause.kind]}
            {cause.distance > 1 && <> · via {titles[cause.previousCardId] || cause.previousCardId}</>}
          </div>)}
        </li>)}</ul>
        {impact.issues.length > 0 && <ul className="mt-2 text-amber-800">{impact.issues.map((issue, index) => <li key={`${issue.code}:${issue.cardId}:${index}`} className="break-all">{issue.code} · {titles[issue.cardId] || issue.cardId}{issue.dependsOnCardId ? ` → ${titles[issue.dependsOnCardId] || issue.dependsOnCardId}` : ""}</li>)}</ul>}
      </div>}
      {history && <details open><summary>Histórico dos vínculos ({history.history.length})</summary><ul className="space-y-2">{history.history.map(entry => <li key={entry.revision}>v{entry.revision} · {new Date(entry.createdAt).toLocaleString()} · {entry.dependencies.length} vínculo(s){entry.redactedCount ? ` · ${entry.redactedCount} oculto(s) por permissão` : ""}<ul className="ml-4 list-disc">{entry.dependencies.map(link => <li key={link.cardId} className="break-all">{titles[link.cardId] || link.cardId} · {dependencyLabels[link.kind]} · revisão {link.capturedRevision}</li>)}</ul></li>)}</ul></details>}
    </>}
  </section>;
}

function CardSuccessionPanel({ cardId }: { cardId: string }) {
  const [state, setState] = useState<SuccessionState | null>(null);
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [boardId, setBoardId] = useState("");
  const [candidates, setCandidates] = useState<Card[]>([]);
  const [successorId, setSuccessorId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const path = `/cards/${encodeURIComponent(cardId)}/succession`;
  useEffect(() => {
    let active = true;
    api<SuccessionState>(path).then(value => { if (active) setState(value); })
      .catch((failure: Error) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [path]);
  async function openPicker() {
    setError("");
    try { setBoards((await api<Board[]>("/boards")).filter(board => !board.is_inbox && !board.is_collection)); }
    catch (failure) { setError((failure as Error).message); }
  }
  async function selectBoard(id: string) {
    setBoardId(id); setSuccessorId(""); setCandidates([]); setError("");
    if (!id) return;
    try {
      const board = await api<Board>(`/boards/${encodeURIComponent(id)}`);
      setCandidates((board.lists || []).flatMap(list => list.cards).filter(card => card.id !== cardId &&
        (card.kind === "normal" || card.kind === "template" || !card.kind)));
    } catch (failure) { setError((failure as Error).message); }
  }
  async function link() {
    const selected = candidates.find(card => card.id === successorId);
    if (!state || state.successor || !selected || !Number.isSafeInteger(selected.card_revision) || !reason.trim() || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await send<SuccessionState>(`${path}/successor`, "POST", { successorCardId: successorId,
        expectedPredecessorRevision: state.cardRevision, expectedSuccessorRevision: selected.card_revision, reason: reason.trim() });
      setState(result); setBoards(null); setBoardId(""); setCandidates([]); setSuccessorId(""); setReason("");
      setNotice("Sucessão registrada no histórico imutável.");
    } catch (failure) {
      const issue = failure as Error & { status?: number };
      setError(`${issue.message} ${issue.status === 409 ? "Seu rascunho foi preservado; atualize o quadro e revise os cartões." : ""}`);
      if (issue.status === 409) {
        try { setState(await api<SuccessionState>(path)); } catch { /* Preserve o rascunho. */ }
      }
    } finally { setBusy(false); }
  }
  function relation(label: string, value: SuccessionLink | null) {
    if (!value) return <p>{label}: nenhum vínculo.</p>;
    if (!value.visible) return <p>{label}: existe um vínculo, mas o outro cartão não está acessível.</p>;
    return <p>{label}: <a className="underline" href={`/board/${encodeURIComponent(value.boardId)}?card=${encodeURIComponent(value.cardId)}`}>{value.title}</a>
      <span className="block text-xs text-gray-600">Revisão vinculada {value.capturedRevision} · revisão atual {value.currentRevision} · {new Date(value.createdAt).toLocaleString()}</span>
      <span className="block whitespace-pre-wrap">Motivo: {value.reason}</span></p>;
  }
  const selected = candidates.find(card => card.id === successorId);
  return <section className="mt-5 space-y-3 rounded border border-gray-300 p-3 text-sm" aria-label="Sucessão da demanda">
    <div><h3 className="font-semibold">Sucessão da demanda</h3><p className="text-gray-600">Vincule uma nova demanda à anterior quando ela a substituir. O histórico não pode ser apagado.</p></div>
    {error && <p role="alert" className="text-red-700">{error}</p>}{notice && <p role="status" className="text-green-800">{notice}</p>}
    {!state ? <p>{error ? "Não foi possível carregar a sucessão." : "Carregando sucessão…"}</p> : <>
      {relation("Predecessora", state.predecessor)}{relation("Sucessora", state.successor)}
      {!state.successor && (boards === null ? <button type="button" disabled={busy} onClick={() => void openPicker()} className="rounded border px-3 py-2">Vincular sucessora</button> : <div className="space-y-2">
        <div className="flex flex-wrap gap-2"><select aria-label="Quadro da demanda sucessora" value={boardId} onChange={event => void selectBoard(event.target.value)} className="min-w-0 rounded border p-2"><option value="">Selecione um quadro</option>{boards.map(board => <option key={board.id} value={board.id}>{board.title}</option>)}</select>
          <select aria-label="Demanda sucessora" value={successorId} disabled={!boardId} onChange={event => setSuccessorId(event.target.value)} className="min-w-0 max-w-full rounded border p-2"><option value="">Selecione um cartão</option>{candidates.map(card => <option key={card.id} value={card.id}>{card.title}</option>)}</select>
          <button type="button" disabled={!boardId || busy} onClick={() => void selectBoard(boardId)} className="rounded border px-3 py-2 disabled:opacity-50">Atualizar cartões</button></div>
        <label className="block">Motivo da substituição<textarea value={reason} disabled={busy} maxLength={4000} onChange={event => setReason(event.target.value)} rows={3} className="mt-1 block w-full rounded border p-2" /></label>
        <div className="flex gap-2"><button type="button" disabled={busy || !selected || !Number.isSafeInteger(selected.card_revision) || !reason.trim()} onClick={() => void link()} className="rounded border border-blue-700 px-3 py-2 font-semibold disabled:opacity-50">{busy ? "Registrando…" : "Registrar sucessão"}</button>
          <button type="button" disabled={busy} onClick={() => { setBoards(null); setReason(""); }} className="rounded border px-3 py-2">Cancelar</button></div>
      </div>)}
    </>}
  </section>;
}
type FieldDraft = { text: string; structured: boolean; optional?: boolean };
export function facetDraft(content: Record<string, unknown>, facet?: CardFacetName): Record<string, FieldDraft> {
  const fields: Record<string, FieldDraft> = Object.fromEntries(Object.entries(content).map(([key, value]) => [key, { text: typeof value === "string" ? value : JSON.stringify(value, null, 2), structured: typeof value !== "string" }]));
  for (const field of facet ? facetFields[facet] : []) if (!Object.hasOwn(content, field)) fields[field] = { text: "", structured: false, optional: true };
  return fields;
}
export function facetDraftContent(draft: Record<string, FieldDraft>): Record<string, unknown> {
  return parseFacetContent(JSON.stringify(Object.fromEntries(Object.entries(draft).filter(([, value]) => !value.optional || value.text.trim()).map(([key, value]) => [key, value.structured ? JSON.parse(value.text) : value.text]))));
}

export function CardFacetsPanel({ cardId, allowProposals = false, initialFacet = "management", showTabs = true }: { cardId: string; allowProposals?: boolean; initialFacet?: CardFacetName; showTabs?: boolean }) {
  return <CardFacetsContent key={`${cardId}:${allowProposals}:${initialFacet}`} cardId={cardId} allowProposals={allowProposals} initialFacet={initialFacet} showTabs={showTabs} />;
}

function CardFacetsContent({ cardId, allowProposals, initialFacet, showTabs }: { cardId: string; allowProposals: boolean; initialFacet: CardFacetName; showTabs: boolean }) {
  const [facets, setFacets] = useState<CardFacets | null>(null);
  const [tab, setTab] = useState<CardFacetName>(initialFacet);
  const [drafts, setDrafts] = useState<Record<CardFacetName, Record<string, FieldDraft>>>({ management: {}, development: {} });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [proposals, setProposals] = useState<FacetProposal[] | null>(null);
  const [proposalError, setProposalError] = useState("");
  const [selected, setSelected] = useState<FacetProposal | null>(null);
  const [notice, setNotice] = useState("");
  const generation = useRef<Partial<Record<CardFacetName, { signature: string; key: string }>>>({});
  const lock = useRef(false);
  const pending = useRef<Partial<Record<CardFacetName, { signature: string; key: string }>>>({});
  useEffect(() => {
    let active = true;
    if (allowProposals) api<FacetProposal[]>(`/codex-ide/cards/${cardId}/facet-proposals`).then(data => { if (active) setProposals(data); }).catch((err: Error) => { if (active) setProposalError(err.message); });
    api<CardFacets>(`/cards/${cardId}/facets`).then(data => {
      if (!active) return;
      setFacets(data);
      setDrafts({ management: facetDraft(data.management.content, "management"), development: facetDraft(data.development.content, "development") });
    }).catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [cardId, allowProposals]);
  async function save() {
    if (!facets || busy) return;
    let content: Record<string, unknown>;
    try { content = facetDraftContent(drafts[tab]); } catch (err) { setError(`Verifique os valores estruturados: ${(err as Error).message}`); return; }
    const revision = facets[tab].revision;
    const signature = JSON.stringify({ revision, content });
    if (pending.current[tab]?.signature !== signature) pending.current[tab] = { signature, key: crypto.randomUUID() };
    const key = pending.current[tab]!.key;
    setBusy(true); setError("");
    try {
      await send(`/cards/${cardId}/facets/${tab}`, "PATCH", { content, expected_revision: revision, request_key: key });
      // A leitura retorna origem e proveniência, ausentes na resposta do PATCH.
      const data = await api<CardFacets>(`/cards/${cardId}/facets`);
      setFacets(data);
      setDrafts(previous => ({ ...previous, [tab]: facetDraft(data[tab].content, tab) }));
      delete pending.current[tab];
    } catch (err) {
      setError(`${(err as Error).message} Seu rascunho foi preservado. Confira a revisão atual antes de tentar novamente.`);
      if ((err as Error & { status?: number }).status === 409) { try { await refreshFacets(); } catch { setError(`${(err as Error).message} Seu rascunho foi preservado, mas não foi possível atualizar as revisões.`); } }
    }
    finally { setBusy(false); }
  }
  async function refreshProposals() {
    if (!allowProposals) return [];
    const data = await api<FacetProposal[]>(`/codex-ide/cards/${cardId}/facet-proposals`);
    setProposals(data);
    return data;
  }
  async function refreshFacets(preserveDrafts = true) {
    const data = await api<CardFacets>(`/cards/${cardId}/facets`);
    setFacets(data);
    if (!preserveDrafts) setDrafts({ management: facetDraft(data.management.content, "management"), development: facetDraft(data.development.content, "development") });
    return data;
  }
  async function generate() {
    if (!allowProposals) return;
    if (!facets || lock.current) return;
    const signature = JSON.stringify(proposalRequest(tab, facets, ""));
    if (generation.current[tab]?.signature !== signature) generation.current[tab] = { signature, key: crypto.randomUUID() };
    const request = proposalRequest(tab, facets, generation.current[tab]!.key);
    lock.current = true; setBusy(true); setProposalError(""); setNotice("");
    try {
      const result = await send<{ status: string; error?: string | null }>(`/codex-ide/cards/${cardId}/facet-proposal`, "POST", request);
      await refreshProposals();
      setNotice(result.status === "completed" ? "Proposta gerada." : result.status === "generating" ? "Proposta em geração. Tente novamente para consultar o resultado." : result.error || "Não foi possível gerar a proposta.");
    } catch (err) {
      setProposalError(`${(err as Error).message} Seu rascunho foi preservado. Atualize as revisões e tente novamente.`);
      if ((err as Error & { status?: number }).status === 409) { try { await refreshFacets(); await refreshProposals(); } catch { /* O erro original permanece visível. */ } }
    } finally { lock.current = false; setBusy(false); }
  }
  async function decide(decision: "accept" | "reject") {
    if (!allowProposals) return;
    if (!selected || lock.current) return;
    const proposal = selected;
    lock.current = true; setBusy(true); setProposalError(""); setNotice("");
    try {
      await send(`/codex-ide/cards/${cardId}/facet-proposals/${proposal.id}/${decision}`, "POST", { expected_source_revision: Number(proposal.source_revision), expected_destination_revision: Number(proposal.destination_revision) });
      if (decision === "accept") {
        const data = await refreshFacets();
        setNotice(`Proposta aceita. ${facetLabel(proposal.destination_facet)} está na revisão ${data[proposal.destination_facet].revision}. Seu rascunho local foi preservado.`);
      } else setNotice("Proposta rejeitada.");
      await refreshProposals(); setSelected(null);
    } catch (err) {
      setProposalError(`${(err as Error).message} Seu rascunho e a proposta aberta foram preservados.`);
      if ((err as Error & { status?: number }).status === 409) { try { await refreshFacets(); await refreshProposals(); } catch { /* Preserve a proposta aberta. */ } }
    } finally { lock.current = false; setBusy(false); }
  }
  return <section className="my-5 min-w-0" aria-label="Facetas do cartão">
    {showTabs && <div className="flex flex-wrap gap-2" role="tablist" aria-label="Gestão e Desenvolvimento">
      {([['management', 'Gestão'], ['development', 'Desenvolvimento']] as const).map(([id, label]) => <button key={id} type="button" role="tab" disabled={busy} aria-selected={tab === id} onClick={() => { setTab(id); setError(""); }} className={`rounded border px-3 py-2 text-sm font-semibold ${tab === id ? 'border-blue-700 bg-blue-50' : 'border-gray-300 bg-white'}`}>{label}</button>)}
    </div>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    {!facets ? <p className="mt-3 text-sm">{error ? 'Não foi possível carregar as facetas.' : 'Carregando facetas…'}</p> : <div role="tabpanel" className="mt-3 min-w-0 space-y-2">
      <p className="text-sm">Revisão: {facets[tab].revision} · Origem: {facets[tab].origin || 'não disponível'}</p>
      {!Object.keys(facets[tab].content).length && <p className="text-sm text-gray-600">Esta faceta ainda não tem conteúdo próprio. Os campos podem se repetir entre Gestão e Desenvolvimento; cada proposta é gerada por um agente com perspectiva própria.</p>}
      {facets[tab].provenance && <details className="text-sm"><summary>Proveniência</summary><pre className="overflow-x-auto whitespace-pre-wrap break-words">{JSON.stringify(facets[tab].provenance, null, 2)}</pre></details>}
      {Object.keys(drafts[tab]).map(field => {
        const value = drafts[tab][field];
        return <label key={field} className="block text-sm font-medium">{labels[field] || field}{value?.structured && <span className="font-normal"> (valor estruturado em JSON)</span>}
          <textarea disabled={busy} value={value?.text ?? ""} onChange={event => setDrafts(previous => ({ ...previous, [tab]: { ...previous[tab], [field]: { text: event.target.value, structured: value?.structured ?? false } } }))} rows={field === "title" ? 1 : 3} className="mt-1 block w-full min-w-0 rounded border border-gray-400 bg-white p-2 text-sm" />
        </label>;
      })}
      <button type="button" onClick={() => void save()} disabled={busy} className="rounded border border-blue-700 px-3 py-2 text-sm font-semibold disabled:opacity-50">{busy ? 'Salvando…' : 'Salvar aba'}</button>
    </div>}
    {tab === "development" && <><CardDependenciesPanel cardId={cardId} /><CardSuccessionPanel cardId={cardId} /></>}
    {allowProposals && facets && <div className="mt-4 space-y-2">
      <button type="button" disabled={busy || facets[tab].revision < 1 || !Object.keys(facets[tab].content).length} onClick={() => void generate()} className="rounded border px-3 py-2 text-sm disabled:opacity-50">{busy ? "Aguarde…" : `Gerar com agente de ${tab === "management" ? "desenvolvimento" : "gestão"}`}</button>
      <button type="button" disabled={busy} onClick={() => { setProposalError(""); void refreshProposals().catch((err: Error) => setProposalError(err.message)); }} className="ml-2 rounded border px-3 py-2 text-sm">Atualizar propostas</button>
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {proposalError && <p role="alert" className="text-sm text-red-700">{proposalError}</p>}
      <h3 className="font-semibold">Propostas salvas</h3>
      {!proposals ? <p>{proposalError ? "Não foi possível carregar as propostas." : "Carregando propostas…"}</p> : proposals.length === 0 ? <p>Nenhuma proposta salva.</p> : <ul className="space-y-2">{proposals.map(p => <li key={p.id}><button type="button" disabled={busy} onClick={() => setSelected(p)} className="text-left underline">{facetLabel(p.source_facet)} v{p.source_revision} → {facetLabel(p.destination_facet)} v{p.destination_revision} · {p.state}</button></li>)}</ul>}
    </div>}
    {allowProposals && selected && facets && <Modal title="Revisar proposta" wide onClose={() => { if (!busy) setSelected(null); }}>
      <div className="space-y-3">
        <p>{facetLabel(selected.source_facet)} v{selected.source_revision} → {facetLabel(selected.destination_facet)} v{selected.destination_revision} · {selected.state}</p>
        <p className="text-sm">Revisões atuais: origem {facets[selected.source_facet].revision}, destino {facets[selected.destination_facet].revision}. A comparação usa o conteúdo salvo; o rascunho local não é alterado.</p>
        <details><summary>Proveniência</summary><p className="break-all text-sm">Proposta {selected.id} · hash de origem {selected.source_hash} · hash de destino {selected.destination_hash}</p></details>
        {proposalDiff(facets[selected.destination_facet].content, selected.proposal).map(row => <div key={row.field} className={`rounded border p-2 ${row.changed ? "border-amber-500" : "border-gray-300"}`}><strong>{labels[row.field] || row.field}</strong> · {row.added ? "Adicionado" : row.changed ? "Alterado" : "Sem alteração"}<div className="grid gap-2 md:grid-cols-2"><div><span>Atual</span><pre className="whitespace-pre-wrap break-words">{JSON.stringify(row.current, null, 2) ?? "(vazio)"}</pre></div><div><span>Proposto</span><pre className="whitespace-pre-wrap break-words">{JSON.stringify(row.proposed, null, 2)}</pre></div></div></div>)}
        <div className="flex gap-2"><button type="button" disabled={busy || selected.state !== "proposed"} onClick={() => void decide("accept")} className="rounded border px-3 py-2 disabled:opacity-50">Aceitar proposta</button><button type="button" disabled={busy || selected.state !== "proposed"} onClick={() => void decide("reject")} className="rounded border px-3 py-2 disabled:opacity-50">Rejeitar proposta</button></div>
        {proposalError && <p role="alert" className="text-red-700">{proposalError}</p>}
      </div>
    </Modal>}
  </section>;
}
