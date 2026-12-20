import { CardPromptRunRepository, persistCardPromptProgress } from './card-prompt-run-repository';
import { relative as relativeContextPath, resolve } from 'node:path';
import type { DatabasePort } from '../../database-port';
import type { ContextCompilerPolicy } from '../../execution/context-compiler';
import { hashContextText, type ContextManifestIdentity, type ContextManifestRepository, type StoredContextManifest } from '../../execution/context-manifest';
import { manifestForExecution, verifyRunContext, finalRunContext, type ContextPreparedMaterial } from '../../execution/context-runtime';
import { contextTechnicalState } from '../../execution/context-technical-state';
import { openContextBridge, type ContextBridgeHostPolicy } from '../../execution/context-bridge-host';
import { captureExecutionDiscoveries } from '../../execution/discovery-journal-host';
import { withIsolatedCheckout, type IsolatedCheckoutRequest } from '../../execution/isolated-checkout';
import { withIsolatedExecution } from '../../execution/isolated-execution-policy';
import { withWorkspaceWriteLease, type WorkspaceWriteLease } from '../../execution/workspace-coordinator';
import { redact, redactFileChanges } from '../../execution/security';
import { extractPromptQuestion } from '../../prompt-question';
import { extractPromptSummary } from '../../prompt-result';
import type { ProjectRegistry } from '../../execution/project-registry';
import type { PluginRegistry } from '../../execution/registries';
import type { PromptExecutor, PromptExecution, PromptImage, PromptActivity, PromptFileChange, PromptUsageTracking } from '../ai-port';
import type { FeaturesService } from '../../features';
import type { OrbitEvents } from '../../orbit-events';

type CardDemand = { id: string; title: string; description: string; card_revision: number; workspace_id?: string; ai_execution_mode: 'planning' | 'bypass' | 'question' };
type PromptImpact = NonNullable<ReturnType<typeof extractPromptSummary>['impact']>;
export type CardPromptExecutionHost = {
  db: DatabasePort;
  workerId: string;
  codex: PromptExecutor;
  events: Pick<OrbitEvents, 'promptProgress' | 'commentChanged'>;
  features: Pick<FeaturesService, 'cardBoard' | 'record' | 'notify'>;
  projectRegistry?: ProjectRegistry;
  pluginRegistry?: PluginRegistry;
  readCard: () => Promise<{ card: CardDemand }>;
  queuePaused: () => Promise<boolean>;
  quota: () => Promise<unknown>;
  localPath: (path: unknown) => Promise<string>;
  errorMessage: (error: unknown) => string;
  assertCardActive?: () => Promise<void>;
  suggestImpact?: (impact: PromptImpact) => Promise<unknown>;
};
export type CardPromptExecutionInput = {
  host: CardPromptExecutionHost;
  runId: string;
  userId: string;
  boardId: string;
  card: CardDemand;
  projectId: string;
  projectName: string;
  localPath: string;
  model: string;
  effort: string;
  multipleAgents: boolean;
  initialQuestion: boolean;
  questionMode: boolean;
  promptImages: PromptImage[];
  writeScope?: string[];
  projectChecks: string[][];
  summaryLineLimit: number | null;
  checkoutRequest?: IsolatedCheckoutRequest;
  commentReply?: { comment_id: string; authorLabel: string };
  resume?: { codex_session_id: string | null };
  usageTracking?: () => PromptUsageTracking | undefined;
  collaborate?: (stage: { record: StoredContextManifest; result: PromptExecution; executionPath: string; lease: WorkspaceWriteLease; progress: (message: string) => void }) => Promise<string>;
  context: {
    traceEnabled: boolean;
    repository: ContextManifestRepository;
    record: StoredContextManifest | null;
    compilerPolicy: ContextCompilerPolicy | null;
    bridgePolicy: ContextBridgeHostPolicy | null | undefined;
    collect: (captured?: boolean, approvedRoot?: string, observationRunId?: string) => Promise<ContextPreparedMaterial>;
    identityFor: (id: string) => ContextManifestIdentity;
    preparePrompt: (continuing: boolean) => string;
    setPrompt: (prompt: string) => void;
  };
};

type ProgressEvent = Parameters<OrbitEvents['promptProgress']>[2];

/** Stream every event to the UI, while coalescing pending durable snapshots.
 * Only the current running worker can write partial results. */
