import { Body, Controller, Get, HttpException, Inject, Injectable, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AccessService } from '../access/access';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { PluginRegistry } from '../execution/registries';
import { callForgeCodex } from './codex-ide/forge-gateway.client';
import {
  CardTypesService as BaseCardTypesService,
  CardTypesController as BaseCardTypesController,
  cardTypeError as bad,
} from './card-types-base';
import { CardMigration } from '../application/card-migration';
import { MigrationError } from '../domain/card-migration';
import { MigrationRepository } from '../infrastructure/card-migration';
async function result<T>(operation: Promise<T>) {
  try {
    return await operation;
  } catch (error) {
    if (error instanceof MigrationError) {
      if (error.formatted) return bad(error.message, error.status);
      throw new HttpException(error.message, error.status);
    }
    throw error;
  }
}
@Injectable()
export class CardTypesService extends BaseCardTypesService {
  private readonly migration: CardMigration;
  private readonly repository: MigrationRepository;
  constructor(
    @Inject(Db) db: Db,
    @Inject(FeaturesService) features: FeaturesService,
    @Inject(PluginRegistry) registry: PluginRegistry,
    @Inject(AccessService) access: AccessService,
  ) {
    super(db, features, registry, access);
    this.repository = new MigrationRepository(db);
    this.migration = new CardMigration(this.repository, {
      enabled: () =>
        new Set(
          this.declarations()
            .filter((type) => type.enabled)
            .map((type) => type.id),
        ),
      root: (actor) => access.isRootForAuthorization(actor),
      audit: (actor, summary) => access.audit(actor, 'card_type.migration.applied', summary),
      gateway: (payload) => this.auditGateway(payload),
    });
  }
  protected async auditGateway(payload: Record<string, unknown>) {
    const actorId = payload.actorId;
    if (typeof actorId !== 'string') bad('Identidade de auditoria indisponível.', 503);
    const actorEmail = await this.repository.actorEmail(actorId as string);
    if (typeof actorEmail !== 'string') bad('Identidade de auditoria indisponível.', 503);
    return callForgeCodex({ ...payload, actorEmail }, 150_000);
  }

  migrationPreview(actor: string, boardId?: unknown, offset?: unknown) {
    return result(this.migration.migrationPreview(actor, boardId, offset));
  }
  auditTypes(actor: string, body: Record<string, unknown>) {
    return result(this.migration.auditTypes(actor, body));
  }
  applyMigration(actor: string, hash: unknown, boardId?: unknown, manual?: unknown) {
    return result(this.migration.applyMigration(actor, hash, boardId, manual));
  }
}
@Controller()
export class CardTypesController extends BaseCardTypesController {
  constructor(
    @Inject(CardTypesService) private migrationService: CardTypesService,
    @Inject(AccessService) access: AccessService,
  ) {
    super(migrationService, access);
  }
  @Get('card-types/migration-preview') async migrationPreview(@Req() req: Request) {
    return this.migrationService.migrationPreview(await this.user(req), req.query.boardId, req.query.offset);
  }
  @Post('card-types/audit') async auditTypes(@Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.migrationService.auditTypes(await this.user(req), body);
  }
  @Post('card-types/migrate') async migrate(@Req() req: Request, @Body() body: Record<string, unknown>) {
    if (Object.keys(body).some((key) => !['previewHash', 'boardId', 'classifications'].includes(key)))
      bad('Campo de migração inválido.');
    return this.migrationService.applyMigration(
      await this.user(req),
      body.previewHash,
      body.boardId,
      body.classifications,
    );
  }
}
