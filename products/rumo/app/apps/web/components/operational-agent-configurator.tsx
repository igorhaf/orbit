'use client';

import { useEffect, useMemo, useState } from 'react';
import { LoaderCircle, Settings2, X } from 'lucide-react';
import { api, send } from '../lib/api';

export type AgentKind = 'general' | 'nutrition' | 'finance';
export type AgentTrigger = 'submission' | 'event' | 'operation';
export type AgentBudget = {
  maxInput: number | null;
  maxOutput: number | null;
  maxTotal: number | null;
  maxChainTotal: number | null;
  maxChainEstimatedTotal: number | null;
  maxProviderCalls: number | null;
  outputReserve: number | null;
  providerReserve: number | null;
};
export type OperationalAgent = {
  key: string;
  kind: AgentKind;
  name: string;
  purpose: string;
  instructions: string;
  enabled: boolean;
  context: { historyMessages: number; toolIds: string[] | null };
  input: { maxChars: number };
  output: { maxChars: number; requiredPhrases: string[] };
  model: string | null;
  effort: string | null;
  permissions: string[];
  chain: string[];
  triggers: AgentTrigger[];
  budget?: AgentBudget;
  eventTypes?: string[];
};
export type AgentCatalog = {
  agents: OperationalAgent[];
  tools: { id: string; name: string; kind: string; permissions: string[] }[];
  models: { id: string; name: string; version: string; reasoningEfforts: string[]; defaultReasoningEffort: string; isDefault: boolean }[];
  modelCatalogAvailable: boolean;
  eventTypes?: { id: string; name: string }[];
};
type AgentRunResult = {
  output: string;
  runId: string;
  usage?: { input?: number | null; output?: number | null; cachedInput?: number | null; measuredSteps?: number; steps?: number };
  budget?: { providerCalls: number; estimatedInput: number; estimatedOutput: number; status: string };
  completedSteps?: number;
};

type AgentRunSummary = {
  id: string; agent_key: string; trigger: AgentTrigger; status: string; failure_code?: string | null; created_at: string;
  steps: { position: number; agentKey: string; status: string; usage?: { status?: string; input?: number | null; output?: number | null; budget?: { status?: string } } }[];
};
const runStatusLabels: Record<string, string> = { running: 'Em execução', success: 'Concluída', error: 'Falhou' };

const kindLabels: Record<AgentKind, string> = { general: 'Geral', nutrition: 'Nutrição', finance: 'Finanças' };
const triggerLabels: Record<AgentTrigger, string> = { submission: 'Mensagem', event: 'Evento', operation: 'Operação' };
const kinds: AgentKind[] = ['general', 'nutrition', 'finance'];
const triggers: AgentTrigger[] = ['submission', 'event', 'operation'];
const budgetFields: { key: keyof AgentBudget; label: string; min: number; max: number }[] = [
  { key: 'maxInput', label: 'Entrada por etapa', min: 1, max: 100_000_000 },
  { key: 'maxOutput', label: 'Saída por etapa', min: 1, max: 100_000_000 },
  { key: 'maxTotal', label: 'Total por etapa', min: 1, max: 100_000_000 },
  { key: 'maxChainTotal', label: 'Total da cadeia', min: 1, max: 100_000_000 },
  { key: 'maxChainEstimatedTotal', label: 'Total estimado da cadeia', min: 1, max: 100_000_000 },
  { key: 'maxProviderCalls', label: 'Chamadas ao provedor', min: 1, max: 5 },
  { key: 'outputReserve', label: 'Reserva para saída', min: 0, max: 100_000_000 },
  { key: 'providerReserve', label: 'Reserva do contexto interno do provedor', min: 0, max: 100_000_000 },
];
function emptyBudget(): AgentBudget {
  return { maxInput: null, maxOutput: null, maxTotal: null, maxChainTotal: null, maxChainEstimatedTotal: null, maxProviderCalls: null, outputReserve: null, providerReserve: null };
}

