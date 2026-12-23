import { PromptAssistantEngine, type PromptAssistantTool } from '../plugins/prompts/assistant-engine';
import { PromptSessionLifecycle, PromptSessionNotFoundError } from '../plugins/prompts/session-lifecycle';
import type { TextAssistance, ModelCatalogOption } from '../plugins/ai-port';
import type { AssistantHost, AssistantStore, AssistantTurn, OperationalEventJob } from '../ports/rumo-assistant';
import type {
  OperationalAgent,
  OperationalModel,
  OperationalStepResult,
  OperationalTool,
  OperationalTrigger,
  OperationalUsage,
} from '../ports/operational-agents';
import { OperationalStepError, type OperationalAgentUseCases } from './operational-agents';
import { operationalRules } from '../domain/operational-agents';
import {
  uuidPattern,
  namespace,
  domainEventTypes,
  kinds,
  type RumoAgentKind,
  defaults,
  promptAssistantActivityTitle,
  assistantInstruction,
} from '../domain/rumo-assistant';
const engine = new PromptAssistantEngine({
  maxTools: 3,
  maxHistoryMessages: 6,
  maxHistoryChars: 6000,
  maxOutputChars: 24000,
});
type AssistantProgressEvent = { type: 'status'; status: 'running' } | { type: 'delta'; text: string };
const belongsToKind = (item: PromptAssistantTool, kind: string) =>
  kind === 'nutrition'
    ? item.pluginId === 'rumo-nutrition'
    : kind === 'finance'
      ? item.pluginId === 'rumo-finance'
      : kind === 'general' && !['rumo-nutrition', 'rumo-finance'].includes(item.pluginId);
const toolKey = (item: PromptAssistantTool) => `${item.pluginId}.${item.tool.id}`;

export class AssistantUseCases {
  private readonly rules;
  constructor(
    private readonly store: AssistantStore,
    private readonly host: AssistantHost,
    private readonly operational?: Pick<
      OperationalAgentUseCases,
      'list' | 'save' | 'recentRuns' | 'runDetail' | 'execute'
    >,
  ) {
    this.rules = operationalRules(host.invalid);
  }
  private async authorizeKind(userId: string, kind: string) {
    if (kind === 'general') return;
    if ((kind !== 'nutrition' && kind !== 'finance') || !this.host.enabled('rumo-' + kind))
      return this.host.invalid('Módulo da conversa indisponível.', 403);
    await this.host.access.require(userId, 'plugin.rumo-' + kind + '.read');
  }
  private sessions(turn?: AssistantTurn) {
    return new PromptSessionLifecycle(this.store.sessions((user, kind) => this.authorizeKind(user, kind), turn));
  }
  private async assertSession(userId: string, write = false) {
    if (this.host.access.isProfileSimulation(userId))
      this.host.invalid('O assistente não consulta dados reais durante a simulação de perfil.', 403);
    if (!this.host.enabled('prompts') || !this.host.enabled('rumo-assistant'))
      this.host.invalid('Assistente indisponível nesta instância.', 409);
    if (!this.host.enabled('ai')) this.host.invalid('O plugin de IA está desativado.', 409);
    await this.host.access.require(userId, `plugin.rumo-assistant.${write ? 'write' : 'read'}`);
  }

  async conversations(userId: string) {
    await this.assertSession(userId);
    return this.sessions().list(userId);
  }

  async conversation(userId: string, id: string) {
    await this.assertSession(userId);
    if (!uuidPattern.test(id)) this.host.invalid('Conversa inválida.');
    const detail = await this.sessions().get(userId, id);
    if (!detail) this.host.invalid('Conversa não encontrada.', 404);
    return detail;
  }

