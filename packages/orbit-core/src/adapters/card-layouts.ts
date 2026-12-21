import { Inject, Injectable, HttpException, Optional } from '@nestjs/common';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { PluginRegistry } from '../execution/registries';
import { coreVersion } from '../plugins/core-compatibility';
import { OrbitEvents } from '../orbit-events';
import { CARD_IMPACT_POLICY, defaultCardImpactPolicy, type ComponentImpactPolicy } from '../plugins/card-impact-policy';
import { CardLayoutUseCases } from '../application/card-layouts';
import { PostgresLayoutStore } from '../infrastructure/card-layouts';

@Injectable()
export class CardLayoutsService extends CardLayoutUseCases {
  constructor(
    @Inject(Db) db: Db,
    @Inject(FeaturesService) features: FeaturesService,
    @Inject(PluginRegistry) registry: PluginRegistry,
    @Optional() @Inject(OrbitEvents) events?: OrbitEvents,
    @Optional() @Inject(CARD_IMPACT_POLICY) impactPolicy: ComponentImpactPolicy = defaultCardImpactPolicy,
  ) {
    const store = new PostgresLayoutStore(db);
    super(store, {
      registry,
      policy: impactPolicy,
      coreVersion: coreVersion.version,
      cardBoard: (card, user, options) =>
        options ? features.cardBoard(card, user, options) : features.cardBoard(card, user),
      mayWrite: async (board, user) => Boolean(await features.access?.boardPermission(board, user, 'boards.write')),
      notify: (board, event) => events?.boardChanged(board, event),
      error: (message, status) => new HttpException(message, status),
      includeTypes: true,
      blockedMessage: 'Este cartão é Contexto. Classifique-o como Executável para iniciar uma execução.',
    });
  }
}
