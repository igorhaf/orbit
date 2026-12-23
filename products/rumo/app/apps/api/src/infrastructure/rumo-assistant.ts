import { randomUUID } from 'node:crypto';
import { Db } from '../db';
import { isProtectedFieldEnvelope, openProtectedField, sealProtectedField } from '../data-protector';
import {
  PromptSessionNotFoundError,
  type PromptSessionConversation,
  type PromptSessionMessage,
  type PromptSessionStore,
} from '../plugins/prompts/session-lifecycle';
const conversationAgentProjection = (alias: string) =>
  `COALESCE(to_jsonb(${alias})->>'agent_id','general') AS agent_id,COALESCE(to_jsonb(${alias})->>'agent_key',to_jsonb(${alias})->>'agent_id','general') AS agent_key`;
export function sealNutritionConversationMessage(messageId: string, content: string) {
  return sealProtectedField(
    { value: content },
    { pluginId: 'rumo-nutrition', kind: 'conversation-message', recordId: messageId, revision: 1, path: 'value' },
  );
}
export function openNutritionConversationMessage(messageId: string, content: string) {
  if (!isProtectedFieldEnvelope(content)) return content;
  return openProtectedField<{ value: string }>(content, {
    pluginId: 'rumo-nutrition',
    kind: 'conversation-message',
    recordId: messageId,
    revision: 1,
    path: 'value',
  }).value;
}
export function sealFinanceConversationMessage(messageId: string, content: string) {
  return sealProtectedField(
    { value: content },
    { pluginId: 'rumo-finance', kind: 'conversation-message', recordId: messageId, revision: 1, path: 'value' },
  );
}
export function openFinanceConversationMessage(messageId: string, content: string) {
  if (!isProtectedFieldEnvelope(content)) return content;
  return openProtectedField<{ value: string }>(content, {
    pluginId: 'rumo-finance',
    kind: 'conversation-message',
    recordId: messageId,
    revision: 1,
    path: 'value',
  }).value;
}

