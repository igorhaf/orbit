import type { ModelCatalogOption } from '../execution/model-router';
import type {
  AgentFailure,
  OperationalBudgetPolicy,
  OperationalTrigger,
  OperationalAgent,
  OperationalModel,
  OperationalUsage,
  OperationalBudgetReceipt,
} from '../ports/operational-agents';
import {
  evaluateTokenBudget,
  measuredBudgetHistory,
  planTokenBudget,
  type BudgetMeasurementAttempt,
  type UsageCounts,
} from '../execution/token-budget';
const slug = /^[a-z][a-z0-9-]{1,63}$/;
const permission = /^[a-z][a-z0-9_.-]{1,159}$/;
const toolId = /^[a-z][a-z0-9_.-]{1,159}$/;
const modelId = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/;
const effortId = /^[a-z][a-z0-9_-]{0,39}$/;
const triggers: OperationalTrigger[] = ['submission', 'event', 'operation'];

export function operationalRules(invalid: AgentFailure) {
  function record(value: unknown, keys: string[]): Record<string, unknown> {
    if (
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      Object.keys(value).some((key) => !keys.includes(key))
    )
      return invalid('Configuração do agente inválida.');
    return value as Record<string, unknown>;
  }
  function stringValue(value: unknown, max: number, label: string, empty = false): string {
    if (typeof value !== 'string' || value.length > max || (!empty && !value.trim()))
      return invalid(`${label} inválido.`);
    return value.trim();
  }
  function match(value: unknown, pattern: RegExp, label: string): string {
    if (typeof value !== 'string' || !pattern.test(value)) return invalid(`${label} inválido.`);
    return value;
  }
  function numberValue(value: unknown, min: number, max: number, label: string): number {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max)
      return invalid(`${label} inválido.`);
    return value;
  }
  function stringList(value: unknown, max: number, validate: (value: unknown) => string): string[] {
    if (!Array.isArray(value) || value.length > max) return invalid('Lista do agente inválida.');
    const parsed = value.map(validate);
    if (new Set(parsed).size !== parsed.length) return invalid('A configuração contém itens duplicados.');
    return parsed;
  }
  function validateOperationalBudget(value: unknown): OperationalBudgetPolicy | undefined {
    if (value === undefined || value === null) return undefined;
    const p = record(value, [
      'maxInput',
      'maxOutput',
      'maxTotal',
      'maxChainTotal',
      'maxChainEstimatedTotal',
      'maxProviderCalls',
      'outputReserve',
      'providerReserve',
    ]);
    const limit = (key: string, min = 1, max = 100_000_000) =>
      p[key] == null ? null : numberValue(p[key], min, max, 'Limite de orçamento');
    return {
      maxInput: limit('maxInput'),
      maxOutput: limit('maxOutput'),
      maxTotal: limit('maxTotal'),
      maxChainTotal: limit('maxChainTotal'),
      maxChainEstimatedTotal: limit('maxChainEstimatedTotal'),
      maxProviderCalls: limit('maxProviderCalls', 1, 5),
      outputReserve: limit('outputReserve', 0),
      providerReserve: limit('providerReserve', 0),
    };
  }
  function validateOperationalAgent(value: unknown): OperationalAgent {
    const r = record(value, [
      'key',
      'kind',
      'name',
      'purpose',
      'instructions',
      'enabled',
      'context',
      'input',
      'output',
      'model',
      'effort',
      'permissions',
      'chain',
      'triggers',
      'budget',
      'eventTypes',
    ]);
    const key = match(r.key, slug, 'Identificador'),
      kind = match(r.kind, slug, 'Tipo de agente');
    const context = record(r.context, ['historyMessages', 'toolIds']),
      input = record(r.input, ['maxChars']),
      output = record(r.output, ['maxChars', 'requiredPhrases']);
    if (typeof r.enabled !== 'boolean') return invalid('Estado do agente inválido.');
    const chain = stringList(r.chain, 4, (value) => match(value, slug, 'Etapa'));
    if (chain.includes(key)) return invalid('A cadeia não pode conter o próprio agente.');
    const enabledTriggers = stringList(r.triggers, 3, (value) => {
      if (!triggers.includes(value as OperationalTrigger)) return invalid('Acionamento inválido.');
      return value as OperationalTrigger;
    }) as OperationalTrigger[];
    if (!enabledTriggers.length) return invalid('Selecione um acionamento autorizado.');
    const budget = validateOperationalBudget(r.budget),
      eventTypes =
        r.eventTypes === undefined
          ? undefined
          : stringList(r.eventTypes, 20, (value) => match(value, permission, 'Evento de domínio'));
    if (eventTypes?.length && !enabledTriggers.includes('event'))
      return invalid('Habilite o acionamento por evento para selecionar eventos de domínio.');
    return {
      key,
      kind,
      name: stringValue(r.name, 100, 'Nome'),
      purpose: stringValue(r.purpose, 400, 'Finalidade'),
      instructions: stringValue(r.instructions, 4000, 'Instruções', true),
      enabled: r.enabled,
      context: {
        historyMessages: numberValue(context.historyMessages, 0, 6, 'Histórico'),
        toolIds:
          context.toolIds === null
            ? null
            : stringList(context.toolIds, 50, (value) => match(value, toolId, 'Ferramenta')),
      },
      input: { maxChars: numberValue(input.maxChars, 1, 4000, 'Entrada') },
      output: {
        maxChars: numberValue(output.maxChars, 1, 24000, 'Saída'),
        requiredPhrases: stringList(output.requiredPhrases, 10, (value) => stringValue(value, 120, 'Critério')),
      },
      model: r.model === null ? null : match(r.model, modelId, 'Modelo'),
      effort: r.effort === null ? null : match(r.effort, effortId, 'Esforço'),
      permissions: stringList(r.permissions, 30, (value) => match(value, permission, 'Permissão')),
      chain,
      triggers: enabledTriggers,
      ...(budget ? { budget } : {}),
      ...(eventTypes ? { eventTypes } : {}),
    };
  }
  function resolveOperationalChain(
    agents: readonly OperationalAgent[],
    key: string,
    trigger: OperationalTrigger,
  ): OperationalAgent[] {
    const indexed = new Map<string, OperationalAgent>();
    for (const item of agents) if (!indexed.has(item.key)) indexed.set(item.key, item);
    const first = indexed.get(key);
    if (!first?.enabled || !first.triggers.includes(trigger))
      return invalid('Agente ou acionamento indisponível.', 409);
    const following = first.chain.map((id) => {
      const agent = indexed.get(id);
      if (!agent?.enabled || agent.kind !== first.kind || agent.chain.length)
        return invalid(`Etapa ${id} indisponível ou incompatível com uma cadeia linear.`, 409);
      return agent;
    });
    return [first, ...following].map((agent) => structuredClone(agent));
  }
  function validateOperationalOutput(agent: OperationalAgent, value: string) {
    const normalized = agent.output.requiredPhrases.length ? value.toLocaleLowerCase('pt-BR') : '';
    if (
      !value.trim() ||
      value.length > agent.output.maxChars ||
      agent.output.requiredPhrases.some((phrase) => !normalized.includes(phrase.toLocaleLowerCase('pt-BR')))
    )
      return invalid('A saída não atende aos critérios de validação do agente.', 409);
  }
  function selectOperationalModel(
    agent: Pick<OperationalAgent, 'model' | 'effort'>,
    catalog: readonly ModelCatalogOption[],
    preference: { model?: string; effort?: string } = {},
  ): OperationalModel {
    const available = catalog.filter((model) => model.reasoningEfforts.length > 0);
    const selected =
      agent.model !== null
        ? available.find((model) => model.id === agent.model)
        : (available.find((model) => model.id === preference.model) ??
          available.find((model) => model.isDefault) ??
          available[0]);
    if (!selected) return invalid('O modelo configurado não consta no catálogo utilizável.', 409);
    const effort =
      agent.effort ??
      (preference.effort && selected.reasoningEfforts.includes(preference.effort)
        ? preference.effort
        : selected.defaultReasoningEffort);
    if (!selected.reasoningEfforts.includes(effort))
      return invalid('O esforço configurado não é compatível com o modelo disponível.', 409);
    return { model: selected.id, effort };
  }
  return {
    validateOperationalBudget,
    validateOperationalAgent,
    resolveOperationalChain,
    validateOperationalOutput,
    selectOperationalModel,
  };
}
function observedInteger(value: unknown): number | null {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return typeof number === 'number' && Number.isSafeInteger(number) && number >= 0 ? number : null;
}

