import { normalizeEvent, eventId, normalizeLead, leadId, publicKind, type EventInput } from '../domain/adope';
import type { Agenda, Leads, Publications } from '../ports/adope';
export class MissingRecord extends Error {}
export class Events {
  constructor(private store: Agenda) {}
  publicEvents() {
    return this.store.publicEvents();
  }
  managementList() {
    return this.store.managementList();
  }
  create(actor: string, body: EventInput) {
    return this.store.create(actor, normalizeEvent(body));
  }
  async update(actor: string, id: string, body: EventInput) {
    const row = await this.store.update(actor, eventId(id), normalizeEvent(body));
    if (!row) throw new MissingRecord('Evento não encontrado.');
    return row;
  }
  async archive(actor: string, id: string) {
    if (!(await this.store.archive(actor, eventId(id)))) throw new MissingRecord('Evento não encontrado.');
    return { ok: true };
  }
}
export class Contacts {
  constructor(private store: Leads) {}
  submit(body: Record<string, unknown>) {
    return this.store.submit(normalizeLead(body));
  }
  list() {
    return this.store.list();
  }
  async review(actor: string, id: string) {
    if (!(await this.store.review(actor, leadId(id)))) throw new MissingRecord('Contato não encontrado.');
    return { ok: true };
  }
}
export class PublishedSite {
  constructor(private store: Publications) {}
  async home() {
    const row = await this.store.home();
    if (!row) throw new MissingRecord('Página inicial não publicada.');
    return row;
  }
  entries(kind?: string) {
    return this.store.entries(publicKind(kind));
  }
  async entry(slug: string) {
    const row = await this.store.entry(slug);
    if (!row) throw new MissingRecord('Página não encontrada.');
    return row;
  }
  navigation(location: string) {
    return this.store.navigation(location);
  }
}
