import type { ExecutionUsage, TokenBudgetPlan } from '../execution/token-budget';
export type OperationalTrigger = 'submission' | 'event' | 'operation';
export type OperationalBudgetPolicy = {
  maxInput: number | null;
  maxOutput: number | null;
  maxTotal: number | null;
  maxChainTotal: number | null;
  maxChainEstimatedTotal: number | null;
  maxProviderCalls: number | null;
  outputReserve: number | null;
  providerReserve: number | null;
};
export type OperationalBudgetReceipt = {
  estimator: 'utf8-bytes-upper-bound/1';
  inputBytes: number;
  providerReserve: number;
  outputReserve: number;
  status: 'estimated' | 'blocked' | ExecutionUsage['budgetStatus'];
  plan: TokenBudgetPlan | null;
  reason?: 'estimate_or_accumulation';
  chainObserved?: ExecutionUsage['revisionObserved'];
};
export type OperationalAgent = {
  key: string;
  kind: string;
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
  triggers: OperationalTrigger[];
  budget?: OperationalBudgetPolicy;
  eventTypes?: string[];
};
export type OperationalModel = { model: string; effort: string };
export type OperationalUsage = {
  status: 'observed' | 'unknown' | 'not_used';
  input: number | null;
  output: number | null;
  cachedInput: number | null;
};
export type OperationalTool = { pluginId: string; id: string; name: string };
export type OperationalStepResult = { output: string; tools: OperationalTool[]; usage: OperationalUsage };
export type OperationalRunResult = {
  runId: string;
  output: string;
  model: string;
  effort: string;
  tools: OperationalTool[];
  usage: {
    input: number | null;
    output: number | null;
    cachedInput: number | null;
    knownInput: number;
    knownOutput: number;
    knownCachedInput: number;
    measuredSteps: number;
    steps: number;
  };
  completedSteps: number;
  budget?: { providerCalls: number; estimatedInput: number; estimatedOutput: number; status: string };
};

export type AgentFailure = (message: string, status?: number) => never;
export interface AgentHost {
  invalid: AgentFailure;
  open<T>(value: string, namespace: string, kind: string, id: string): T;
  seal(value: unknown, namespace: string, kind: string, id: string): string;
}
export interface AgentStore {
  recoverInterrupted(): Promise<void>;
  list(owner: string, namespace: string): Promise<{ agent_key: string; configuration: string }[]>;
  save(owner: string, namespace: string, key: string, agent: OperationalAgent, sealed: string): Promise<boolean>;
  recentRuns(owner: string, namespace: string): Promise<Record<string, unknown>[]>;
  detail(
    owner: string,
    namespace: string,
    id: string,
  ): Promise<{ id: string; agent_key: string; status: string; result: string | null; request_key: string } | null>;
  lookup(
    owner: string,
    namespace: string,
    key: string,
  ): Promise<{ id: string; status: string; input_hash: string; result: string | null } | null>;
  create(
    id: string,
    owner: string,
    namespace: string,
    key: string,
    trigger: string,
    requestKey: string,
    inputHash: string,
  ): Promise<boolean>;
  renew(id: string): Promise<boolean>;
  start(
    stepId: string,
    id: string,
    step: number,
    key: string,
    configurationHash: string,
    encrypted: string,
    inputHash: string,
    selection: OperationalModel,
  ): Promise<boolean>;
  budget(stepId: string, id: string, receipt: OperationalBudgetReceipt): Promise<boolean>;
  finishStep(
    stepId: string,
    id: string,
    status: 'success' | 'error',
    outputHash: string | null,
    tools: OperationalTool[],
    usage: OperationalUsage,
    budget?: OperationalBudgetReceipt,
  ): Promise<boolean>;
  finish(id: string, sealed: string): Promise<boolean>;
  fail(id: string): Promise<void>;
}
