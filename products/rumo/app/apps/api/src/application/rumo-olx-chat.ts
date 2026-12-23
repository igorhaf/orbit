import { ChatError, uuid, draftText, confirmedStatus, incomingEvent } from '../domain/rumo-olx-chat';
import type { ChatStore, ChatDelivery } from '../ports/rumo-olx-chat';
export class OlxChat {
  constructor(
    private readonly store: ChatStore,
    private readonly delivery?: ChatDelivery,
    private readonly notify?: (owner: string) => Promise<void>,
  ) {}
  conversations(owner: string) {
    return this.store.conversations(owner);
  }
  assistantPendingContacts(owner: string) {
    return this.store.assistantPendingContacts(owner);
  }
  messages(owner: string, id: string) {
    return this.store.messages(owner, uuid(id));
  }
  async replyContext(owner: string, id: string) {
    const conversation = await this.store.listing(owner, uuid(id));
    if (!conversation) throw new ChatError('Conversa não encontrada.', 404);
    const messages = await this.store.recent(owner, id);
    return { conversation, messages: messages.reverse() };
  }
  async draft(owner: string, id: string, body: unknown) {
    const text = draftText(body);
    const row = await this.store.draft(owner, uuid(id), text);
    if (!row) throw new ChatError('Conversa não encontrada.', 404);
    return row;
  }
  async sendDraft(owner: string, conversationId: string, messageId: string) {
    if (!this.delivery) throw new ChatError('A integração oficial de chat não está disponível.', 503);
    const conversation = uuid(conversationId),
      message = uuid(messageId),
      external = this.delivery.nextId();
    const draft = await this.store.claim(owner, conversation, message, external);
    if (!draft) throw new ChatError('Rascunho não encontrado ou já processado.', 404);
    const uncertain = { id: message, status: 'inconclusive' };
    try {
      const result = await this.delivery.send(owner, {
        chatId: draft.chat_id,
        messageId: external,
        textMessage: draft.body,
      });
      if (result.state === 'sent')
        return (await this.store.finish(owner, conversation, message, external, 'sent')) ?? uncertain;
    } catch {
      /* O provedor pode ter recebido o envio. Nunca repetir automaticamente. */
    }
    await this.store.finish(owner, conversation, message, external, 'inconclusive');
    return uncertain;
  }
  async reconcileMessage(owner: string, conversationId: string, messageId: string, input: unknown) {
    const status = confirmedStatus(input);
    const row = await this.store.reconcile(owner, uuid(conversationId), uuid(messageId), status);
    if (!row) throw new ChatError('A mensagem não aguarda conciliação.', 409);
    return row;
  }
  async ingest(owner: string, body: unknown) {
    const result = await this.store.ingest(owner, incomingEvent(body));
    if (result === 'unmatched') throw new ChatError('Anúncio do evento não pertence a esta conta do Rumo.', 404);
    if (result === 'inserted') await this.notify?.(owner);
    return { accepted: true, duplicate: result === 'duplicate' };
  }
  async markRead(owner: string, id: string) {
    const row = await this.store.markRead(owner, uuid(id));
    if (!row) throw new ChatError('Conversa não encontrada.', 404);
    return row;
  }
}