export function providerUsage(
  providerCalled: boolean,
  row?: {
    provider_input_tokens: number | null;
    provider_output_tokens: number | null;
    provider_cached_input_tokens: number | null;
  } | null,
) {
  if (!providerCalled)
    return {
      usage: { status: 'not_used', input: 0, output: 0, cachedInput: 0 } as OperationalUsage,
      sessionUsage: { inputTokens: null, outputTokens: null },
    };
  const input = observedInteger(row?.provider_input_tokens),
    output = observedInteger(row?.provider_output_tokens),
    cachedInput = observedInteger(row?.provider_cached_input_tokens);
  const usage: OperationalUsage =
    input !== null && output !== null && cachedInput !== null && cachedInput <= input
      ? { status: 'observed', input, output, cachedInput }
      : { status: 'unknown', input: null, output: null, cachedInput: null };
  return {
    usage,
    sessionUsage: { inputTokens: providerCalled ? input : null, outputTokens: providerCalled ? output : null },
  };
}
export function safeUsage(usage: OperationalUsage): OperationalUsage {
  if (usage.status === 'not_used') return { status: 'not_used', input: 0, output: 0, cachedInput: 0 };
  const valid = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
  if (
    usage.status === 'observed' &&
    valid(usage.input) &&
    valid(usage.output) &&
    valid(usage.cachedInput) &&
    usage.cachedInput <= usage.input
  )
    return usage;
  return { status: 'unknown', input: null, output: null, cachedInput: null };
}

