import type { MailHost, MailProviders, MailStore } from '../ports/mail';
import { mailResource, mailRules } from '../domain/mail';
import { validateCompose } from '../mail/security';
export class MailCases {
  private rules: ReturnType<typeof mailRules>;
  constructor(
    private store: MailStore,
    private host: MailHost,
    private providers: MailProviders,
  ) {
    this.rules = mailRules(host.fail);
  }
  catalog() {
    return this.providers.list();
  }
  async connections(ownerId: string, providerId?: string) {
    const aliases =
      providerId === 'gmail'
        ? ['google', 'google_calendar', 'gmail']
        : providerId === 'outlook_mail'
          ? ['microsoft', 'outlook_calendar', 'outlook_mail', 'teams']
          : [];
    if (!aliases.length) return [];
    const rows = await this.store.connections(ownerId, aliases);
    if (providerId !== 'gmail') return rows;
    const allowed = new Set((await this.host.googleConnections(ownerId)).map((row) => row.id));
    return rows.filter((row) => allowed.has(row.id));
  }
  list(ownerId: string, providerId: string, connectionId: string, query?: string, cursor?: string) {
    const provider = this.providers.get(providerId);
    return query
      ? provider.search(ownerId, this.rules.id(connectionId, 'Conexão'), this.rules.text(query, 'Busca', 500), cursor)
      : provider.listThreads(ownerId, this.rules.id(connectionId, 'Conexão'), cursor);
  }
  thread(ownerId: string, providerId: string, connectionId: string, threadId: string) {
    return this.providers
      .get(providerId)
      .getThread(ownerId, this.rules.id(connectionId, 'Conexão'), this.rules.text(threadId, 'Conversa', 1000));
  }
  message(ownerId: string, providerId: string, connectionId: string, messageId: string) {
    return this.providers
      .get(providerId)
      .getMessage(ownerId, this.rules.id(connectionId, 'Conexão'), this.rules.text(messageId, 'Mensagem', 1000));
  }
  async compose(
    ownerId: string,
    providerId: string,
    connectionId: unknown,
    operation: 'draft' | 'send' | 'reply',
    body: unknown,
  ) {
    const connection = this.rules.id(connectionId, 'Conexão');
    const provider = this.providers.get(providerId),
      message = validateCompose(body);
    if (operation === 'draft') return provider.createDraft(ownerId, connection, message);
    try {
      const result =
        operation === 'reply'
          ? await provider.reply(ownerId, connection, message)
          : await provider.send(ownerId, connection, message);
      await this.store.auditDelivery(ownerId, true).catch(() => undefined);
      return result;
    } catch (error) {
      await this.store.auditDelivery(ownerId, false).catch(() => undefined);
      throw error;
    }
  }

  async link(ownerId: string, body: Record<string, unknown>) {
    const providerId = this.rules.text(body.providerId, 'Provider', 80),
      connectionId = this.rules.id(body.connectionId, 'Conexão'),
      cardId = this.rules.id(body.cardId, 'Cartão');
    await this.host.cardBoard(cardId, ownerId);
    const provider = this.providers.get(providerId);
    const value =
      body.resourceType === 'message'
        ? await provider.getMessage(ownerId, connectionId, this.rules.text(body.externalId, 'Mensagem', 1000))
        : await provider.getThread(ownerId, connectionId, this.rules.text(body.externalId, 'Conversa', 1000));
    const resource = mailResource(value);
    return this.store.link({ ownerId, providerId, connectionId, resource }, cardId);
  }
  async createCard(ownerId: string, body: Record<string, unknown>) {
    const listId = this.rules.id(body.listId, 'Lista'),
      providerId = this.rules.text(body.providerId, 'Provider', 80),
      connectionId = this.rules.id(body.connectionId, 'Conexão');
    const list = await this.store.activeList(listId);
    if (!list) return this.host.fail('Lista não encontrada.', 404);
    await this.host.member(list.board_id, ownerId);
    const provider = this.providers.get(providerId);
    const value =
      body.resourceType === 'message'
        ? await provider.getMessage(ownerId, connectionId, this.rules.text(body.externalId, 'Mensagem', 1000))
        : await provider.getThread(ownerId, connectionId, this.rules.text(body.externalId, 'Conversa', 1000));
    const resource = mailResource(value);
    return this.store.createCard({ ownerId, providerId, connectionId, resource }, listId);
  }
}
