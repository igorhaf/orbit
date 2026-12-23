import { Body, Controller, Get, HttpException, Inject, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Db } from '../db';
import { AccessService } from '../access/access';
import { CARDS_HOST_ADAPTER, type CardsHostAdapter } from './cards-host.contract';
import { resolvePromptPeriod } from './prompts/assistant-engine';
import { TaskRepository } from '../infrastructure/task-cards';
import { TaskCards } from '../application/task-cards';
import { TaskError } from '../domain/task-completion';
async function respond<T>(result: Promise<T>) {
  try {
    return await result;
  } catch (error) {
    if (error instanceof TaskError) throw new HttpException(error.message, error.status);
    throw error;
  }
}
/** Completion is an explicit Rumo task action. Repeating work is created once per source revision. */
export class RumoTaskCardsService {
  constructor(@Inject(Db) db: Db, @Inject(CARDS_HOST_ADAPTER) host: CardsHostAdapter) {
    this.tasks = new TaskCards(new TaskRepository(db, host), host);
  }
  private readonly tasks: TaskCards;
  get(cardId: string, ownerId: string) {
    return respond(this.tasks.get(cardId, ownerId));
  }
  async listForAssistant(ownerId: string, question: string) {
    return respond(this.tasks.listForAssistant(ownerId, resolvePromptPeriod(question)));
  }
  completedEvent(cardId: string, ownerId: string, sourceRevision: number) {
    return respond(this.tasks.completedEvent(cardId, ownerId, sourceRevision));
  }
  complete(cardId: string, ownerId: string, body: unknown) {
    return respond(this.tasks.complete(cardId, ownerId, body));
  }
}
@Controller('cards/:cardId/tasks')
export class RumoTaskCardsController {
  constructor(
    @Inject(RumoTaskCardsService) private readonly service: RumoTaskCardsService,
    @Inject(AccessService) private readonly access: AccessService,
  ) {}
  private async owner(req: Request) {
    const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
    return (await this.access.authenticate(token)).id;
  }
  @Get() async get(@Req() req: Request, @Param('cardId') card: string) {
    return this.service.get(card, await this.owner(req));
  }
  @Post('complete') async complete(@Req() req: Request, @Param('cardId') card: string, @Body() body: unknown) {
    return this.service.complete(card, await this.owner(req), body);
  }
}