  private async configuredAgents(userId: string) {
    return this.operational ? this.operational.list(userId, namespace, defaults) : defaults;
  }
  private async accessibleTools(userId: string, kind?: string) {
    const accessible: PromptAssistantTool[] = [];
    const candidates = this.host.discover().filter((item) => kind === undefined || belongsToKind(item, kind));
    if (!candidates.length) return accessible;
    const grants = new Set(await this.host.access.effective(userId));
    for (const item of candidates) {
      let allowed = true;
      for (const permission of item.tool.permissions) {
        const permitted = permission.startsWith('discovery_review.')
          ? await this.host.access.has(userId, permission)
          : grants.has('*') || grants.has(permission);
        if (!permitted) {
          allowed = false;
          break;
        }
      }
      if (allowed) accessible.push(item);
    }
    return accessible;
  }
  private async authorizeAgent(userId: string, agent: OperationalAgent) {
    await this.assertSession(userId, true);
    await this.authorizeKind(userId, agent.kind);
    if (!kinds.includes(agent.kind as RumoAgentKind)) this.host.invalid('Tipo de agente indisponível.', 409);
    for (const permission of agent.permissions) await this.host.access.require(userId, permission);
    if (agent.context.toolIds !== null) {
      const available = new Set((await this.accessibleTools(userId, agent.kind)).map(toolKey));
      if (agent.context.toolIds.some((key) => !available.has(key)))
        this.host.invalid('Uma ferramenta configurada não está disponível ou autorizada.', 409);
    }
  }
  private selectModel(agent: OperationalAgent, catalog: ModelCatalogOption[]): OperationalModel {
    return this.rules.selectOperationalModel(agent, catalog, { model: 'gpt-6-luna', effort: 'low' });
  }
  async agents(userId: string) {
    await this.assertSession(userId);
    const agents = await this.configuredAgents(userId),
      tools = [],
      accessible = await this.accessibleTools(userId);
    for (const kind of kinds)
      for (const item of accessible.filter((item) => belongsToKind(item, kind)))
        tools.push({ id: toolKey(item), name: item.tool.name, kind, permissions: item.tool.permissions });
    const catalog = await this.host.ai.models().catch(() => null);
    return {
      agents,
      tools,
      models: catalog ?? [],
      modelCatalogAvailable: catalog !== null,
      eventTypes: domainEventTypes,
    };
  }
  async saveAgent(userId: string, key: string, body: unknown) {
    await this.assertSession(userId, true);
    if (!this.operational) return this.host.invalid('Configuração de agentes indisponível.', 503);
    const agent = this.rules.validateOperationalAgent(body);
    if (agent.key !== key || !kinds.includes(agent.kind as RumoAgentKind))
      this.host.invalid('Identidade ou tipo de agente inválido.');
    if (
      agent.eventTypes?.length &&
      (agent.kind !== 'general' ||
        agent.eventTypes.some((type) => !domainEventTypes.some((event) => event.id === type)))
    )
      this.host.invalid('Evento de domínio incompatível com o tipo do agente.');
    await this.authorizeAgent(userId, agent);
    const configured = await this.configuredAgents(userId);
    if (
      agent.chain.some(
        (step) => !configured.some((item) => item.key === step && item.kind === agent.kind && !item.chain.length),
      )
    )
      this.host.invalid('A cadeia deve conter etapas existentes, do mesmo tipo e sem ramificações.');
    if (agent.model !== null || agent.effort !== null) this.selectModel(agent, await this.host.ai.models());
    return this.operational.save(userId, namespace, key, agent, defaults);
  }
  async agentRuns(userId: string) {
    await this.assertSession(userId);
    if (!this.operational) return [];
    return this.operational.recentRuns(userId, namespace);
  }
  private async authorizeReplay(userId: string, kind: string, tools: OperationalTool[]) {
    const available = new Set((await this.accessibleTools(userId, kind)).map(toolKey));
    if (tools.some((tool) => !available.has(`${tool.pluginId}.${tool.id}`)))
      this.host.invalid('A consulta anterior utilizou permissões que não estão disponíveis.', 403);
  }
  private async answerAgent(
    userId: string,
    agent: OperationalAgent,
    selection: OperationalModel,
    question: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>,
    previous: string | null,
    title: string,
    onDelta?: (text: string) => void,
    authorizeBudget?: (instruction: string) => Promise<void>,
  ): Promise<OperationalStepResult & { sessionUsage: { inputTokens: number | null; outputTokens: number | null } }> {
    const accessible = (await this.accessibleTools(userId, agent.kind)).filter(
      (item) => agent.context.toolIds === null || agent.context.toolIds.includes(toolKey(item)),
    );
    let providerCalled = false;
    const readUsage = () => this.host.usage(userId, title, providerCalled);
    try {
      const result = await engine.answer({
        userId,
        question,
        history: agent.context.historyMessages ? history.slice(-agent.context.historyMessages) : [],
        tools: accessible,
        ...(previous !== null ? { previousStage: previous } : {}),
        allowContextOnly: agent.kind === 'general' && (previous !== null || agent.context.toolIds?.length === 0),
        onDelta,
        services: this.host.services,
        authorize: async (item) => {
          if (!this.host.enabled(item.pluginId))
            this.host.invalid(`O módulo ${item.pluginId} foi desativado durante a consulta.`, 409);
          for (const permission of item.tool.permissions) await this.host.access.require(userId, permission);
        },
        complete: async (instruction, delta) => {
          const configured = assistantInstruction(agent, instruction);
          await authorizeBudget?.(configured);
          providerCalled = true;
          return this.host.ai.complete(
            configured,
            selection.model,
            selection.effort,
            {
              actorId: userId,
              kind: 'assistant',
              title,
              ...(agent.kind === 'nutrition' || agent.kind === 'finance' || agent.key !== agent.kind
                ? { sensitiveContent: true }
                : {}),
            },
            delta,
          );
        },
      });
      return { ...result, ...(await readUsage()) };
    } catch (error) {
      const usage = await readUsage()
        .then((result) => result.usage)
        .catch((): OperationalUsage => ({ status: 'unknown', input: null, output: null, cachedInput: null }));
      throw new OperationalStepError(error, usage);
    }
  }
  private async executeStandaloneAgent(
    userId: string,
    key: string,
    trigger: OperationalTrigger,
    requestKey: string,
    question: string,
    guard?: () => Promise<void>,
    currentAgents?: OperationalAgent[],
  ) {
    if (!this.operational) return this.host.invalid('Configuração de agentes indisponível.', 503);
    const agents = currentAgents ?? (await this.configuredAgents(userId)),
      chain = this.rules.resolveOperationalChain(agents, key, trigger);
    let catalog: ReturnType<TextAssistance['models']> | undefined;
    return this.operational.execute({
      ownerId: userId,
      namespace,
      key,
      trigger,
      requestKey,
      question,
      agents,
      selectModel: async (agent) => this.selectModel(agent, await (catalog ??= this.host.ai.models())),
      authorize: async (agent) => {
        await guard?.();
        await this.authorizeAgent(userId, agent);
      },
      authorizeReplay: (tools) => this.authorizeReplay(userId, chain[0].kind, tools),
      invoke: (agent, selection, previous, step, runId, authorizeBudget) =>
        this.answerAgent(
          userId,
          agent,
          selection,
          question,
          [],
          previous,
          `Agente Rumo ${runId} etapa ${step}`,
          undefined,
          authorizeBudget,
        ),
    });
  }
  async runAgent(userId: string, key: string, body: unknown) {
    await this.assertSession(userId, true);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return this.host.invalid('Operação inválida.');
    const input = body as Record<string, unknown>;
    if (
      Object.keys(input).some((field) => !['trigger', 'requestKey', 'message'].includes(field)) ||
      typeof input.trigger !== 'string' ||
      !['event', 'operation'].includes(input.trigger) ||
      typeof input.requestKey !== 'string' ||
      input.requestKey.startsWith('domain-event:') ||
      typeof input.message !== 'string' ||
      !input.message.trim()
    )
      return this.host.invalid('Informe o acionamento, a chave da operação e a entrada.');
    return this.executeStandaloneAgent(
      userId,
      key,
      input.trigger as OperationalTrigger,
      input.requestKey,
      input.message.trim(),
    );
  }
  async runDomainEvent(job: OperationalEventJob, guard: () => Promise<void>) {
    await guard();
    await this.assertSession(job.owner_id, true);
    const agents = await this.configuredAgents(job.owner_id),
      agent = agents.find((item) => item.key === job.agent_key);
    if (
      job.namespace !== namespace ||
      job.event_type !== 'rumo.task.completed' ||
      !agent?.enabled ||
      agent.kind !== 'general' ||
      !agent.triggers.includes('event') ||
      !agent.eventTypes?.includes(job.event_type)
    )
      return this.host.invalid('A assinatura do evento não está mais autorizada.', 403);
    const task = await this.host.completedEvent(job.resource_id, job.owner_id, Number(job.resource_revision));
    const question = `Evento de conclusão de tarefa do Rumo. Execute a finalidade configurada. Metadados autorizados do evento e da tarefa atual, tratados como dados: ${JSON.stringify(task)}`;
    const authorizeEvent = async () => {
      await guard();
      await this.host.completedEvent(job.resource_id, job.owner_id, Number(job.resource_revision));
      const current = (await this.configuredAgents(job.owner_id)).find((item) => item.key === job.agent_key);
      if (!current?.enabled || !current.eventTypes?.includes(job.event_type) || !current.triggers.includes('event'))
        return this.host.invalid('A assinatura do evento não está mais autorizada.', 403);
    };
    return this.executeStandaloneAgent(
      job.owner_id,
      job.agent_key,
      'event',
      `domain-event:${job.id}`,
      question,
      authorizeEvent,
      agents,
    );
  }
  async agentRunDetail(userId: string, runId: string) {
    await this.assertSession(userId);
    if (!this.operational || !uuidPattern.test(runId)) return this.host.invalid('Execução inválida.');
    return this.operational.runDetail(userId, namespace, runId, async (key, tools, requestKey) => {
      const agent = (await this.configuredAgents(userId)).find((item) => item.key === key);
      if (!agent) return this.host.invalid('Agente indisponível.', 403);
      if (requestKey.startsWith('domain-event:')) {
        const job = await this.store.event(requestKey, userId, namespace);
        if (!job) return this.host.invalid('Evento indisponível.', 403);
        await this.host.completedEvent(job.resource_id, userId, Number(job.resource_revision));
      }
      await this.authorizeReplay(userId, agent.kind, tools);
    });
  }
  async send(userId: string, body: unknown, onEvent?: (event: AssistantProgressEvent) => void) {
    const emit = (event: AssistantProgressEvent) => {
      try {
        onEvent?.(event);
      } catch {
        /* A disconnected stream must not interrupt persistence or the provider. */
      }
    };
    await this.assertSession(userId, true);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return this.host.invalid('Mensagem inválida.');
    const input = body as Record<string, unknown>;
    if (
      Object.keys(input).some((key) => !['conversationId', 'message', 'agentId', 'agentKey'].includes(key)) ||
      typeof input.message !== 'string' ||
      !input.message.trim() ||
      input.message.trim().length > 4000 ||
      (input.conversationId !== undefined &&
        input.conversationId !== null &&
        typeof input.conversationId !== 'string') ||
      (input.agentId !== undefined && !kinds.includes(input.agentId as RumoAgentKind)) ||
      (input.agentKey !== undefined &&
        (typeof input.agentKey !== 'string' || !/^[a-z][a-z0-9-]{1,63}$/.test(input.agentKey)))
    )
      return this.host.invalid('Envie uma mensagem válida e selecione um agente disponível.');
    let conversationId = typeof input.conversationId === 'string' ? input.conversationId : null;
    if (conversationId && !uuidPattern.test(conversationId)) return this.host.invalid('Conversa inválida.');
    const existing = conversationId ? await this.store.identity(conversationId, userId) : null;
    if (conversationId && !existing) return this.host.invalid('Conversa não encontrada.', 404);
    const kind = (input.agentId ?? existing?.agent_id ?? 'general') as RumoAgentKind;
    const agentKey = String(input.agentKey ?? existing?.agent_key ?? kind);
    if (existing && (existing.agent_id !== kind || (existing.agent_key ?? existing.agent_id) !== agentKey))
      return this.host.invalid(
        'Esta conversa pertence a outro agente. Inicie uma nova conversa para trocar de agente.',
        409,
      );
    if (!conversationId && kind !== 'general' && !(await this.store.supportsSpecializedAgent(kind)))
      return this.host.invalid('O schema do assistente ainda não habilita agentes especializados.', 409);
    await this.authorizeKind(userId, kind);
    const agents = await this.configuredAgents(userId),
      chain = this.rules.resolveOperationalChain(agents, agentKey, 'submission');
    if (chain[0].kind !== kind) return this.host.invalid('O agente selecionado não pertence ao tipo da conversa.', 409);
    const question = input.message.trim();
    if (chain.some((agent) => question.length > agent.input.maxChars))
      return this.host.invalid('A entrada excede os limites do agente.');
    const catalog = await this.host.ai.models(),
      assistantModel = this.selectModel(chain[chain.length - 1], catalog);
    let createdConversation = false;
    if (!conversationId) {
      const title =
        kind === 'nutrition' ? 'Conversa de nutrição' : kind === 'finance' ? 'Conversa financeira' : 'Nova conversa';
      const created = await this.store.create(userId, title, kind, agentKey, !!this.operational);
      if (!created?.id) throw new Error('Não foi possível criar a conversa.');
      conversationId = created.id;
      createdConversation = true;
    }
    const sessions = this.sessions({ ownerId: userId, conversationId, kind, agentKey });
    let turn: Awaited<ReturnType<PromptSessionLifecycle['begin']>>;
    try {
      turn = await sessions.begin({
        ownerId: userId,
        conversationId,
        message: question,
        model: assistantModel.model,
        effort: assistantModel.effort,
        historyLimit: Math.max(...chain.map((agent) => agent.context.historyMessages)),
      });
    } catch (error) {
      if (createdConversation) await this.store.remove(conversationId, userId);
      if (error instanceof PromptSessionNotFoundError) return this.host.invalid('Conversa não encontrada.', 404);
      throw error;
    }
    const conversation = turn.conversationId,
      userMessage = turn.userMessage,
      assistantMessage = turn.assistantMessage;
    emit({ type: 'status', status: 'running' });
    try {
      const title = promptAssistantActivityTitle(conversation, assistantMessage.id);
      let output: string, tools: OperationalTool[], usage: { inputTokens: number | null; outputTokens: number | null };
      if (this.operational) {
        const result = await this.operational.execute({
          ownerId: userId,
          namespace,
          key: agentKey,
          trigger: 'submission',
          requestKey: assistantMessage.id,
          question,
          agents,
          selectModel: (agent) => this.selectModel(agent, catalog),
          authorize: (agent) => this.authorizeAgent(userId, agent),
          authorizeReplay: (tools) => this.authorizeReplay(userId, kind, tools),
          invoke: (agent, selection, previous, step, _runId, authorizeBudget) =>
            this.answerAgent(
              userId,
              agent,
              selection,
              question,
              turn.history,
              previous,
              chain.length === 1 ? title : `${title} etapa ${step}`,
              step === chain.length ? (text) => emit({ type: 'delta', text }) : undefined,
              authorizeBudget,
            ),
        });
        output = result.output;
        tools = result.tools;
        usage = { inputTokens: result.usage.input, outputTokens: result.usage.output };
      } else {
        const result = await this.answerAgent(
          userId,
          chain[0],
          assistantModel,
          question,
          turn.history,
          null,
          title,
          (text) => emit({ type: 'delta', text }),
        );
        output = result.output;
        tools = result.tools;
        usage = result.sessionUsage;
      }
      await sessions.succeed({
        ownerId: userId,
        conversationId: conversation,
        messageId: assistantMessage.id,
        content: output,
        tools,
        usage,
      });
      return {
        conversation_id: conversation,
        user_message: { id: userMessage?.id, role: 'user', content: question, created_at: userMessage?.created_at },
        assistant_message: {
          id: assistantMessage?.id,
          role: 'assistant',
          status: 'success',
          content: output,
          model: assistantModel.model,
          effort: assistantModel.effort,
          tools,
          provider_input_tokens: usage.inputTokens,
          provider_output_tokens: usage.outputTokens,
        },
      };
    } catch (error) {
      if (error instanceof PromptSessionNotFoundError) return this.host.invalid('Conversa não encontrada.', 404);
      const message = this.host.failure(error instanceof OperationalStepError ? error.original : error);
      await sessions.fail({
        ownerId: userId,
        conversationId: conversation,
        messageId: assistantMessage.id,
        content: message,
      });
      return {
        conversation_id: conversation,
        user_message: { id: userMessage?.id, role: 'user', content: question, created_at: userMessage?.created_at },
        assistant_message: {
          id: assistantMessage?.id,
          role: 'assistant',
          status: 'error',
          content: message.slice(0, 1000),
          model: assistantModel.model,
          effort: assistantModel.effort,
          tools: [],
        },
      };
    }
  }
}