/** Estimate only the actual envelope sent to the provider, plus an explicit
 * host-internal reservation. The provider's later measurement is authoritative. */
export function operationalBudgetPlan(
  agent: OperationalAgent,
  root: OperationalAgent,
  instruction: string,
  previous: BudgetMeasurementAttempt[],
): OperationalBudgetReceipt {
  const inputBytes = Buffer.byteLength(instruction, 'utf8'),
    providerReserve = agent.budget?.providerReserve ?? 0,
    outputReserve = agent.budget?.outputReserve ?? agent.output.maxChars * 4;
  const base = { estimator: 'utf8-bytes-upper-bound/1' as const, inputBytes, providerReserve, outputReserve };
  try {
    const plan = planTokenBudget(
      {
        max_input: agent.budget?.maxInput,
        max_output: agent.budget?.maxOutput,
        max_total: agent.budget?.maxTotal,
        max_attempts: root.budget?.maxProviderCalls,
        max_revision_total: root.budget?.maxChainTotal,
        max_revision_estimated_total: root.budget?.maxChainEstimatedTotal,
      },
      inputBytes + providerReserve,
      outputReserve,
      measuredBudgetHistory(previous),
      'operational-agent',
    );
    return { ...base, status: 'estimated', plan };
  } catch {
    return { ...base, status: 'blocked', plan: null, reason: 'estimate_or_accumulation' };
  }
}
export function operationalObservation(usage: OperationalUsage): UsageCounts | null {
  if (usage.status === 'unknown') return null;
  const input = usage.input!,
    output = usage.output!,
    cachedInput = usage.cachedInput!;
  return Number.isSafeInteger(input + output) ? { input, output, cachedInput, total: input + output } : null;
}
export function finalizeOperationalBudget(
  receipt: OperationalBudgetReceipt,
  usage: OperationalUsage,
): OperationalBudgetReceipt {
  if (!receipt.plan) return receipt;
  const observed = operationalObservation(safeUsage(usage)),
    assessment = evaluateTokenBudget(receipt.plan, observed, observed ? 'observed' : 'unknown');
  return {
    ...receipt,
    status: assessment.budgetStatus,
    ...(assessment.revisionObserved ? { chainObserved: assessment.revisionObserved } : {}),
  };
}
