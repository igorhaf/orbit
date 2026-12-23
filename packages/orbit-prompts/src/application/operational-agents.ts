import { randomUUID } from 'node:crypto';
import { hashContextText, hashContextValue } from '../execution/context-manifest';
import type { BudgetMeasurementAttempt, TokenBudgetPlan } from '../execution/token-budget';
import type {
  AgentStore,
  AgentHost,
  OperationalAgent,
  OperationalBudgetReceipt,
  OperationalTrigger,
  OperationalRunResult,
  OperationalStepResult,
  OperationalUsage,
  OperationalModel,
  OperationalTool,
} from '../ports/operational-agents';
import {
  operationalRules,
  operationalBudgetPlan,
  operationalObservation,
  finalizeOperationalBudget,
  safeUsage,
} from '../domain/operational-agents';
export class OperationalStepError extends Error {
  constructor(
    readonly original: unknown,
    readonly usage: OperationalUsage,
    readonly tools: OperationalTool[] = [],
  ) {
    super('Etapa operacional falhou.');
  }
}
function configurationId(ownerId: string, key: string) {
  return `${ownerId}:${key}`;
}

export class OperationalAgentUseCases {
  private readonly rules;
  constructor(
    private store: AgentStore,
    private host: AgentHost,
  ) {
    this.rules = operationalRules(host.invalid);
  }
  recoverInterrupted() {
    return this.store.recoverInterrupted();
  }
  async list(ownerId: string, namespace: string, defaults: readonly OperationalAgent[]): Promise<OperationalAgent[]> {
    const rows = await this.store.list(ownerId, namespace);
    const result = new Map(defaults.map((agent) => [agent.key, this.rules.validateOperationalAgent(agent)]));
    for (const row of rows) {
      const configured = this.rules.validateOperationalAgent(
        this.host.open(row.configuration, namespace, 'agent-configuration', configurationId(ownerId, row.agent_key)),
      );
      if (
        configured.key !== row.agent_key ||
        (result.has(row.agent_key) && result.get(row.agent_key)?.kind !== configured.kind)
      )
        return this.host.invalid('Configuração incompatível com o agente do produto.', 409);
      result.set(configured.key, configured);
    }
    return [...result.values()];
  }
  async save(
    ownerId: string,
    namespace: string,
    key: string,
    value: unknown,
    defaults: readonly OperationalAgent[],
  ): Promise<OperationalAgent> {
    const agent = this.rules.validateOperationalAgent(value);
    const existing = defaults.find((item) => item.key === key);
    if (key !== agent.key || (existing && existing.kind !== agent.kind))
      return this.host.invalid('A identidade do agente não pode ser alterada.');

    const encrypted = this.host.seal(agent, namespace, 'agent-configuration', configurationId(ownerId, key));
    if (!(await this.store.save(ownerId, namespace, key, agent, encrypted)))
      return this.host.invalid('O tipo de um agente existente não pode ser alterado.', 409);
    return agent;
  }
  recentRuns(ownerId: string, namespace: string) {
    return this.store.recentRuns(ownerId, namespace);
  }
  async runDetail(
    ownerId: string,
    namespace: string,
    runId: string,
    authorizeReplay: (agentKey: string, tools: OperationalTool[], requestKey: string) => Promise<void>,
  ) {
    const row = await this.store.detail(ownerId, namespace, runId);
    if (!row) return this.host.invalid('Execução não encontrada.', 404);
    const result =
      row.status === 'success' && row.result
        ? this.host.open<OperationalRunResult>(row.result, namespace, 'agent-run-result', row.id)
        : null;
    if (result) await authorizeReplay(row.agent_key, result.tools, row.request_key);
    return { runId: row.id, status: row.status, result };
  }
  async execute(input: {
    ownerId: string;
    namespace: string;
    key: string;
    trigger: OperationalTrigger;
    requestKey: string;
    question: string;
    agents: readonly OperationalAgent[];
    selectModel: (agent: OperationalAgent) => OperationalModel | Promise<OperationalModel>;
    authorize: (agent: OperationalAgent) => Promise<void>;
    authorizeReplay: (tools: OperationalTool[]) => Promise<void>;
    invoke: (
      agent: OperationalAgent,
      selection: OperationalModel,
      previous: string | null,
      step: number,
      runId: string,
      authorizeBudget: (instruction: string) => Promise<void>,
    ) => Promise<OperationalStepResult>;
  }): Promise<OperationalRunResult> {
    const { ownerId, namespace, key, trigger, question } = input;
    const chain = this.rules.resolveOperationalChain(input.agents, key, trigger);
    if (
      typeof input.requestKey !== 'string' ||
      !input.requestKey.trim() ||
      input.requestKey.length > 160 ||
      input.requestKey.includes('\0')
    )
      return this.host.invalid('Identificador da execução inválido.');
    if (!question.trim() || chain.some((agent) => question.length > agent.input.maxChars))
      return this.host.invalid('A entrada excede os limites do agente.');
    for (const agent of chain) await input.authorize(agent);

    const questionHash = hashContextText(question),
      inputHash = hashContextValue({ key, trigger, questionHash }),
      id = randomUUID();
    const lookup = () => this.store.lookup(ownerId, namespace, input.requestKey);
    const replay = async (previous: Awaited<ReturnType<typeof lookup>>) => {
      if (!previous || previous.input_hash !== inputHash)
        return this.host.invalid('A chave de execução pertence a outra entrada.', 409);
      if (previous.status === 'success' && previous.result) {
        const result = this.host.open<OperationalRunResult>(
          previous.result,
          namespace,
          'agent-run-result',
          previous.id,
        );
        await input.authorizeReplay(result.tools);
        return result;
      }
      return this.host.invalid('A solicitação já possui uma execução registrada.', 409);
    };
    const existing = await lookup();
    if (existing) return replay(existing);
    const selections = await Promise.all(chain.map((agent) => input.selectModel(agent)));

    const created = await this.store.create(id, ownerId, namespace, key, trigger, input.requestKey, inputHash);
    if (!created) return replay(await lookup());
    let leaseLost = false,
      renewal: Promise<void> | undefined;
    const renew = () => {
      if (leaseLost) return Promise.resolve();

      return (renewal ??= (async () => {
        try {
          if (!(await this.store.renew(id))) leaseLost = true;
        } catch {
          leaseLost = true;
        } finally {
          renewal = undefined;
        }
      })());
    };
    const requireActive = (updated: boolean) => {
      if (!updated || leaseLost)
        return this.host.invalid('A execução operacional perdeu sua autorização de continuidade.', 409);
    };
    const heartbeat = setInterval(() => void renew(), 15000);
    heartbeat.unref();
    let previous: string | null = null,
      completedSteps = 0;
    const attempts: BudgetMeasurementAttempt[] = [];
    const usedTools = new Map<string, OperationalTool>(),
      usage = { knownInput: 0, knownOutput: 0, knownCachedInput: 0, measuredSteps: 0, steps: chain.length };
    try {
      for (const [index, agent] of chain.entries()) {
        const step = index + 1,
          selection = selections[index],
          stepId = randomUUID();
        requireActive(true);
        await input.authorize(agent);
        if (previous !== null && question.length + previous.length > agent.input.maxChars)
          return this.host.invalid('A entrada da etapa excede o limite configurado do agente.', 409);
        const snapshot = { agent, selection };

        const encrypted = this.host.seal(snapshot, namespace, 'agent-step-snapshot', stepId);
        requireActive(
          await this.store.start(
            stepId,
            id,
            step,
            agent.key,
            hashContextValue(snapshot),
            encrypted,
            hashContextValue({ questionHash, previousHash: previous === null ? null : hashContextText(previous) }),
            selection,
          ),
        );
        let result: OperationalStepResult | undefined;
        const stage: { budget?: OperationalBudgetReceipt; claimed?: boolean } = {};
        const authorizeBudget = async (instruction: string) => {
          if (stage.claimed) return this.host.invalid('A etapa já possui autorização de orçamento.', 409);
          stage.claimed = true;
          requireActive(true);
          await input.authorize(agent);
          const receipt = operationalBudgetPlan(agent, chain[0], instruction, attempts);
          requireActive(await this.store.budget(stepId, id, receipt));
          stage.budget = receipt;
          if (!stage.budget.plan)
            return this.host.invalid('O orçamento estimado do agente ou da cadeia exige intervenção.', 409);
        };
        try {
          result = await input.invoke(agent, selection, previous, step, id, authorizeBudget);
          const observed = safeUsage(result.usage);
          if (observed.status !== 'not_used' && !stage.budget?.plan)
            return this.host.invalid('Consumo de IA sem plano autorizado.', 409);
          if (stage.budget) {
            stage.budget = finalizeOperationalBudget(stage.budget, observed);
            if (stage.budget.status === 'exceeded' || stage.budget.status === 'unverified')
              return this.host.invalid('O consumo observado do agente ou da cadeia exige intervenção.', 409);
            if (stage.budget.plan) {
              const measurement = operationalObservation(observed);
              attempts.push({
                id: stepId,
                plan: stage.budget.plan,
                observed: measurement,
                complete: measurement !== null,
              });
            }
          }
          this.rules.validateOperationalOutput(agent, result.output);

          requireActive(
            await this.store.finishStep(
              stepId,
              id,
              'success',
              hashContextText(result.output),
              result.tools,
              observed,
              stage.budget,
            ),
          );
          if (observed.status !== 'unknown') {
            usage.knownInput += observed.input!;
            usage.knownOutput += observed.output!;
            usage.knownCachedInput += observed.cachedInput!;
            usage.measuredSteps++;
          }
          for (const tool of result.tools) usedTools.set(`${tool.pluginId}.${tool.id}`, tool);
          previous = result.output;
          completedSteps++;
        } catch (error) {
          const observed = result
            ? safeUsage(result.usage)
            : error instanceof OperationalStepError
              ? safeUsage(error.usage)
              : stage.budget?.status === 'blocked'
                ? { status: 'not_used' as const, input: 0, output: 0, cachedInput: 0 }
                : { status: 'unknown' as const, input: null, output: null, cachedInput: null };
          if (stage.budget?.plan) stage.budget = finalizeOperationalBudget(stage.budget, observed);

          await this.store.finishStep(
            stepId,
            id,
            'error',
            result ? hashContextText(result.output) : null,
            result?.tools ?? (error instanceof OperationalStepError ? error.tools : []),
            observed,
            stage.budget,
          );
          throw error instanceof OperationalStepError ? error.original : error;
        }
      }
      const complete = usage.measuredSteps === usage.steps,
        selection = selections[selections.length - 1];
      const plans = attempts.map((row) => row.plan as TokenBudgetPlan);
      const hasActualLimit = plans.some(
        (plan) =>
          plan.limits.input !== null ||
          plan.limits.output !== null ||
          plan.limits.total !== null ||
          plan.revision?.maxActual != null,
      );
      const hasEstimatedLimit = plans.some(
        (plan) => plan.limits.attempts !== null || plan.revision?.maxEstimated != null,
      );
      const budget = {
        providerCalls: attempts.length,
        estimatedInput: plans.reduce((total, plan) => total + plan.inputEstimate, 0),
        estimatedOutput: plans.reduce((total, plan) => total + plan.outputReserve, 0),
        status:
          attempts.length === 0
            ? 'not_applicable'
            : hasActualLimit
              ? 'within_limit'
              : hasEstimatedLimit
                ? 'estimated_limit'
                : 'unlimited',
      };
      const result: OperationalRunResult = {
        runId: id,
        output: previous!,
        model: selection.model,
        effort: selection.effort,
        tools: [...usedTools.values()],
        usage: {
          ...usage,
          input: complete ? usage.knownInput : null,
          output: complete ? usage.knownOutput : null,
          cachedInput: complete ? usage.knownCachedInput : null,
        },
        completedSteps,
        budget,
      };

      requireActive(true);
      const encrypted = this.host.seal(result, namespace, 'agent-run-result', id);
      if (!(await this.store.finish(id, encrypted)))
        return this.host.invalid('A execução operacional deixou de estar ativa.', 409);
      return result;
    } catch (error) {
      await this.store.fail(id);
      throw error;
    } finally {
      clearInterval(heartbeat);
    }
  }
}
