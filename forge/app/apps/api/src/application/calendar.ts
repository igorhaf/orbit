import { bad, uid, instant, mutation, sourcePatch } from '../domain/calendar';
import type { CalendarAccess, CalendarProviders, CalendarStore, LinkTarget, SourceRef } from '../ports/calendar';
import type { CalendarMutation } from '../calendar/types';
export class Calendar {
  constructor(
    private readonly store: CalendarStore,
    private readonly features: CalendarAccess,
    private readonly registry: CalendarProviders,
    private readonly plugins: { isEnabled(id: string): boolean },
    private readonly operationId: () => string,
  ) {}
  async sources(ownerId: string) {
    await Promise.all(
      this.registry
        .all()
        .filter((provider) => provider.id === 'orbit_cards' || this.plugins.isEnabled(provider.id))
        .map((provider) => provider.listSources(ownerId).catch(() => [])),
    );
    return this.store.sources(ownerId);
  }
  async connect(ownerId: string, providerId: string, option?: string) {
    const provider = this.registry.get(providerId);
    if (!provider.getConnectUrl) return bad('Este provider não possui conexão interativa.', 409);
    if (option && provider.connectOptions && !provider.connectOptions.some((item) => item.id === option))
      return bad('Capability de conexão inválida.');
    return provider.getConnectUrl(ownerId, option);
  }
  async sync(ownerId: string, sourceId: string) {
    const provider = await this.provider(ownerId, sourceId);
    if (!provider.syncSource) return bad('Esta fonte não possui sincronização manual.', 409);
    await provider.syncSource(sourceId);
    return { ok: true };
  }
  async updateSource(ownerId: string, id: string, body: Record<string, unknown>) {
    uid(id);
    const patch = sourcePatch(body);
    if (patch.board) await this.features.member(patch.board, ownerId);
    const provider = patch.selected === undefined ? undefined : await this.provider(ownerId, id);
    await this.store.updateSource(ownerId, id, patch);
    if (provider && patch.selected !== undefined) {
      await provider.sourceSelectionChanged?.(id, patch.selected);
      if (patch.selected) await provider.syncSource?.(id);
    }
    return this.sources(ownerId);
  }
  private enabled(id: string) {
    return id === 'orbit_cards' || this.plugins.isEnabled(id);
  }
  private group(rows: SourceRef[]) {
    const grouped = new Map<string, string[]>();
    const enabled = new Map<string, boolean>();
    for (const { provider_id: id, id: source } of rows) {
      if (!enabled.has(id)) enabled.set(id, this.enabled(id));
      if (!enabled.get(id)) continue;
      const ids = grouped.get(id);
      if (ids) ids.push(source);
      else grouped.set(id, [source]);
    }
    return grouped;
  }
  private async provider(ownerId: string, id: string, item = false) {
    const source = item ? await this.store.itemProvider(ownerId, uid(id)) : await this.store.source(ownerId, uid(id));
    if (!source) bad(item ? 'Evento não encontrado.' : 'Calendário não encontrado.', 404);
    if (!this.enabled(source.provider_id)) bad('O plugin deste calendário está desativado.', 409);
    return this.registry.get(source.provider_id);
  }
  async items(ownerId: string, startValue: string, endValue: string, ids?: string) {
    const start = instant(startValue, 'Início'),
      end = instant(endValue, 'Fim');
    if (end <= start || end.getTime() - start.getTime() > 366 * 86400000) bad('Intervalo inválido.');
    const requested = (ids || '').split(',').filter(Boolean);
    const grouped = this.group(await this.store.selected(ownerId, requested.map(uid)));
    const items = (
      await Promise.all(
        [...grouped].map(([provider, sourceIds]) =>
          this.registry.get(provider).listItems(ownerId, sourceIds, start, end),
        ),
      )
    ).flat();
    return items.sort((a, b) => a.start.localeCompare(b.start));
  }
  async create(ownerId: string, sourceId: string, body: Record<string, unknown>) {
    const provider = await this.provider(ownerId, sourceId);
    if (!provider.createItem) return bad('Esta fonte é somente leitura.', 409);
    return provider.createItem(ownerId, sourceId, mutation(body) as CalendarMutation);
  }
  async update(ownerId: string, itemId: string, body: Record<string, unknown>) {
    const provider = await this.provider(ownerId, itemId, true);
    if (!provider.updateItem) return bad('Este evento é somente leitura.', 409);
    return provider.updateItem(ownerId, itemId, mutation(body, true), this.operationId());
  }
  async remove(ownerId: string, itemId: string) {
    const provider = await this.provider(ownerId, itemId, true);
    if (!provider.deleteItem) return bad('Este evento é somente leitura.', 409);
    await provider.deleteItem(ownerId, itemId, this.operationId());
    return { ok: true };
  }
  async linkCard(ownerId: string, itemId: string, body: Record<string, unknown>) {
    const imports = (body.import || {}) as Record<string, unknown>;
    const target: LinkTarget = body.card_id
      ? { cardId: uid(body.card_id) }
      : { listId: uid(body.list_id), title: imports.title !== false, description: imports.description !== false };
    if ('cardId' in target) await this.features.cardBoard(target.cardId, ownerId);
    return { card_id: await this.store.link(ownerId, uid(itemId), target) };
  }
  async unlink(ownerId: string, itemId: string) {
    await this.store.link(ownerId, uid(itemId), null);
    return { ok: true };
  }
  async availability(ownerId: string, body: Record<string, unknown>) {
    const sourceIds = Array.isArray(body.source_ids) ? body.source_ids.map(uid) : bad('Fontes inválidas.');
    const start = instant(body.start, 'Início'),
      end = instant(body.end, 'Fim');
    const grouped = this.group(await this.store.availabilitySources(ownerId, sourceIds));
    return (
      await Promise.all(
        [...grouped].map(([id, ids]) => {
          const p = this.registry.get(id);
          return p.getAvailability
            ? p.getAvailability(ownerId, {
                sourceIds: ids,
                start: start.toISOString(),
                end: end.toISOString(),
                timeZone: typeof body.time_zone === 'string' ? body.time_zone : undefined,
              })
            : [];
        }),
      )
    ).flat();
  }
}
