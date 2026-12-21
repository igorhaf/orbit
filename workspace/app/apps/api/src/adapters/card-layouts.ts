import { Inject, Injectable, HttpException, Optional } from '@nestjs/common';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { PluginRegistry } from '../execution/registries';
import { coreVersion } from '../plugins/core-compatibility';
import { OrbitEvents } from '../orbit-events';
import { CARD_IMPACT_POLICY, defaultCardImpactPolicy, type ComponentImpactPolicy } from '../plugins/card-impact-policy';
import { CardLayoutUseCases } from '../application/card-layouts';
import { ProjectLayoutStore } from '../infrastructure/project-card-layouts';
import { callForgeCodex } from '../plugins/codex-ide/forge-gateway.client';
type ForgeCatalogPlugin = {
  id: string;
  name: string;
  version: string;
  parentPlugin: string | null;
  dependencies?: string[];
  compatibilityOnly?: boolean;
  productRuntime?: string | null;
};
async function forgeCatalog(store: ProjectLayoutStore, user: string) {
  const actor = await store.actor(user);
  if (!actor?.email) throw new HttpException('A identidade do usuário está indisponível para o Forge.', 503);
  const result = (await callForgeCodex({ actorId: user, actorEmail: actor.email, operation: 'plugin_catalog' })) as {
    plugins?: Array<ForgeCatalogPlugin>;
    compatibilityPlugins?: Array<ForgeCatalogPlugin>;
  };
  if (!Array.isArray(result?.plugins))
    throw new HttpException('O catálogo conciliado do Forge está indisponível.', 503);
  const installed = result.plugins
    .filter(
      (plugin) =>
        typeof plugin.id === 'string' && typeof plugin.name === 'string' && typeof plugin.version === 'string',
    )
    .map((plugin) => ({
      ...plugin,
      parentPlugin: plugin.parentPlugin || null,
      compatibilityOnly: false,
      productRuntime: null,
    }));
  const compatible = (result.compatibilityPlugins || [])
    .filter(
      (plugin) =>
        typeof plugin.id === 'string' &&
        typeof plugin.name === 'string' &&
        typeof plugin.version === 'string' &&
        plugin.productRuntime === 'gastro-oceanica',
    )
    .map((plugin) => ({ ...plugin, parentPlugin: plugin.parentPlugin || null, compatibilityOnly: true }));
  const ids = new Set(installed.map((plugin) => plugin.id));
  if (compatible.some((plugin) => ids.has(plugin.id)))
    throw new HttpException('O catálogo Forge tem colisão entre plugin instalado e contrato de compatibilidade.', 503);
  return [...installed, ...compatible];
}
@Injectable()
export class CardLayoutsService extends CardLayoutUseCases {
  constructor(
    @Inject(Db) db: Db,
    @Inject(FeaturesService) features: FeaturesService,
    @Inject(PluginRegistry) registry: PluginRegistry,
    @Optional() @Inject(OrbitEvents) events?: OrbitEvents,
    @Optional() @Inject(CARD_IMPACT_POLICY) impactPolicy: ComponentImpactPolicy = defaultCardImpactPolicy,
  ) {
    const store = new ProjectLayoutStore(db);
    super(store, {
      registry,
      policy: impactPolicy,
      coreVersion: coreVersion.version,
      cardBoard: (card, user, options) =>
        options ? features.cardBoard(card, user, options) : features.cardBoard(card, user),
      mayWrite: async (board, user) => Boolean(await features.access?.boardPermission(board, user, 'boards.write')),
      notify: (board, event) => events?.boardChanged(board, event),
      error: (message, status) => new HttpException(message, status),
      includeTypes: false,
      blockedMessage: 'Este cartão está definido como Contexto e não pode ser executado.',
      catalog: (user) => forgeCatalog(store, user),
    });
  }
}