function freshAgent(kind: AgentKind, generic: boolean): OperationalAgent {
  return {
    key: '', kind, name: '', purpose: '', instructions: '', enabled: true,
    context: { historyMessages: generic ? 0 : 6, toolIds: generic ? [] : null },
    input: { maxChars: 4000 }, output: { maxChars: 24000, requiredPhrases: [] },
    model: null, effort: null, permissions: [], chain: [], triggers: ['submission'],
  };
}

function normalizedKey(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
}

function reachesAgent(catalog: AgentCatalog, start: string, target: string, visited = new Set<string>()): boolean {
  if (start === target) return true;
  if (visited.has(start)) return false;
  visited.add(start);
  const candidate = catalog.agents.find(agent => agent.key === start);
  return Boolean(candidate?.chain.some(key => reachesAgent(catalog, key, target, visited)));
}

export function AgentConfigurator({ catalog, selectedKey, currentKind, onSelect, onSaved, apiBase = '/assistant/agents', allowedKinds = kinds, generic = false }: {
  catalog: AgentCatalog | null;
  selectedKey: string | null;
  currentKind: AgentKind;
  onSelect: (agent: OperationalAgent | null) => void;
  onSaved: (agent: OperationalAgent) => void;
  apiBase?: string;
  allowedKinds?: readonly AgentKind[];
  generic?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<OperationalAgent>(() => freshAgent(generic ? 'general' : currentKind, generic));
  const [permissionText, setPermissionText] = useState('');
  const [phraseText, setPhraseText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [runTrigger, setRunTrigger] = useState<AgentTrigger>(generic ? 'submission' : 'event');
  const [runMessage, setRunMessage] = useState('');
  const [runRequestKey, setRunRequestKey] = useState('');
  const [runBusy, setRunBusy] = useState(false);
  const [runError, setRunError] = useState('');
  const [runNotice, setRunNotice] = useState('');
  const [runResult, setRunResult] = useState<AgentRunResult | null>(null);
  const [history, setHistory] = useState<AgentRunSummary[] | null>(null);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historyResult, setHistoryResult] = useState<AgentRunResult | null>(null);
  const selectedAgent = catalog?.agents.find(agent => agent.key === selectedKey && allowedKinds.includes(agent.kind));
  const draftSavedAgent = catalog?.agents.find(agent => agent.key === draft.key);
  const runInputLimit = draftSavedAgent && catalog
    ? Math.min(draftSavedAgent.input.maxChars, ...draftSavedAgent.chain.map(key => catalog.agents.find(agent => agent.key === key)?.input.maxChars ?? draftSavedAgent.input.maxChars))
    : 4000;
  const sameKindTools = generic ? [] : catalog?.tools.filter(tool => tool.kind === draft.kind) || [];
  const availableChain = catalog?.agents.filter(agent => allowedKinds.includes(agent.kind) && agent.enabled && agent.kind === draft.kind && agent.key !== draft.key && agent.chain.length === 0 && !reachesAgent(catalog, agent.key, draft.key)) || [];
  const selectedModel = catalog?.models.find(model => model.id === draft.model);
  const modelOptions = useMemo(() => catalog?.models || [], [catalog]);

  useEffect(() => {
    if (editing) return;
    setDraft(selectedAgent ? structuredClone(selectedAgent) : freshAgent(generic ? 'general' : currentKind, generic));
  }, [selectedAgent, currentKind, editing, generic]);

  function beginEdit() {
    setCreating(false);
    setDraft(selectedAgent ? structuredClone(selectedAgent) : freshAgent(generic ? 'general' : currentKind, generic));
    setPermissionText(selectedAgent?.permissions.join(', ') || '');
    setPhraseText(selectedAgent?.output.requiredPhrases.join('\n') || '');
    setError('');
    setRunError(''); setRunNotice(''); setRunRequestKey(''); setRunResult(null);
    setEditing(true);
  }
  function beginCreate() {
    setCreating(true);
    setDraft(freshAgent(generic ? 'general' : currentKind, generic));
    setPermissionText('');
    setPhraseText('');
    setError('');
    setRunError(''); setRunNotice(''); setRunRequestKey(''); setRunResult(null);
    setEditing(true);
  }
  function setKind(kind: AgentKind) {
    setDraft(current => ({ ...current, kind, context: { ...current.context, toolIds: [] }, chain: [], eventTypes: [] }));
  }
  function moveChain(index: number, direction: -1 | 1) {
    const next = [...draft.chain];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setDraft(current => ({ ...current, chain: next }));
  }
  async function save() {
    if (!catalog || busy) return;
    const key = creating ? normalizedKey(draft.key || draft.name) : draft.key;
    if (!/^[a-z][a-z0-9-]{1,63}$/.test(key)) { setError('A chave deve ter de 2 a 64 caracteres, começar com letra e conter apenas letras minúsculas, números ou hífen.'); return; }
    if (!allowedKinds.includes(draft.kind) || (generic && draft.kind !== 'general')) { setError('Tipo de agente indisponível neste produto.'); return; }
    if (!draft.name.trim() || draft.name.trim().length > 100) { setError('Informe um nome de até 100 caracteres.'); return; }
    if (!draft.purpose.trim() || draft.purpose.trim().length > 400 || draft.instructions.trim().length > 4000) { setError('Informe uma finalidade de até 400 caracteres e instruções de até 4000.'); return; }
    if (creating && catalog.agents.some(agent => agent.key === key)) { setError('Esta chave já está em uso.'); return; }
    if (!creating && catalog.agents.find(agent => agent.key === key)?.kind !== draft.kind) { setError('O tipo de um agente existente não pode ser alterado.'); return; }
    if (!draft.triggers.length) { setError('Selecione pelo menos um gatilho.'); return; }
    if (![draft.context.historyMessages, draft.input.maxChars, draft.output.maxChars].every(Number.isInteger)
      || draft.context.historyMessages < 0 || draft.context.historyMessages > 6
      || draft.input.maxChars < 1 || draft.input.maxChars > 4000
      || draft.output.maxChars < 1 || draft.output.maxChars > 24000) {
      setError('Os limites de contexto, entrada e saída devem ser números inteiros válidos.'); return;
    }
    const permissions = [...new Set(permissionText.split(/[\n,]/).map(value => value.trim()).filter(Boolean))];
    const phrases = [...new Set(phraseText.split('\n').map(value => value.trim()).filter(Boolean))];
    if (permissions.length > 30 || permissions.some(value => !/^[a-z][a-z0-9_.-]{1,159}$/.test(value))) { setError('Use no máximo 30 permissões com identificadores válidos.'); return; }
    if (phrases.length > 10 || phrases.some(phrase => phrase.length > 120)) { setError('Use no máximo 10 frases obrigatórias de até 120 caracteres.'); return; }
    if (draft.context.toolIds && draft.context.toolIds.length > 50) { setError('Selecione no máximo 50 ferramentas.'); return; }
    if (draft.chain.length > 4 || new Set(draft.chain).size !== draft.chain.length || draft.chain.some(item => !availableChain.some(agent => agent.key === item))) {
      setError('A cadeia aceita até quatro etapas do mesmo tipo, sem cadeia própria.'); return;
    }
    if (draft.budget && budgetFields.some(field => {
      const value = draft.budget?.[field.key];
      return value !== null && (!Number.isSafeInteger(value) || value === undefined || value < field.min || value > field.max);
    })) { setError('O orçamento aceita inteiros dentro dos limites indicados; deixe vazio para não definir um limite.'); return; }
    if (!generic && draft.eventTypes && (new Set(draft.eventTypes).size !== draft.eventTypes.length
      || draft.eventTypes.some(id => !catalog.eventTypes?.some(eventType => eventType.id === id)))) {
      setError('Selecione apenas tipos de evento disponíveis no catálogo.'); return;
    }
    const payload: OperationalAgent = {
      ...draft, key, name: draft.name.trim(), purpose: draft.purpose.trim(), instructions: draft.instructions.trim(),
      context: generic ? { historyMessages: 0, toolIds: [] } : draft.context,
      permissions,
      output: { ...draft.output, requiredPhrases: phrases },
      ...(!generic && draft.kind === 'general' && draft.triggers.includes('event') ? { eventTypes: draft.eventTypes || [] } : { eventTypes: undefined }),
    };
    setBusy(true); setError('');
    try {
      const saved = await send<OperationalAgent>(`${apiBase}/${encodeURIComponent(key)}`, 'PUT', payload);
      onSaved(saved); onSelect(saved); setEditing(false);
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }

  async function loadHistory() {
    setHistoryBusy(true); setHistoryError(''); setHistoryResult(null);
    try { setHistory(await api<AgentRunSummary[]>(`${apiBase}/runs`)); }
    catch (cause) { setHistoryError((cause as Error).message); }
    finally { setHistoryBusy(false); }
  }
  async function loadRun(id: string) {
    setHistoryBusy(true); setHistoryError(''); setHistoryResult(null);
    try { setHistoryResult((await api<{result: AgentRunResult | null}>(`${apiBase}/runs/${encodeURIComponent(id)}`)).result); }
    catch (cause) { setHistoryError((cause as Error).message); }
    finally { setHistoryBusy(false); }
  }

  async function runAgent() {
    if (!catalog || runBusy || creating) return;
    const saved = draftSavedAgent;
    if (!saved?.enabled) { setRunError('Selecione um agente ativo e salvo.'); return; }
    if (!saved.triggers.includes(runTrigger)) { setRunError('Este gatilho não está habilitado no agente salvo.'); return; }
    const message = runMessage.trim();
    if (!message || message.length > runInputLimit) { setRunError(`Informe uma mensagem de até ${runInputLimit} caracteres.`); return; }
    const requestKey = runRequestKey || (globalThis.crypto?.randomUUID?.() ?? `rumo-${Date.now()}`);
    setRunRequestKey(requestKey); setRunBusy(true); setRunError(''); setRunNotice(''); setRunResult(null);
    try {
      const result = await send<AgentRunResult>(`${apiBase}/${encodeURIComponent(saved.key)}/run`, 'POST', { trigger: runTrigger, requestKey, message });
      setRunResult(result); setRunNotice('Execução concluída.'); setRunMessage(''); setRunRequestKey('');
    } catch (cause) {
      const status = (cause as Error & { status?: number }).status;
      if (typeof status === 'number' && status < 500) setRunRequestKey('');
      setRunError((cause as Error).message);
    }
    finally { setRunBusy(false); }
  }

  return <div className="flex items-center gap-2">
    <label className="sr-only" htmlFor="operational-agent">Agente operacional</label>
    <select id="operational-agent" value={selectedAgent?.key || ''} onChange={event => onSelect(catalog?.agents.find(agent => agent.key === event.target.value && allowedKinds.includes(agent.kind)) || null)} disabled={!catalog} className="min-h-10 max-w-48 rounded-lg border border-[#dfe1e6] bg-white px-2 text-xs text-[#344563] disabled:opacity-60">
      <option value="">Modo padrão · {kindLabels[currentKind]}</option>
      {catalog?.agents.filter(agent => allowedKinds.includes(agent.kind) && (agent.enabled || agent.key === selectedKey)).map(agent => <option key={agent.key} value={agent.key}>{agent.name} · {kindLabels[agent.kind]}{agent.enabled ? '' : ' · inativo'}</option>)}
    </select>
    <button type="button" onClick={beginEdit} disabled={!catalog} aria-label="Configurar agentes" title="Configurar agentes" className="grid h-10 w-10 place-items-center rounded-lg border border-[#dfe1e6] text-[#344563] hover:bg-[#f7f8fa] disabled:opacity-60"><Settings2 size={17}/></button>
    {editing && <div role="dialog" aria-modal="true" aria-label="Configurar agente operacional" className="fixed inset-0 z-[120] flex items-center justify-center bg-[#091e42]/55 p-3" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setEditing(false); }}>
      <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-5 text-[#172b4d] shadow-2xl sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{creating ? 'Criar agente operacional' : selectedAgent ? `Configurar ${selectedAgent.name}` : 'Agentes operacionais'}</h2><button type="button" onClick={() => setEditing(false)} disabled={busy} aria-label="Fechar" className="rounded p-2 hover:bg-[#f1f2f4]"><X size={19}/></button></div>
        <div className="mb-5 flex flex-wrap gap-2"><button type="button" onClick={beginCreate} className="rounded-lg bg-[var(--orbit-brand)] px-3 py-2 text-xs font-semibold text-white">Novo agente</button>{catalog?.agents.filter(agent => allowedKinds.includes(agent.kind)).map(agent => <button key={agent.key} type="button" onClick={() => { setCreating(false); setDraft(structuredClone(agent)); setPermissionText(agent.permissions.join(', ')); setPhraseText(agent.output.requiredPhrases.join('\n')); setError(''); }} className={`rounded-lg border px-3 py-2 text-xs ${draft.key === agent.key && !creating ? 'border-[var(--orbit-brand)] bg-[#e9f2ff]' : 'border-[#dfe1e6]'}`}>{agent.name}</button>)}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold">Nome<input value={draft.name} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))} maxLength={100} className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>
          <label className="text-xs font-semibold">Chave<input value={draft.key} onChange={event => setDraft(current => ({ ...current, key: normalizedKey(event.target.value) }))} disabled={!creating} maxLength={64} placeholder="Gerada a partir do nome" pattern="[a-z][a-z0-9-]{1,63}" className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm disabled:bg-[#f1f2f4]"/></label>
          <label className="text-xs font-semibold">Tipo<select value={draft.kind} onChange={event => setKind(event.target.value as AgentKind)} disabled={!creating || generic} className="mt-1 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2 text-sm disabled:bg-[#f1f2f4]">{allowedKinds.map(kind => <option key={kind} value={kind}>{kindLabels[kind]}</option>)}</select></label>
          <label className="flex items-center gap-2 self-end rounded-lg border border-[#dfe1e6] px-3 py-2 text-sm"><input type="checkbox" checked={draft.enabled} onChange={event => setDraft(current => ({ ...current, enabled: event.target.checked }))}/> Agente ativo</label>
          <label className="text-xs font-semibold sm:col-span-2">Finalidade<textarea value={draft.purpose} onChange={event => setDraft(current => ({ ...current, purpose: event.target.value }))} rows={2} maxLength={400} className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>
          <label className="text-xs font-semibold sm:col-span-2">Instruções<textarea value={draft.instructions} onChange={event => setDraft(current => ({ ...current, instructions: event.target.value }))} rows={4} maxLength={4000} className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>
          <label className="text-xs font-semibold">Modelo<select value={draft.model || ''} onChange={event => setDraft(current => ({ ...current, model: event.target.value || null, effort: null }))} disabled={!catalog?.modelCatalogAvailable} className="mt-1 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2 text-sm disabled:bg-[#f1f2f4]"><option value="">Padrão da plataforma</option>{modelOptions.map(model => <option key={model.id} value={model.id}>{model.name} · {model.version}{model.isDefault ? ' · padrão' : ''}</option>)}</select>{!catalog?.modelCatalogAvailable && <span className="mt-1 block font-normal text-[#626f86]">Catálogo de modelos indisponível.</span>}</label>
          <label className="text-xs font-semibold">Esforço<select value={draft.effort || ''} onChange={event => setDraft(current => ({ ...current, effort: event.target.value || null }))} disabled={!draft.model || !catalog?.modelCatalogAvailable} className="mt-1 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2 text-sm disabled:bg-[#f1f2f4]"><option value="">Padrão do modelo{selectedModel ? ` · ${selectedModel.defaultReasoningEffort}` : ''}</option>{selectedModel?.reasoningEfforts.map(effort => <option key={effort} value={effort}>{effort}</option>)}</select></label>
          <label className="text-xs font-semibold">Mensagens de histórico<input type="number" min={0} max={generic ? 0 : 6} disabled={generic} value={generic ? 0 : draft.context.historyMessages} onChange={event => setDraft(current => ({ ...current, context: { ...current.context, historyMessages: Number(event.target.value) } }))} className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>
          <label className="text-xs font-semibold">Máximo de caracteres de entrada<input type="number" min={1} max={4000} value={draft.input.maxChars} onChange={event => setDraft(current => ({ ...current, input: { maxChars: Number(event.target.value) } }))} className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>
          <label className="text-xs font-semibold">Máximo de caracteres de saída<input type="number" min={1} max={24000} value={draft.output.maxChars} onChange={event => setDraft(current => ({ ...current, output: { ...current.output, maxChars: Number(event.target.value) } }))} className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>
          <label className="text-xs font-semibold sm:col-span-2">Permissões, separadas por vírgula<textarea value={permissionText} onChange={event => setPermissionText(event.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>
          <label className="text-xs font-semibold sm:col-span-2">Frases obrigatórias na resposta, uma por linha<textarea value={phraseText} onChange={event => setPhraseText(event.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>
        </div>
        <fieldset className="mt-5 rounded-lg border border-[#dfe1e6] p-3">
          <legend className="px-1 text-sm font-semibold">Orçamento de tokens · opcional</legend>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(draft.budget)} onChange={event => setDraft(current => ({ ...current, budget: event.target.checked ? emptyBudget() : undefined }))}/> Definir limites para este agente</label>
          {draft.budget && <div className="mt-3 grid gap-3 sm:grid-cols-2">{budgetFields.map(field => <label key={field.key} className="text-xs font-semibold">{field.label}<input type="number" min={field.min} max={field.max} step={1} value={draft.budget?.[field.key] ?? ''} onChange={event => setDraft(current => ({ ...current, budget: { ...(current.budget || emptyBudget()), [field.key]: event.target.value === '' ? null : Number(event.target.value) } }))} placeholder="Sem limite" className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>)}</div>}
          <p className="mt-3 text-xs leading-5 text-[#626f86]">Os três primeiros limites valem por etapa. Os limites da cadeia valem para o agente inicial e suas etapas; reserve espaço para a saída e para o contexto interno do provedor. Bytes estimados e tokens efetivos são medidas diferentes. O uso e a cobrança reais são registrados após a resposta do provedor.</p>
        </fieldset>
        {!generic && <fieldset className="mt-5 rounded-lg border border-[#dfe1e6] p-3"><legend className="px-1 text-sm font-semibold">Ferramentas do tipo {kindLabels[draft.kind]}</legend><label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.context.toolIds === null} onChange={event => setDraft(current => ({ ...current, context: { ...current.context, toolIds: event.target.checked ? null : [] } }))}/> Usar seleção padrão do agente</label><div className="grid gap-2 sm:grid-cols-2">{sameKindTools.map(tool => <label key={tool.id} className="flex items-start gap-2 text-xs"><input type="checkbox" disabled={draft.context.toolIds === null || (!draft.context.toolIds?.includes(tool.id) && (draft.context.toolIds?.length || 0) >= 50)} checked={draft.context.toolIds?.includes(tool.id) || false} onChange={event => setDraft(current => ({ ...current, context: { ...current.context, toolIds: event.target.checked ? [...(current.context.toolIds || []), tool.id] : (current.context.toolIds || []).filter(id => id !== tool.id) } }))}/><span>{tool.name}<span className="block text-[#626f86]">{tool.permissions.join(', ')}</span></span></label>)}</div>{!sameKindTools.length && <p className="text-xs text-[#626f86]">Nenhuma ferramenta disponível para este tipo.</p>}</fieldset>}
        <fieldset className="mt-5 rounded-lg border border-[#dfe1e6] p-3"><legend className="px-1 text-sm font-semibold">Gatilhos</legend><div className="flex flex-wrap gap-4">{triggers.map(trigger => <label key={trigger} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={draft.triggers.includes(trigger)} onChange={event => setDraft(current => ({ ...current, triggers: event.target.checked ? [...current.triggers, trigger] : current.triggers.filter(item => item !== trigger), eventTypes: trigger === 'event' && !event.target.checked ? [] : current.eventTypes }))}/>{triggerLabels[trigger]}</label>)}</div></fieldset>
        {!generic && draft.kind === 'general' && draft.triggers.includes('event') && <fieldset className="mt-5 rounded-lg border border-[#dfe1e6] p-3"><legend className="px-1 text-sm font-semibold">Eventos automáticos do Rumo</legend><div className="grid gap-2 sm:grid-cols-2">{catalog?.eventTypes?.map(eventType => <label key={eventType.id} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={draft.eventTypes?.includes(eventType.id) || false} onChange={event => setDraft(current => ({ ...current, eventTypes: event.target.checked ? [...(current.eventTypes || []), eventType.id] : (current.eventTypes || []).filter(id => id !== eventType.id) }))}/>{eventType.name}</label>)}</div><p className="mt-2 text-xs text-[#626f86]">Sem tipos selecionados, não há disparo automático. A execução manual com gatilho de evento continua disponível.</p>{!catalog?.eventTypes?.length && <p className="mt-1 text-xs text-[#626f86]">Nenhum tipo de evento disponível no catálogo.</p>}</fieldset>}
        <fieldset className="mt-5 rounded-lg border border-[#dfe1e6] p-3"><legend className="px-1 text-sm font-semibold">Cadeia linear · até 4 etapas do mesmo tipo</legend><div className="space-y-2">{draft.chain.map((key, index) => <div key={key} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{index + 1}. {catalog?.agents.find(agent => agent.key === key)?.name || key}</span><button type="button" onClick={() => moveChain(index, -1)} disabled={index === 0} className="rounded border px-2 py-1 disabled:opacity-40">↑</button><button type="button" onClick={() => moveChain(index, 1)} disabled={index === draft.chain.length - 1} className="rounded border px-2 py-1 disabled:opacity-40">↓</button><button type="button" onClick={() => setDraft(current => ({ ...current, chain: current.chain.filter(item => item !== key) }))} className="rounded border px-2 py-1">Remover</button></div>)}<label className="block text-xs">Adicionar agente<select value="" onChange={event => { if (event.target.value && draft.chain.length < 4) setDraft(current => ({ ...current, chain: [...current.chain, event.target.value] })); }} disabled={draft.chain.length >= 4} className="mt-1 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2 text-sm disabled:bg-[#f1f2f4]"><option value="">Selecione</option>{availableChain.filter(agent => !draft.chain.includes(agent.key)).map(agent => <option key={agent.key} value={agent.key}>{agent.name}</option>)}</select></label></div></fieldset>
        {!creating && catalog?.agents.some(agent => agent.key === draft.key) && <section className="mt-5 rounded-lg border border-[#dfe1e6] p-3">
          <h3 className="text-sm font-semibold">Executar agente salvo</h3>
          <p className="mt-1 text-xs text-[#626f86]">Use um gatilho autorizado pelo agente. Uma chave de solicitação é mantida caso seja necessário repetir uma tentativa que falhou.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold">Gatilho<select value={runTrigger} onChange={event => { setRunTrigger(event.target.value as AgentTrigger); setRunRequestKey(''); setRunResult(null); setRunNotice(''); }} className="mt-1 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2 text-sm">{generic && <option value="submission">Mensagem</option>}<option value="event">Evento</option><option value="operation">Operação</option></select></label>
            <label className="text-xs font-semibold sm:col-span-2">Mensagem<textarea value={runMessage} onChange={event => { setRunMessage(event.target.value); setRunRequestKey(''); setRunResult(null); setRunNotice(''); }} rows={2} maxLength={runInputLimit} className="mt-1 w-full rounded-lg border border-[#8590a2] px-3 py-2 text-sm"/></label>
          </div>
          {runError && <p role="alert" className="mt-2 text-xs text-[#ae2a19]">{runError}</p>}
          {runNotice && <p role="status" className="mt-2 text-xs text-[#216e4e]">{runNotice}</p>}
          {runResult && <div className="mt-3 rounded-lg bg-[#f7f8fa] p-3 text-sm"><p className="mb-2 text-xs font-semibold text-[#44546f]">Resultado · {runResult.completedSteps ?? 0} etapa(s) · execução {runResult.runId}</p><p className="whitespace-pre-wrap break-words">{runResult.output}</p>{runResult.budget && <p className="mt-3 text-xs text-[#44546f]">Orçamento: {runResult.budget.status} · {runResult.budget.providerCalls} chamada(s) · estimativa {runResult.budget.estimatedInput} entrada / {runResult.budget.estimatedOutput} saída</p>}{runResult.usage && <p className="mt-1 text-xs text-[#44546f]">Uso registrado pelo provedor: {runResult.usage.input ?? 'indisponível'} entrada / {runResult.usage.output ?? 'indisponível'} saída / {runResult.usage.cachedInput ?? 'indisponível'} entrada em cache. Dados efetivos podem diferir das estimativas.</p>}</div>}
          <button type="button" onClick={() => void runAgent()} disabled={runBusy || !draftSavedAgent?.enabled || !draftSavedAgent.triggers.includes(runTrigger)} className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--orbit-brand)] px-3 py-2 text-xs font-semibold text-[var(--orbit-brand)] disabled:opacity-50">{runBusy && <LoaderCircle size={14} className="animate-spin"/>}Executar {triggerLabels[runTrigger].toLowerCase()}</button>
        </section>}
        {!creating && draftSavedAgent && <section className="mt-5 rounded-lg border border-[#dfe1e6] p-3">
          <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Histórico de execuções</h3><button type="button" onClick={() => void loadHistory()} disabled={historyBusy} className="rounded border border-[#dfe1e6] px-3 py-1 text-xs">{historyBusy ? 'Consultando…' : 'Consultar histórico'}</button></div>
          {historyError && <p role="alert" className="mt-2 text-xs text-[#ae2a19]">{historyError}</p>}
          {history && <ul className="mt-2 space-y-2">{history.filter(run => run.agent_key === draft.key).map(run => <li key={run.id} className="rounded border border-[#dfe1e6] p-2 text-xs"><div className="flex items-center justify-between gap-2"><span>{triggerLabels[run.trigger]} · {runStatusLabels[run.status] ?? run.status} · {new Date(run.created_at).toLocaleString('pt-BR')}</span>{run.status === 'success' && <button type="button" disabled={historyBusy} onClick={() => void loadRun(run.id)} className="font-semibold text-[var(--orbit-brand)]">Ver resultado</button>}</div>{run.steps.map(step => <p key={step.position} className="mt-1 text-[#44546f]">Etapa {step.position} · {step.agentKey} · {runStatusLabels[step.status] ?? step.status}{step.usage?.budget?.status && ` · orçamento ${step.usage.budget.status}`}{step.usage?.status === 'observed' && ` · ${step.usage.input ?? '—'} entrada / ${step.usage.output ?? '—'} saída`}</p>)}</li>)}{!history.some(run => run.agent_key === draft.key) && <li className="text-xs text-[#626f86]">Nenhuma execução recente deste agente.</li>}</ul>}
          {historyResult && history?.some(run => run.id === historyResult.runId && run.agent_key === draft.key) && <div className="mt-3 rounded-lg bg-[#f7f8fa] p-3 text-sm"><p className="mb-2 text-xs font-semibold">Resultado da execução {historyResult.runId}</p><p className="whitespace-pre-wrap break-words">{historyResult.output}</p></div>}
        </section>}
        {error && <p role="alert" className="mt-4 rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
        <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setEditing(false)} disabled={busy} className="rounded-lg border border-[#dfe1e6] px-4 py-2 text-sm">Cancelar</button><button type="button" onClick={() => void save()} disabled={busy} className="flex items-center gap-2 rounded-lg bg-[var(--orbit-brand)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy && <LoaderCircle size={15} className="animate-spin"/>}Salvar agente</button></div>
      </div>
    </div>}
  </div>;
}
