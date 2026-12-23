import { HttpException, Inject, Injectable, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Db } from '../../db';
import { PluginNotifications } from '../notifications';
import { OlxClient } from './olx-client';
import { RumoOlxApiConnection } from './api-connection';
import { OlxChat } from '../../application/rumo-olx-chat';
import { ChatError } from '../../domain/rumo-olx-chat';
import { PostgresOlxChat } from '../../infrastructure/rumo-olx-chat';
@Injectable()
export class RumoOlxChatService {
  private readonly chat: OlxChat;
  constructor(
    @Inject(Db) db: Db,
    @Optional() @Inject(OlxClient) client?: OlxClient,
    @Optional() @Inject(RumoOlxApiConnection) apiConnection?: RumoOlxApiConnection,
    @Optional() @Inject(PluginNotifications) notifications?: PluginNotifications,
  ) {
    this.chat = new OlxChat(
      new PostgresOlxChat(db),
      client && apiConnection
        ? {
            nextId: randomUUID,
            send: async (owner, input) => client.sendMessage(await apiConnection.accessToken(owner), input),
          }
        : undefined,
      async (owner) => {
        await notifications?.publish('rumo-olx', owner, {
          kind: 'olx_new_message',
          title: 'Nova mensagem na OLX',
          body: 'Uma conversa recebeu nova mensagem. Abra Anúncios para acompanhar.',
          targetUrl: '/olx',
        });
      },
    );
  }
  private async respond<T>(action: () => Promise<T>) {
    try {
      return await action();
    } catch (e) {
      if (e instanceof ChatError) throw new HttpException(e.message, e.status);
      throw e;
    }
  }
  conversations(owner: string) {
    return this.respond(() => this.chat.conversations(owner));
  }
  assistantPendingContacts(owner: string) {
    return this.respond(() => this.chat.assistantPendingContacts(owner));
  }
  messages(owner: string, id: string) {
    return this.respond(() => this.chat.messages(owner, id));
  }
  replyContext(owner: string, id: string) {
    return this.respond(() => this.chat.replyContext(owner, id));
  }
  draft(owner: string, id: string, body: unknown) {
    return this.respond(() => this.chat.draft(owner, id, body));
  }
  sendDraft(owner: string, conversationId: string, messageId: string) {
    return this.respond(() => this.chat.sendDraft(owner, conversationId, messageId));
  }
  reconcileMessage(owner: string, conversationId: string, messageId: string, input: unknown) {
    return this.respond(() => this.chat.reconcileMessage(owner, conversationId, messageId, input));
  }
  ingest(owner: string, body: unknown) {
    return this.respond(() => this.chat.ingest(owner, body));
  }
  markRead(owner: string, id: string) {
    return this.respond(() => this.chat.markRead(owner, id));
  }
}
