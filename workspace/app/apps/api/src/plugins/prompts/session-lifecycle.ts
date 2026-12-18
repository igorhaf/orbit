export type PromptSessionRole = "user" | "assistant";
export type PromptSessionStatus = "running" | "success" | "error";
export type PromptSessionHistoryItem = { role: PromptSessionRole; content: string };
export type PromptSessionUsage = { inputTokens: number | null; outputTokens: number | null };
export type PromptSessionConversation = { id: string; title: string; created_at: Date | string; updated_at: Date | string; message_count?: number };
export type PromptSessionMessage = {
  id: string;
  role: PromptSessionRole;
  status: PromptSessionStatus;
  content: string;
  model?: string | null;
  effort?: string | null;
  tools?: unknown;
  provider_input_tokens?: number | null;
  provider_output_tokens?: number | null;
  created_at?: Date | string;
  finished_at?: Date | string | null;
};

export interface PromptSessionStore {
  list(ownerId: string, limit: number): Promise<PromptSessionConversation[]>;
  get(ownerId: string, conversationId: string, messageLimit: number): Promise<{ conversation: PromptSessionConversation; messages: PromptSessionMessage[] } | null>;
  owns(ownerId: string, conversationId: string): Promise<boolean>;
  createConversation(ownerId: string, title: string): Promise<string | null>;
  history(ownerId: string, conversationId: string, limit: number): Promise<PromptSessionHistoryItem[]>;
  append(input: { ownerId: string; conversationId: string; role: PromptSessionRole; status: PromptSessionStatus; content: string; model?: string; effort?: string }): Promise<{ id: string; created_at?: Date | string } | null>;
  finish(input: { ownerId: string; conversationId: string; messageId: string; status: Exclude<PromptSessionStatus, "running">; content: string; tools?: unknown; usage?: PromptSessionUsage }): Promise<void>;
  touch(ownerId: string, conversationId: string): Promise<void>;
}

export type PromptSessionTurn = {
  ownerId: string;
  conversationId: string | null;
  message: string;
  model: string;
  effort: string;
  historyLimit?: number;
};

export class PromptSessionNotFoundError extends Error {
  constructor() { super("Conversa não encontrada."); this.name = "PromptSessionNotFoundError"; }
}

export class PromptSessionLifecycle {
  constructor(private readonly store: PromptSessionStore) {}

  list(ownerId: string, limit = 100) {
    return this.store.list(ownerId, Math.max(1, Math.min(100, Math.trunc(limit))));
  }

  async get(ownerId: string, conversationId: string, messageLimit = 200) {
    return this.store.get(ownerId, conversationId, Math.max(1, Math.min(200, Math.trunc(messageLimit))));
  }

  async begin(input: PromptSessionTurn) {
    let conversationId = input.conversationId;
    if (conversationId) {
      if (!await this.store.owns(input.ownerId, conversationId)) throw new PromptSessionNotFoundError();
    } else {
      conversationId = await this.store.createConversation(input.ownerId, input.message.slice(0, 160));
      if (!conversationId) throw new Error("Não foi possível criar a conversa.");
    }

    const history = await this.store.history(input.ownerId, conversationId, Math.max(0, Math.min(6, Math.trunc(input.historyLimit ?? 6))));
    const userMessage = await this.store.append({ ownerId: input.ownerId, conversationId, role: "user", status: "success", content: input.message });
    if (!userMessage) throw new Error("Não foi possível salvar a mensagem.");
    const assistantMessage = await this.store.append({ ownerId: input.ownerId, conversationId, role: "assistant", status: "running", content: "", model: input.model, effort: input.effort });
    if (!assistantMessage) throw new Error("Não foi possível iniciar a resposta.");
    return { conversationId, history, userMessage, assistantMessage };
  }

  async succeed(input: { ownerId: string; conversationId: string; messageId: string; content: string; tools: unknown; usage?: PromptSessionUsage }) {
    await this.store.finish({ ...input, status: "success" });
    await this.store.touch(input.ownerId, input.conversationId);
  }

  async fail(input: { ownerId: string; conversationId: string; messageId: string; content: string }) {
    await this.store.finish({ ...input, status: "error", content: input.content.slice(0, 1000), tools: [] });
    await this.store.touch(input.ownerId, input.conversationId);
  }
}
