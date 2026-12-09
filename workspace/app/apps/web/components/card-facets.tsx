"use client";
import { useEffect, useRef, useState } from "react";
import { api, send, type CardFacetName, type CardFacets } from "../lib/api";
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

const labels: Record<string, string> = { title: "Título", description: "Descrição", functional_guidance: "Orientação funcional", objective: "Objetivo", expected_result: "Resultado esperado", acceptance_criteria: "Critérios de aceitação", functional_summary: "Resumo funcional", delivered_result: "Resultado entregue", scope_impact: "Impacto no escopo" };
type FieldDraft = { text: string; structured: boolean };
export function facetDraft(content: Record<string, unknown>): Record<string, FieldDraft> {
  return Object.fromEntries(Object.entries(content).map(([key, value]) => [key, { text: typeof value === "string" ? value : JSON.stringify(value, null, 2), structured: typeof value !== "string" }]));
}
export function facetDraftContent(draft: Record<string, FieldDraft>): Record<string, unknown> {
  return parseFacetContent(JSON.stringify(Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.structured ? JSON.parse(value.text) : value.text]))));
}

export function CardFacetsPanel({ cardId }: { cardId: string }) {
  return <CardFacetsContent key={cardId} cardId={cardId} />;
}

function CardFacetsContent({ cardId }: { cardId: string }) {
  const [facets, setFacets] = useState<CardFacets | null>(null);
  const [tab, setTab] = useState<CardFacetName>("management");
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
    api<FacetProposal[]>(`/codex-ide/cards/${cardId}/facet-proposals`).then(data => { if (active) setProposals(data); }).catch((err: Error) => { if (active) setProposalError(err.message); });
    api<CardFacets>(`/cards/${cardId}/facets`).then(data => {
      if (!active) return;
      setFacets(data);
      setDrafts({ management: facetDraft(data.management.content), development: facetDraft(data.development.content) });
    }).catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [cardId]);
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
      setDrafts(previous => ({ ...previous, [tab]: facetDraft(data[tab].content) }));
      delete pending.current[tab];
    } catch (err) {
      setError(`${(err as Error).message} Seu rascunho foi preservado. Confira a revisão atual antes de tentar novamente.`);
      if ((err as Error & { status?: number }).status === 409) { try { await refreshFacets(); } catch { setError(`${(err as Error).message} Seu rascunho foi preservado, mas não foi possível atualizar as revisões.`); } }
    }
    finally { setBusy(false); }
  }
  async function refreshProposals() {
    const data = await api<FacetProposal[]>(`/codex-ide/cards/${cardId}/facet-proposals`);
    setProposals(data);
    return data;
  }
  async function refreshFacets(preserveDrafts = true) {
    const data = await api<CardFacets>(`/cards/${cardId}/facets`);
    setFacets(data);
    if (!preserveDrafts) setDrafts({ management: facetDraft(data.management.content), development: facetDraft(data.development.content) });
    return data;
  }
  async function generate() {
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
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Gestão e Desenvolvimento">
      {([['management', 'Gestão'], ['development', 'Desenvolvimento']] as const).map(([id, label]) => <button key={id} type="button" role="tab" disabled={busy} aria-selected={tab === id} onClick={() => { setTab(id); setError(""); }} className={`rounded border px-3 py-2 text-sm font-semibold ${tab === id ? 'border-blue-700 bg-blue-50' : 'border-gray-300 bg-white'}`}>{label}</button>)}
    </div>
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    {!facets ? <p className="mt-3 text-sm">{error ? 'Não foi possível carregar as facetas.' : 'Carregando facetas…'}</p> : <div role="tabpanel" className="mt-3 min-w-0 space-y-2">
      <p className="text-sm">Revisão: {facets[tab].revision} · Origem: {facets[tab].origin || 'não disponível'} · Sincronização: {facets[tab].legacy_pending ? 'legacy_pending' : 'não informada'}</p>
      {facets[tab].legacy_pending && <p className="text-sm">legacy_pending: esta aba ainda não foi preenchida. A descrição original permanece abaixo, preservada.</p>}
      {facets[tab].provenance && <details className="text-sm"><summary>Proveniência</summary><pre className="overflow-x-auto whitespace-pre-wrap break-words">{JSON.stringify(facets[tab].provenance, null, 2)}</pre></details>}
      {Array.from(new Set([...(Object.keys(facets[tab].content).length ? [] : ["title", "description"]), ...Object.keys(drafts[tab])])).map(field => {
        const value = drafts[tab][field];
        return <label key={field} className="block text-sm font-medium">{labels[field] || field}{value?.structured && <span className="font-normal"> (valor estruturado em JSON)</span>}
          <textarea disabled={busy} value={value?.text ?? ""} onChange={event => setDrafts(previous => ({ ...previous, [tab]: { ...previous[tab], [field]: { text: event.target.value, structured: value?.structured ?? false } } }))} rows={field === "title" ? 1 : 3} className="mt-1 block w-full min-w-0 rounded border border-gray-400 bg-white p-2 text-sm" />
        </label>;
      })}
      <button type="button" onClick={() => void save()} disabled={busy} className="rounded border border-blue-700 px-3 py-2 text-sm font-semibold disabled:opacity-50">{busy ? 'Salvando…' : 'Salvar aba'}</button>
    </div>}
    {facets && <div className="mt-4 space-y-2">
      <button type="button" disabled={busy || facets[tab].revision < 1 || !Object.keys(facets[tab].content).length} onClick={() => void generate()} className="rounded border px-3 py-2 text-sm disabled:opacity-50">{busy ? "Aguarde…" : `Gerar proposta para ${facetLabel(tab === "management" ? "development" : "management")}`}</button>
      <button type="button" disabled={busy} onClick={() => { setProposalError(""); void refreshProposals().catch((err: Error) => setProposalError(err.message)); }} className="ml-2 rounded border px-3 py-2 text-sm">Atualizar propostas</button>
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {proposalError && <p role="alert" className="text-sm text-red-700">{proposalError}</p>}
      <h3 className="font-semibold">Propostas salvas</h3>
      {!proposals ? <p>{proposalError ? "Não foi possível carregar as propostas." : "Carregando propostas…"}</p> : proposals.length === 0 ? <p>Nenhuma proposta salva.</p> : <ul className="space-y-2">{proposals.map(p => <li key={p.id}><button type="button" disabled={busy} onClick={() => setSelected(p)} className="text-left underline">{facetLabel(p.source_facet)} v{p.source_revision} → {facetLabel(p.destination_facet)} v{p.destination_revision} · {p.state}</button></li>)}</ul>}
    </div>}
    {selected && facets && <Modal title="Revisar proposta" wide onClose={() => { if (!busy) setSelected(null); }}>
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
