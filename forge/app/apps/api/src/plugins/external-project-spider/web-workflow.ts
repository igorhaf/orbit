import { resolvePublicHttpTarget, type SafeTarget } from './crawler';

/**
 * Browser-independent orchestration. The adapter is a trusted boundary: it MUST
 * enforce the supplied target on every network request, redirect, subresource,
 * frame and websocket, including DNS pinning, and isolate its session. This
 * module does not provide a browser or authenticate an account.
 */
export type WebWorkflowStep =
  | { id: string; kind: 'navigate'; url: string }
  | { id: string; kind: 'read'; selector: string }
  | { id: string; kind: 'fill'; selector: string; value: string }
  | { id: string; kind: 'upload'; selector: string; fileIds: string[] }
  | { id: string; kind: 'submit'; selector: string };

export type WebWorkflowResult = {
  state: 'completed' | 'cancelled' | 'failed' | 'inconclusive';
  completedStepIds: string[];
  failedStepId?: string;
  errorCode?: 'INVALID_STEP' | 'TARGET_REJECTED' | 'ADAPTER_ERROR' | 'CANCELLED';
};

export interface WebWorkflowAdapter {
  /** Must enforce the pinned target for the entire isolated session. */
  navigate(target: SafeTarget, signal: AbortSignal): Promise<void>;
  read(selector: string, signal: AbortSignal): Promise<void>;
  fill(selector: string, value: string, signal: AbortSignal): Promise<void>;
  /** Resolve file IDs in the product's own authorized storage; never use paths from input. */
  upload(selector: string, fileIds: readonly string[], signal: AbortSignal): Promise<void>;
  submit(selector: string, signal: AbortSignal): Promise<void>;
}

type TargetResolver = (url: string) => Promise<SafeTarget>;
const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
const validSelector = (selector: unknown): selector is string => typeof selector === 'string' && selector.trim().length > 0 && selector.length <= 500 && ![...selector].some(character => {
  const code = character.charCodeAt(0);
  return code <= 0x1f || code === 0x7f;
});

/** No automatic retries. Completion means steps returned, not external confirmation. */
export async function runWebWorkflow(
  input: { allowedHostname: string; steps: readonly WebWorkflowStep[]; signal?: AbortSignal },
  adapter: WebWorkflowAdapter,
  resolveTarget: TargetResolver = resolvePublicHttpTarget,
): Promise<WebWorkflowResult> {
  const completedStepIds: string[] = [];
  let submitted = false;
  const failure = (state: WebWorkflowResult['state'], errorCode: NonNullable<WebWorkflowResult['errorCode']>, failedStepId?: string): WebWorkflowResult => ({ state: submitted ? 'inconclusive' : state, completedStepIds, ...(failedStepId ? { failedStepId } : {}), errorCode });
  if (!/^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/.test(input.allowedHostname) || !Array.isArray(input.steps) || input.steps.length < 1 || input.steps.length > 50) return failure('failed', 'INVALID_STEP');
  const ids = new Set<string>();
  let navigated = false;
  // Validate the complete plan before performing any action, preventing a late
  // malformed step from following an irreversible operation.
  for (const step of input.steps) {
    if (!step || !validId(step.id) || ids.has(step.id)) return failure('failed', 'INVALID_STEP');
    ids.add(step.id);
    if (step.kind === 'navigate') {
      if (typeof step.url !== 'string' || step.url.length > 2048) return failure('failed', 'INVALID_STEP', step.id);
      navigated = true;
    } else if (!navigated || !['read', 'fill', 'upload', 'submit'].includes(step.kind) || !validSelector(step.selector)) return failure('failed', 'INVALID_STEP', step.id);
    if (step.kind === 'fill' && (typeof step.value !== 'string' || step.value.length > 20_000)) return failure('failed', 'INVALID_STEP', step.id);
    if (step.kind === 'upload' && (!Array.isArray(step.fileIds) || !step.fileIds.length || step.fileIds.length > 20 || step.fileIds.some((id: unknown) => !validId(id)))) return failure('failed', 'INVALID_STEP', step.id);
  }
  const signal = input.signal ?? new AbortController().signal;
  for (const step of input.steps) {
    if (signal.aborted) return failure('cancelled', 'CANCELLED', step.id);
    if (step.kind === 'navigate') {
      let target: SafeTarget;
      try {
        target = await resolveTarget(step.url);
        if (target.url.protocol !== 'https:' || target.hostname !== input.allowedHostname) return failure('failed', 'TARGET_REJECTED', step.id);
      } catch { return failure('failed', 'TARGET_REJECTED', step.id); }
      if (signal.aborted) return failure('cancelled', 'CANCELLED', step.id);
      try { await adapter.navigate(target, signal); } catch { return failure(signal.aborted ? 'cancelled' : 'failed', signal.aborted ? 'CANCELLED' : 'ADAPTER_ERROR', step.id); }
    } else {
      try {
        if (step.kind === 'read') await adapter.read(step.selector, signal);
        else if (step.kind === 'fill') await adapter.fill(step.selector, step.value, signal);
        else if (step.kind === 'upload') await adapter.upload(step.selector, step.fileIds, signal);
        else await adapter.submit(step.selector, signal);
      } catch {
        if (step.kind === 'submit') return failure('inconclusive', signal.aborted ? 'CANCELLED' : 'ADAPTER_ERROR', step.id);
        return failure(signal.aborted ? 'cancelled' : 'failed', signal.aborted ? 'CANCELLED' : 'ADAPTER_ERROR', step.id);
      }
      // A completed submit must be externally reconciled if the signal changed
      // during execution: its remote effect may already have happened.
      if (signal.aborted && step.kind === 'submit') return failure('inconclusive', 'CANCELLED', step.id);
    }
    if (step.kind === 'submit') submitted = true;
    completedStepIds.push(step.id);
  }
  return { state: 'completed', completedStepIds };
}