export function createCardPromptStream(db: Pick<DatabasePort, 'query'>, runId: string, workerId: string, emit: (event: ProgressEvent) => void) {
  let outputText = '';
  let outputDirty = false, filesDirty = false, activitiesDirty = false;
  let pending: Promise<void> | undefined;
  const fileChanges = new Map<string, PromptFileChange>();
  const activities = new Map<string, PromptActivity>();
  const dirty = () => outputDirty || filesDirty || activitiesDirty;
  const schedule = () => {
    if (pending || !dirty()) return;
    pending = Promise.resolve().then(async () => {
      while (dirty()) {
        const output = outputDirty ? outputText : null;
        const files = filesDirty ? JSON.stringify([...fileChanges.values()]) : null;
        const activity = activitiesDirty ? JSON.stringify([...activities.values()]) : null;
        outputDirty = filesDirty = activitiesDirty = false;
        try { await persistCardPromptProgress(db, runId, workerId, output, files, activity); }
        catch {/* Terminal persistence still records the complete result. */ }
      }
    }).finally(() => { pending = undefined; schedule(); });
  };
  const progress: NonNullable<Parameters<PromptExecutor['execute']>[4]> = (message, output = false, replace = false, details) => {
    const safeMessage = redact(message);
    const safeActivity = details?.activity ? { ...details.activity, command: redact(details.activity.command), output: redact(details.activity.output) } : undefined;
    if (output) { outputText = replace ? safeMessage : outputText + safeMessage; outputDirty = true; }
    if (details?.fileChanges) {
      for (const change of details.fileChanges) fileChanges.set(change.path, { ...change, additions: 0, deletions: 0, diff: '' });
      filesDirty = true;
    }
    if (safeActivity) { activities.set(safeActivity.id, safeActivity); activitiesDirty = true; }
    schedule();
    emit({ runId, status: 'running', message: safeMessage, output, replace, files: details?.fileChanges ? [...fileChanges.values()].map(({ path, kind }) => ({ path, kind })) : undefined, activity: safeActivity });
  };
  return { progress, fileChanges, activities, flush: async () => { while (pending) await pending; } };
}

/** Execute an admitted card turn. Product hosts supply authorization and material;
 * queue ownership, workspace coordination, provider delivery and terminal state share this path. */
