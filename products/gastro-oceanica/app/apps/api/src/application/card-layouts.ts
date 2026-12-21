import type { LayoutStore, LayoutHost, ImpactRow, CatalogPlugin } from '../ports/card-layouts';
import { cardLayoutValues, childCardLayoutData } from '../plugins/card-layout-values';
import { impactValues, describePlugins } from '../domain/card-layouts';
const missingImpactSchema = (error: unknown) =>
  Boolean(error && typeof error === 'object' && 'code' in error && (error as { code?: unknown }).code === '42P01');
export class CardLayoutUseCases {
  constructor(
    private readonly store: LayoutStore,
    private readonly host: LayoutHost,
  ) {}
  private get registry() {
    return this.host.registry;
  }
  private get impactPolicy() {
    return this.host.policy;
  }
  private async writable(card: string, user: string) {
    const board = await this.host.cardBoard(card, user);
    if (!(await this.host.mayWrite(board, user))) throw this.host.error('Sem permissão para editar este cartão.', 403);
    return board;
  }
  async facets(card: string, user: string) {
    await this.host.cardBoard(card, user, { allowArchivedHistory: true });
    return this.store.facets(card);
  }
  async setFacet(card: string, user: string, facet: string, body: Record<string, unknown>) {
    await this.writable(card, user);
    return this.store.setFacet(card, user, facet, body);
  }
  get(card: string, user: string) {
    return this.load(card, user, false);
  }
  private async load(card: string, user: string, write: boolean) {
    if (write) await this.writable(card, user);
    else await this.host.cardBoard(card, user);
    if (await this.store.vault(card)) throw this.host.error('Itens do cofre não possuem plugins de IA.', 409);
    const stored = await this.store.layout(card);
    const facets = await this.store.facets(card);
    const hasDevelopmentFacet = facets.development.revision > 0;
    const typeOwner = (this.host.includeTypes ? this.registry.list() : []).find((plugin) =>
      plugin.contributions?.cardTypes?.some((type) => type.id === stored?.card_type_id),
    );
    const typeContribution = typeOwner?.contributions?.cardTypes?.find((type) => type.id === stored?.card_type_id);
    let typePlugins: string[] = [];
    if (typeOwner) {
      try {
        typePlugins = this.registry.isEnabled(typeOwner.id) ? this.registry.selection([typeOwner.id]) : [typeOwner.id];
      } catch {
        typePlugins = [typeOwner.id];
      }
    }
    const typePlugin = typeOwner?.id || null;
    let facetPlugins: string[] = [];
    if (hasDevelopmentFacet && this.registry.isEnabled('software-development')) {
      try {
        facetPlugins = this.registry.selection(['software-development']);
      } catch {
        facetPlugins = ['software-development'];
      }
    }
    const developmentPlugin = hasDevelopmentFacet ? 'software-development' : null;
    const selected = [...new Set([...(stored?.plugin_ids || []), ...typePlugins, ...facetPlugins])];
    const available = this.registry.catalog().filter((plugin) => plugin.contributions.cardLayouts?.length);
    const values = cardLayoutValues(this.registry.list(), selected, stored?.data);
    return {
      ...values,
      selected,
      primaryPluginId: typePlugin || developmentPlugin,
      typeId: stored?.card_type_id || null,
      available,
      data: stored?.data || {},
      slots: [
        ...new Set([
          ...(this.registry.isEnabled(typeOwner?.id || '') ? typeContribution?.slots || [] : []),
          ...(developmentPlugin && this.registry.isEnabled(developmentPlugin)
            ? this.registry
                .getById(developmentPlugin)
                .contributions?.cardTypes?.find((type) => type.id === 'software-development')?.slots || []
            : []),
          ...available
            .filter((plugin) => selected.includes(plugin.id) && plugin.enabled)
            .flatMap((plugin) => plugin.contributions.cardLayouts!.flatMap((layout) => layout.slots)),
        ]),
      ].filter(
        (slot) =>
          !values.executionBlocked ||
          !['ai.controls', 'ai.prompt', 'ai.execution', 'ai.comments', 'development.git'].includes(slot),
      ),
    };
  }
  async fields(card: string, user: string, pluginId: string, body: Record<string, unknown>) {
    const current = await this.load(card, user, true);
    if (!current.selected.includes(pluginId) || !this.registry.isEnabled(pluginId))
      throw this.host.error('Plugin não disponível neste cartão.', 409);
    const fields =
      this.registry.getById(pluginId).contributions?.cardLayouts?.flatMap((layout) => layout.fields || []) || [];
    if (
      Object.keys(body).some((key) => !fields.some((field) => field.key === key)) ||
      Object.entries(body).some(
        ([key, value]) =>
          typeof value !== 'string' ||
          value.length > (fields.find((field) => field.key === key)?.maxLength || 20000) ||
          (fields.find((field) => field.key === key)?.type === 'select' &&
            !fields.find((field) => field.key === key)?.options?.some((option) => option.value === value)),
      )
    )
      throw this.host.error('Campos fora do layout do plugin.', 400);
    if (
      Object.entries(body).some(([key, value]) =>
        fields
          .find((field) => field.key === key)
          ?.options?.some((option) => option.value === value && option.blocksExecution),
      ) &&
      (await this.store.active(card))
    )
      throw this.host.error('Aguarde a execução pendente antes de classificar como contexto.', 409);
    await this.store.update(card, pluginId, body);
    return this.get(card, user);
  }
  async set(card: string, user: string, body: Record<string, unknown>) {
    await this.writable(card, user);
    if (await this.store.vault(card)) throw this.host.error('Itens do cofre não possuem plugins de IA.', 409);
    if (
      Object.keys(body).some((key) => key !== 'plugins') ||
      !Array.isArray(body.plugins) ||
      body.plugins.some((id) => typeof id !== 'string') ||
      body.plugins.length > 30
    )
      throw this.host.error('Plugins do cartão inválidos.', 400);
    const current = await this.store.type(card);
    const typePlugin = this.registry
      .list()
      .find((plugin) => plugin.contributions?.cardTypes?.some((type) => type.id === current?.card_type_id))?.id;
    const requested = [
      ...new Set([
        ...(body.plugins as string[]),
        ...(typePlugin && this.registry.isEnabled(typePlugin) ? [typePlugin] : []),
      ]),
    ];
    let ids: string[];
    try {
      ids = this.registry.selection(requested);
    } catch (error) {
      throw this.host.error((error as Error).message, 409);
    }
    await this.store.select(card, typePlugin ? ids.filter((id) => id !== typePlugin) : ids);
    return this.get(card, user);
  }
  private async catalog(user: string): Promise<CatalogPlugin[]> {
    return this.host.catalog
      ? this.host.catalog(user)
      : this.registry.list().map(({ id, name, version }) => ({ id, name, version }));
  }
  private components(board: string) {
    return board === this.impactPolicy.boardId ? this.impactPolicy.components : [];
  }
  private async scope(card: string, user: string) {
    const board = await this.host.cardBoard(card, user);
    if (!this.host.catalog && board !== this.impactPolicy.boardId)
      throw this.host.error(this.impactPolicy.unavailableMessage, 404);
    return board;
  }
  async impact(card: string, user: string) {
    const board = await this.scope(card, user);
    try {
      const [current, history, scope, plugins] = await Promise.all([
        this.store.current(card),
        this.store.history(card),
        this.store.environment?.(card),
        this.catalog(user),
      ]);
      return {
        current: current || null,
        history,
        ...(this.store.environment ? { environment: scope?.environment || null } : {}),
        components: this.components(board),
        coreVersion: this.host.coreVersion,
        plugins,
      };
    } catch (error) {
      if (missingImpactSchema(error))
        throw this.host.error('A migration de impacto dos cartões ainda não foi aplicada neste banco.', 503);
      throw error;
    }
  }
  async setImpact(card: string, user: string, body: Record<string, unknown>) {
    const board = await this.scope(card, user);
    if (!(await this.host.mayWrite(board, user)))
      throw this.host.error('Sem permissão para editar o impacto deste cartão.', 403);
    if (
      Object.keys(body).some(
        (key) => !['componentIds', 'pluginIds', 'coreAffected', 'rationale', 'expectedImpactRevision'].includes(key),
      )
    )
      throw this.host.error('Campos de impacto inválidos.', 400);
    const expected = body.expectedImpactRevision;
    if (!Number.isSafeInteger(expected) || Number(expected) < 0)
      throw this.host.error('Revisão esperada do impacto inválida.', 400);
    const catalog = await this.catalog(user);
    const values = impactValues(body, this.components(board), catalog, this.host.error, Boolean(this.host.catalog));
    const saved = await this.store.write({
      card,
      user,
      expected: Number(expected),
      ...values,
      version: values.core ? this.host.coreVersion : null,
      ...describePlugins(catalog, values.plugins, true),
    });
    if (!saved)
      throw this.host.error('O impacto mudou em outra edição. Atualize o cartão antes de salvar novamente.', 409);
    this.host.notify(board, 'card-impact');
    return this.impact(card, user);
  }
  async suggestAiImpact(
    card: string,
    user: string,
    board: string,
    input: { components: string[]; core: boolean; plugins: string[]; rationale: string | null },
  ) {
    if (!this.host.catalog && board !== this.impactPolicy.boardId) return;
    if ((await this.host.cardBoard(card, user)) !== board) return;
    const allowed = new Set(this.components(board).map((c) => c.id)),
      components = input.components.filter((id) => allowed.has(id));
    let catalog: CatalogPlugin[];
    try {
      catalog = await this.catalog(user);
    } catch (error) {
      if (!this.host.catalog) throw error;
      return;
    }
    const known = new Set(catalog.map((p) => p.id)),
      plugins = input.plugins.filter((id) => known.has(id));
    if (!components.length && !input.core && !plugins.length) return;
    try {
      const saved = await this.store.suggest({
        card,
        user,
        components,
        plugins,
        core: input.core,
        version: input.core ? this.host.coreVersion : null,
        rationale: input.rationale?.slice(0, 600) || null,
        ...describePlugins(catalog, plugins, false),
      });
      if (saved) this.host.notify(board, 'card-impact-ai');
    } catch (error) {
      if (!missingImpactSchema(error)) throw error;
    }
  }
  childData(data: Record<string, Record<string, string>>) {
    return childCardLayoutData(this.registry.list(), data);
  }
  async assertExecutionAllowed(card: string, user: string) {
    if ((await this.get(card, user)).executionBlocked) throw this.host.error(this.host.blockedMessage, 409);
  }
  async decorateCards<T extends Record<string, unknown>>(cards: T[]) {
    if (!cards.length) return cards;
    const ids = cards.map((card) => card.id);
    const rows = await this.store.layouts(ids);
    let impacts: ImpactRow[] = [];
    try {
      impacts = await this.store.impacts(ids);
    } catch (error) {
      if (!missingImpactSchema(error)) throw error;
    }
    const plugins = this.registry.list();
    const byCard = new Map<unknown, (typeof rows)[number]>(rows.map((row) => [row.card_id, row]));
    const byImpact = new Map<unknown, ImpactRow>(impacts.map((row) => [row.card_id, row]));
    const pluginMap = new Map(plugins.map((plugin) => [plugin.id, plugin]));
    const owners = new Map<string, (typeof plugins)[number]>();
    for (const plugin of plugins)
      for (const type of plugin.contributions?.cardTypes || []) if (!owners.has(type.id)) owners.set(type.id, plugin);
    return cards.map((card) => {
      const stored = byCard.get(card.id),
        owner = stored?.card_type_id ? owners.get(stored.card_type_id) : undefined;
      const type = owner?.contributions?.cardTypes?.find((item) => item.id === stored?.card_type_id),
        impact = byImpact.get(card.id) || null;
      const values = cardLayoutValues(
        plugins,
        [...(stored?.plugin_ids || []), ...(owner && this.host.includeTypes ? [owner.id] : [])],
        stored?.data,
      );
      const base = {
        ...card,
        card_type_id: stored?.card_type_id || null,
        card_type_name: type?.name || null,
        plugin_badges: values.badges,
        execution_blocked: values.executionBlocked,
        change_impact: impact,
      };
      if (!this.host.catalog) return base;
      const architectureBadges = [
        ...(impact?.core_affected ? [{ id: 'core', label: 'Core', kind: 'core' as const }] : []),
        ...(impact?.plugin_ids || []).flatMap((id) => {
          const plugin = pluginMap.get(id),
            metadata = impact?.plugin_metadata?.[id],
            parent = metadata?.parentPlugin ?? plugin?.parentPlugin,
            name = metadata?.name ?? plugin?.name;
          return name
            ? [
                {
                  id,
                  label: `${parent ? 'Subplugin' : 'Plugin'} · ${name}`,
                  kind: parent ? ('subplugin' as const) : ('plugin' as const),
                },
              ]
            : [];
        }),
      ];
      return { ...base, architecture_badges: architectureBadges };
    });
  }
}
