import { HttpException, Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { AccessService } from '../../access/access';
import { Db } from '../../db';
import { FeaturesService } from '../../features';
import { OrbitEvents } from '../../orbit-events';
import { redactContext, scrub } from '../../execution/security';
import { CardDependencyCases, CardSuccessionCases } from '../application/card-links';
import { PostgresLinkRepository } from '../infrastructure/card-links';
import type { CardLinkHost } from '../ports/card-links';

function host(features: FeaturesService, access: AccessService, events: OrbitEvents): CardLinkHost {
  return {
    cardBoard: (...args) => features.cardBoard(...args),
    boardPermission: (...args) => access.boardPermission(...args),
    boardChanged: (...args) => events.boardChanged(...args),
    audit: (...args) => access.audit(...args),
    fail(message, status = 400): never { throw new HttpException({ message }, status); },
    hidden: error => error instanceof HttpException && [403, 404, 409].includes(error.getStatus()),
    redact: redactContext,
    safeBody: value => redactContext(JSON.stringify(scrub(value), null, 2)),
  };
}

@Injectable()
export class CardDependenciesService extends CardDependencyCases<PoolClient> {
  constructor(@Inject(Db) db: Db, @Inject(FeaturesService) features: FeaturesService,
    @Inject(AccessService) access: AccessService, @Inject(OrbitEvents) events: OrbitEvents) {
    super(new PostgresLinkRepository(db), host(features, access, events));
  }
}

@Injectable()
export class CardSuccessionService extends CardSuccessionCases<PoolClient> {
  constructor(@Inject(Db) db: Db, @Inject(FeaturesService) features: FeaturesService,
    @Inject(AccessService) access: AccessService, @Inject(OrbitEvents) events: OrbitEvents) {
    super(new PostgresLinkRepository(db), host(features, access, events));
  }
}