export async function runCardPromptExecution(input: CardPromptExecutionInput): Promise<void> {
  const { host, runId, userId, boardId, card, projectId, projectName, localPath,
    model, effort, multipleAgents, initialQuestion, questionMode, promptImages, writeScope, projectChecks,
    summaryLineLimit, checkoutRequest, commentReply, resume, context } = input;
  const { db, workerId, codex, events, features, projectRegistry, pluginRegistry } = host;
  const { traceEnabled, repository: contextRepository, record: contextRecord, compilerPolicy, bridgePolicy, collect: collectContext, identityFor } = context;
  const cardId = card.id;
  const runs = new CardPromptRunRepository(db, runId, workerId);
  let executionPath = localPath;
  let deferForAnswer: (() => void) | undefined;
  let previousSessionId: string | null = null;
  let continuing = Boolean(resume?.codex_session_id);
  let prompt = '';
  let coordinationWrites: Promise<unknown> = Promise.resolve();
  let providerRunning = false;
  const writeProtectionAbort = new AbortController();
  const ownershipTimer = setInterval(() => void runs.isActive()
    .then(active => { if (!active) writeProtectionAbort.abort(); })
    .catch(() => writeProtectionAbort.abort()), 1000);
  ownershipTimer.unref();
  const activeHeartbeat = setInterval(() => {
    if (!providerRunning) void runs.heartbeat().catch(() => undefined);
  }, 5_000);
  activeHeartbeat.unref();
  let activeStream: ReturnType<typeof createCardPromptStream> | undefined;
  let releaseCard: (() => Promise<void>) | undefined;
  try {
    events.promptProgress(boardId, cardId, { runId, status: 'queued', message: 'Execução adicionada à fila.' });
    while (!writeProtectionAbort.signal.aborted) {
      if (await host.queuePaused()) { await new Promise(resolveDelay => setTimeout(resolveDelay, 750)); continue; }
      const lock = await runs.tryCardLock(cardId, () => writeProtectionAbort.abort());
      if (lock.status === 'inactive') return;
      if (lock.status === 'acquired') { releaseCard = lock.release; break; }
      await new Promise(resolveDelay => setTimeout(resolveDelay, 250));
    }
    if (!releaseCard || writeProtectionAbort.signal.aborted) return;
    let finalizeWriteOutcome: (() => Promise<void>) | undefined;
    const executeProtected = async (lease: WorkspaceWriteLease) => {
      await coordinationWrites; await lease.assertActive(); await host.assertCardActive?.();
      if (checkoutRequest) { const activeCard = await host.readCard(); if (activeCard.card.card_revision !== card.card_revision || activeCard.card.workspace_id !== card.workspace_id) throw new Error('A revisão ou workspace mudou durante a espera; reconciliação necessária antes de executar.'); }
      await runs.recordCoordination({ phase: 'active_workspace', owner: lease.owner, resource: lease.resource });

      const previousSession = await runs.previousSession(cardId, projectId, card.card_revision);
      if (traceEnabled && contextRecord && !resume && previousSession) await contextRepository.observe(contextRecord.id, { phase: 'session_selection', compatibility: { status: 'captured', changes: [], reasons: ['Nova execução usa sessão nova: compatibilidade do histórico de outra execução não foi comprovada.'] } });
      previousSessionId = resume?.codex_session_id || (!traceEnabled && !checkoutRequest ? previousSession : null) || null;
      continuing = Boolean(previousSessionId);
      prompt = context.preparePrompt(continuing);
      while (!writeProtectionAbort.signal.aborted && await host.queuePaused()) {
        const pending = await runs.status();
        if (pending !== 'queued') { if (checkoutRequest) { writeProtectionAbort.abort(); throw new Error('Execução isolada cancelada ou sem ownership antes de iniciar.'); } return; }
        await new Promise(resolveDelay => setTimeout(resolveDelay, 750));
      }
      if (writeProtectionAbort.signal.aborted) return;
      const claimed = await runs.claim(prompt);
      if (!claimed) {
        const state = await runs.ownedStatus();
        if (!state || state === 'cancelled') { if (checkoutRequest) { writeProtectionAbort.abort(); throw new Error('Execução isolada cancelada ou sem ownership antes de iniciar.'); } return; }
        throw new Error('A execução deixou de estar disponível na fila.');
      }
      const stream = createCardPromptStream(db, runId, workerId, event => events.promptProgress(boardId, cardId, event));
      activeStream = stream;
      const { progress, fileChanges, activities } = stream;
      progress(`Iniciando ${model} com esforço ${effort}.`);
      if (contextRecord) {
        const delivered = await collectContext(false, checkoutRequest ? executionPath : undefined, runId);
        const observed = manifestForExecution(identityFor(runId), delivered, await contextTechnicalState(executionPath, checkoutRequest));
        const verified = await verifyRunContext(contextRepository, contextRecord, observed, 'started', { boundary: 'codex_provider_execute_input', contextHash: observed.material.contextHash, promptHash: observed.material.promptHash, checkoutOwner: lease.owner });
        if (verified.status !== 'compatible') throw new Error('O contexto capturado mudou durante a espera; reconciliação necessária antes de executar.');
        if (compilerPolicy) { prompt = delivered.prompt; context.setPrompt(prompt); await runs.recordPrompt(prompt); }
      }
      let activeBridge: Awaited<ReturnType<typeof openContextBridge>> | undefined;
      if (contextRecord && bridgePolicy) {
        const registeredBridgeProject = await projectRegistry!.get(projectId, userId);
        const bridgeProject = checkoutRequest ? { ...registeredBridgeProject, authorizationRoot: registeredBridgeProject.root, root: executionPath, resourcesRoot: resolve(executionPath, relativeContextPath(registeredBridgeProject.root, registeredBridgeProject.resourcesRoot)) } : registeredBridgeProject;
        activeBridge = await openContextBridge({ db: db, projects: projectRegistry!, plugins: pluginRegistry!, record: contextRecord, project: bridgeProject, lease, workerId: workerId, signal: writeProtectionAbort.signal, card: async () => (await host.readCard()).card });
      }
      let result: PromptExecution;
      try {
        await lease.assertActive();
        if (!await runs.isRunning()) throw new Error('A execução deixou de pertencer a este worker antes do envio.');
        providerRunning = true;
        const executionMode = initialQuestion ? 'planning' : questionMode ? 'bypass' : card.ai_execution_mode === 'planning' ? 'planning' : 'bypass';
        result = await codex.execute(
          prompt, executionPath, model, effort, progress, previousSessionId,
          sessionId => runs.recordSession(sessionId),
          () => runs.providerHeartbeat(),
          executionMode, promptImages, initialQuestion ? [] : writeScope, initialQuestion ? [] : projectChecks, questionMode, false,
          compilerPolicy && contextRecord ? {
            compiledHash: contextRecord.manifest.material.promptHash, policy: compilerPolicy,
            ...(bridgePolicy ? { dynamicContextBudgetBytes: bridgePolicy.limits.maxTotalBytes } : {}),
            onDelivery: receipt => contextRepository.observe(contextRecord.id, { phase: 'delivered', compatibility: { status: 'compatible', changes: [], reasons: ['Material compilado verificado na fronteira do adaptador.'] }, delivery: receipt }).then(() => undefined),
          } : undefined, activeBridge?.handle, input.usageTracking?.(),
        );
      } finally {
        providerRunning = false;
        if (activeBridge) await activeBridge.close().catch(() => console.error('Context Bridge close audit unavailable.'));
      }
      if (contextRecord) await finalRunContext(contextRepository, contextRecord, async () => manifestForExecution(identityFor(runId), await collectContext(false, checkoutRequest ? executionPath : undefined, runId), await contextTechnicalState(executionPath, checkoutRequest)), { boundary: 'codex_provider_result', requestedSessionHash: previousSessionId ? hashContextText(previousSessionId) : null, resultSessionHash: result.sessionId ? hashContextText(result.sessionId) : null });
      await host.quota();
      for (const change of redactFileChanges(result.fileChanges)) fileChanges.set(change.path, change);
      for (const activity of result.activities) activities.set(activity.id, { ...activity, command: redact(activity.command), output: redact(activity.output) });
      await stream.flush();
      const safeResultOutput = redact(result.output);
      if (contextRecord?.manifest.configuration.discoveryJournal) {        
try {
          const registeredDiscoveryProject = await projectRegistry!.get(projectId, userId);
          const discoveryProject = checkoutRequest ? { ...registeredDiscoveryProject, authorizationRoot: registeredDiscoveryProject.root, root: executionPath, resourcesRoot: resolve(executionPath, relativeContextPath(registeredDiscoveryProject.root, registeredDiscoveryProject.resourcesRoot)) } : registeredDiscoveryProject;
          const captures = await captureExecutionDiscoveries({ db: db, projects: projectRegistry!, record: contextRecord, project: discoveryProject, lease, workerId: workerId, signal: writeProtectionAbort.signal, output: result.output, authorizeCard: async () => { await features.cardBoard(cardId, userId); return (await host.readCard()).card; } });
          events.promptProgress(boardId, cardId, { runId: runId, status: 'running', message: 'Discovery Journal: ' + captures.map(c => c.state).join(', ') });
        } catch { console.error('Discovery capture unavailable; technical output preserved.'); }      
}
      await lease.assertActive();
      const awaitingAnswer = questionMode && Boolean(extractPromptQuestion(safeResultOutput));
      if (awaitingAnswer) deferForAnswer?.();
      let reviewOutput = '';
      if (multipleAgents && !initialQuestion && !awaitingAnswer && !commentReply && contextRecord && input.collaborate) {
        try { reviewOutput = await input.collaborate({ record: contextRecord, result, executionPath, lease, progress: message => progress(message) }); }
        catch { reviewOutput = '\n\nRevisão consultiva indisponível.'; progress('A revisão colaborativa não pôde ser concluída.'); }
      }
      const artifacts = () => ({ fileChanges: [...fileChanges.values()], activities: [...activities.values()] });
      finalizeWriteOutcome = async () => {
        const question = questionMode ? extractPromptQuestion(safeResultOutput) : null;
        if (initialQuestion && !question) throw new Error('O modo Questionar não retornou uma pergunta válida. Tente novamente.');
        if (question) {
          const waiting = await runs.waitForAnswer(question, result.sessionId, artifacts());
          if (waiting) {
            if (commentReply) await runs.completeCommentJob(commentReply.comment_id);
            await features.notify(userId, boardId, cardId, 'prompt_execution', 'Resposta necessária', question);
            events.promptProgress(boardId, cardId, { runId: runId, status: 'waiting_answer', message: 'Aguardando resposta na fila de perguntas.' });
          }
          return;
        }
        const stillOwned = await runs.isRunning();
        if (!stillOwned) return;
        const promptResult = extractPromptSummary(safeResultOutput, summaryLineLimit);
        if (commentReply) {
          await runs.complete({ ...promptResult, ...artifacts(), sessionId: result.sessionId }, {
            cardId, userId, authorLabel: commentReply.authorLabel, commentId: commentReply.comment_id,
            body: promptResult.summary || 'A execução foi concluída; consulte a aba Execução para ver os detalhes.',
          });
          events.commentChanged(boardId, cardId);
        } else {
          await runs.complete({ ...promptResult, ...artifacts(), output: promptResult.output + reviewOutput, sessionId: result.sessionId });
          await features.record(userId, boardId, cardId, 'prompt_execution', `${continuing ? 'continuou' : 'iniciou'} a conversa com ${model} em ${projectName}`);
        }
        if (promptResult.impact && host.suggestImpact) await host.suggestImpact(promptResult.impact);
        await features.notify(userId, boardId, cardId, 'prompt_execution', 'Prompt concluído', `O cartão “${card.title}” terminou de processar o prompt.`);
        events.promptProgress(boardId, cardId, { runId: runId, status: 'success', message: 'Execução concluída.' });
      };
    };
    if (checkoutRequest) {
      // Recheck authorization and organizational scope after waiting in the card FIFO.
      const authorizedPath = await runs.projectPath(projectId, userId);
      const currentCard = await host.readCard();
      if (authorizedPath === undefined || await host.localPath(authorizedPath) !== localPath || currentCard.card.workspace_id !== card.workspace_id) throw new Error('A autorização do projeto ou workspace mudou durante a espera.');
      await withIsolatedCheckout(db, {        
queue: 'card_ai_runs', authorizedProjectRoot: localPath, runId: runId, cardId, cardRevision: card.card_revision, projectId: projectId, workspaceId: card.workspace_id, request: checkoutRequest, continuation: Boolean(resume), signal: writeProtectionAbort.signal, onState: phase => {
          coordinationWrites = coordinationWrites.then(() => runs.recordCoordination({ phase, mode: 'isolated' })).catch(() => writeProtectionAbort.abort());
          if (phase === 'waiting_workspace') events.promptProgress(boardId, cardId, { runId: runId, status: 'queued', message: 'Aguardando preparação ou exclusividade da worktree isolada.' });
        }      
}, async (checkout, lease) => {
        executionPath = checkout.root; deferForAnswer = checkout.deferForAnswer;
        await withIsolatedExecution({ runId: runId, queue: 'card_ai_runs', root: checkout.root, baseCommit: checkoutRequest.baseCommit, cardRevision: card.card_revision }, () => executeProtected(lease));
      });
    } else {
      await withWorkspaceWriteLease(db, {        
queue: 'card_ai_runs', runId: runId, cardId, projectId: projectId, projectRoot: localPath, signal: writeProtectionAbort.signal, onState: phase => {
          coordinationWrites = coordinationWrites.then(() => runs.recordCoordination({ phase, projectRoot: localPath })).catch(() => writeProtectionAbort.abort());
          if (phase === 'waiting_workspace') events.promptProgress(boardId, cardId, { runId: runId, status: 'queued', message: 'Aguardando exclusividade física do workspace.' });
        }      
}, executeProtected);
    }
    await coordinationWrites; await finalizeWriteOutcome?.();
  }
  catch (error) {
    await activeStream?.flush();
    if (contextRecord) await finalRunContext(contextRepository, contextRecord, async () => manifestForExecution(identityFor(runId), await collectContext(false, undefined, runId), await contextTechnicalState(localPath, checkoutRequest)));
    const message = redact(host.errorMessage(error));
    console.error('[PromptSessions] Execução falhou.', runId, message);
    const failed = await runs.fail(message);
    if (!failed) return;
    if (commentReply) { await runs.failCommentJob(commentReply.comment_id, message); events.commentChanged(boardId, cardId); }
    await features.notify(userId, boardId, cardId, 'prompt_execution', 'Falha no prompt', message);
    events.promptProgress(boardId, cardId, { runId: runId, status: 'error', message });
  } finally {
    clearInterval(activeHeartbeat); clearInterval(ownershipTimer); await coordinationWrites;
    await releaseCard?.();
  }
}