import type { AssistantStore, AssistantTurn } from '../ports/rumo-assistant';
export class PostgresAssistant implements AssistantStore {
  constructor(private readonly db: Db) {}
  sessions(authorize: (ownerId: string, kind: string) => Promise<void>, turn?: AssistantTurn): PromptSessionStore {
    const identity = (ownerId: string, conversationId: string) => {
      if (!turn || ownerId !== turn.ownerId || conversationId !== turn.conversationId)
        throw new PromptSessionNotFoundError();
      return { agent_id: turn.kind, agent_key: turn.agentKey };
    };
    return {
      list: (ownerId, limit) =>
        this.db.query(
          `SELECT c.id,c.title,${conversationAgentProjection('c')},c.created_at,c.updated_at,
        (SELECT count(*)::int FROM prompt_messages m WHERE m.conversation_id=c.id AND m.owner_id=c.owner_id) message_count
        FROM prompt_conversations c WHERE c.owner_id=$1 ORDER BY c.updated_at DESC,c.id LIMIT $2`,
          [ownerId, limit],
        ),
      get: async (ownerId, conversationId, messageLimit) => {
        const conversation = await this.db.one<PromptSessionConversation & { agent_id: string }>(
          `SELECT id,title,${conversationAgentProjection('prompt_conversations')},created_at,updated_at FROM prompt_conversations WHERE id=$1 AND owner_id=$2`,
          [conversationId, ownerId],
        );
        if (!conversation) return null;
        await authorize(ownerId, conversation.agent_id);
        const messages = await this.db.query<PromptSessionMessage>(
          `SELECT id,role,status,content,model,effort,tools,provider_input_tokens,provider_output_tokens,created_at,finished_at
          FROM prompt_messages WHERE conversation_id=$1 AND owner_id=$2 ORDER BY created_at DESC,id DESC LIMIT $3`,
          [conversationId, ownerId, messageLimit],
        );
        return {
          conversation,
          messages: messages
            .reverse()
            .map((message) =>
              conversation.agent_id === 'nutrition'
                ? { ...message, content: openNutritionConversationMessage(message.id, message.content) }
                : conversation.agent_id === 'finance'
                  ? { ...message, content: openFinanceConversationMessage(message.id, message.content) }
                  : message,
            ),
        };
      },

      owns: async (ownerId, conversationId) => {
        const expected = identity(ownerId, conversationId),
          current = await this.identity(conversationId, ownerId);
        return (
          current?.agent_id === expected.agent_id && (current.agent_key ?? current.agent_id) === expected.agent_key
        );
      },
      createConversation: async (ownerId, title) => {
        void title;
        const conversation = await this.db.one<{ id: string }>(
          'INSERT INTO prompt_conversations(owner_id,title) VALUES($1,$2) RETURNING id',
          [ownerId, 'Nova conversa'],
        );
        return conversation?.id || null;
      },
      history: async (ownerId, conversationId, limit) => {
        const conversation = identity(ownerId, conversationId);
        const rows = await this.db.query<{ id: string; role: 'user' | 'assistant'; content: string }>(
          "SELECT id,role,content FROM prompt_messages WHERE conversation_id=$1 AND owner_id=$2 AND status='success' ORDER BY created_at DESC,id DESC LIMIT $3",
          [conversationId, ownerId, limit],
        );
        return rows.reverse().map(({ id, role, content }) => ({
          role,
          content:
            conversation?.agent_id === 'nutrition'
              ? openNutritionConversationMessage(id, content)
              : conversation?.agent_id === 'finance'
                ? openFinanceConversationMessage(id, content)
                : content,
        }));
      },
      append: async (input) => {
        const conversation = identity(input.ownerId, input.conversationId);
        const id = randomUUID(),
          content =
            conversation?.agent_id === 'nutrition'
              ? sealNutritionConversationMessage(id, input.content)
              : conversation?.agent_id === 'finance'
                ? sealFinanceConversationMessage(id, input.content)
                : input.content;
        const row = await this.db.one<{ id: string; created_at: Date }>(
          "INSERT INTO prompt_messages(id,conversation_id,owner_id,role,status,content,model,effort) SELECT $1,$2,$3,$4,$5,$6,$7,$8 FROM prompt_conversations c WHERE c.id=$2 AND c.owner_id=$3 AND COALESCE(to_jsonb(c)->>'agent_id','general')=$9 AND COALESCE(to_jsonb(c)->>'agent_key',to_jsonb(c)->>'agent_id','general')=$10 RETURNING id,created_at",
          [
            id,
            input.conversationId,
            input.ownerId,
            input.role,
            input.status,
            content,
            input.model || null,
            input.effort || null,
            conversation.agent_id,
            conversation.agent_key,
          ],
        );
        return row ? { ...row, content: input.content } : row;
      },
      finish: async (input) => {
        const conversation = identity(input.ownerId, input.conversationId);
        const content =
          conversation?.agent_id === 'nutrition'
            ? sealNutritionConversationMessage(input.messageId, input.content)
            : conversation?.agent_id === 'finance'
              ? sealFinanceConversationMessage(input.messageId, input.content)
              : input.content;
        const updated = await this.db.one(
          "UPDATE prompt_messages SET status=$4,content=$5,tools=$6::jsonb,provider_input_tokens=$7,provider_output_tokens=$8,finished_at=now() WHERE id=$1 AND owner_id=$2 AND conversation_id=$3 AND EXISTS (SELECT 1 FROM prompt_conversations c WHERE c.id=$3 AND c.owner_id=$2 AND COALESCE(to_jsonb(c)->>'agent_id','general')=$9 AND COALESCE(to_jsonb(c)->>'agent_key',to_jsonb(c)->>'agent_id','general')=$10) RETURNING id",
          [
            input.messageId,
            input.ownerId,
            input.conversationId,
            input.status,
            content,
            JSON.stringify(input.tools ?? []),
            input.usage?.inputTokens ?? null,
            input.usage?.outputTokens ?? null,
            conversation.agent_id,
            conversation.agent_key,
          ],
        );
        if (!updated) throw new PromptSessionNotFoundError();
      },
      touch: async (ownerId, conversationId) => {
        await this.db.query('UPDATE prompt_conversations SET updated_at=now() WHERE id=$1 AND owner_id=$2', [
          conversationId,
          ownerId,
        ]);
      },
    };
  }
  async supportsSpecializedAgent(agentId: 'nutrition' | 'finance') {
    const migration = agentId === 'nutrition' ? '263_rumo_nutrition.sql' : '264_rumo_finance_pluggy.sql';
    const result = await this.db.one<{ supported: boolean }>(
      `SELECT
      EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='prompt_conversations' AND column_name='agent_id')
      AND EXISTS(SELECT 1 FROM schema_migrations WHERE version=$1) AS supported`,
      [migration],
    );
    return result?.supported === true;
  }

  async event(requestKey: string, userId: string, namespace: string) {
    return await this.db.one<{ resource_id: string; resource_revision: string }>(
      'SELECT resource_id,resource_revision FROM operational_agent_event_jobs WHERE id=$1 AND owner_id=$2 AND namespace=$3',
      [requestKey.slice('domain-event:'.length), userId, namespace],
    );
  }
  async identity(conversationId: string, userId: string) {
    return await this.db.one<{ agent_id: string; agent_key?: string }>(
      `SELECT ${conversationAgentProjection('prompt_conversations')} FROM prompt_conversations WHERE id=$1 AND owner_id=$2`,
      [conversationId, userId],
    );
  }
  async create(userId: string, title: string, kind: string, agentKey: string, operational: boolean) {
    return operational
      ? await this.db.one<{ id: string }>(
          'INSERT INTO prompt_conversations(owner_id,title,agent_id,agent_key) VALUES($1,$2,$3,$4) RETURNING id',
          [userId, title, kind, agentKey],
        )
      : kind !== 'general'
        ? await this.db.one<{ id: string }>(
            'INSERT INTO prompt_conversations(owner_id,title,agent_id) VALUES($1,$2,$3) RETURNING id',
            [userId, title, kind],
          )
        : await this.db.one<{ id: string }>(
            'INSERT INTO prompt_conversations(owner_id,title) VALUES($1,$2) RETURNING id',
            [userId, title],
          );
  }
  async remove(conversationId: string, userId: string) {
    return await this.db.query('DELETE FROM prompt_conversations WHERE id=$1 AND owner_id=$2', [
      conversationId,
      userId,
    ]);
  }
}
