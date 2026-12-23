import type { PromptSessionStore } from '../plugins/prompts/session-lifecycle';
import type { PromptAssistantTool } from '../plugins/prompts/assistant-engine';
import type { TextAssistance } from '../plugins/ai-port';
import type { OperationalUsage } from './operational-agents';
export type OperationalEventJob = {
  id: string;
  owner_id: string;
  namespace: string;
  agent_key: string;
  event_type: string;
  resource_id: string;
  resource_revision: string | number;
};
export type AssistantTurn = { ownerId: string; conversationId: string; kind: string; agentKey: string };
export interface AssistantHost {
  invalid(message: string, status?: number): never;
  failure(error: unknown): string;
  access: {
    isProfileSimulation(id: string): boolean;
    require(user: string, perm: string): Promise<unknown>;
    has(user: string, permission: string): Promise<boolean>;
    effective(user: string): Promise<Iterable<string>>;
  };
  enabled(id: string): boolean;
  discover(): PromptAssistantTool[];
  ai: Pick<TextAssistance, 'complete' | 'models'>;
  services: Readonly<Record<string, unknown>>;
  completedEvent(id: string, user: string, revision: number): Promise<unknown>;
  usage(
    userId: string,
    title: string,
    called: boolean,
  ): Promise<{ usage: OperationalUsage; sessionUsage: { inputTokens: number | null; outputTokens: number | null } }>;
}
export interface AssistantStore {
  sessions(authorize: (ownerId: string, kind: string) => Promise<void>, turn?: AssistantTurn): PromptSessionStore;
  supportsSpecializedAgent(agentId: 'nutrition' | 'finance'): Promise<boolean>;
  event(
    requestKey: string,
    userId: string,
    namespace: string,
  ): Promise<{ resource_id: string; resource_revision: string } | null>;
  identity(conversationId: string, userId: string): Promise<{ agent_id: string; agent_key?: string } | null>;
  create(
    userId: string,
    title: string,
    kind: string,
    agentKey: string,
    operational: boolean,
  ): Promise<{ id: string } | null>;
  remove(conversationId: string, userId: string): Promise<unknown>;
}
