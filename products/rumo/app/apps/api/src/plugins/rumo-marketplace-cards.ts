import { Body, Controller, Delete, Get, HttpException, Inject, Param, Patch, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Db } from '../db';
import { AccessService } from '../access/access';
import { CARDS_HOST_ADAPTER, type CardsHostAdapter } from './cards-host.contract';

import { MarketplaceCards } from '../application/rumo-marketplace-cards';
import { MarketplaceError, uuid } from '../domain/rumo-marketplace-cards';
import { PostgresMarketplaceCards } from '../infrastructure/rumo-marketplace-cards';
export class RumoMarketplaceCardsService {
  private readonly cards: MarketplaceCards;
  constructor(@Inject(Db) db: Db, @Inject(CARDS_HOST_ADAPTER) host: CardsHostAdapter) {
    this.cards = new MarketplaceCards(new PostgresMarketplaceCards(db, host), host);
  }
  private async respond<T>(action: () => Promise<T>) {
    try {
      return await action();
    } catch (e) {
      if (e instanceof MarketplaceError) throw new HttpException(e.message, e.status);
      throw e;
    }
  }
  listings(ownerId: string) {
    return this.respond(() => this.cards.listings(ownerId));
  }
  products(ownerId: string) {
    return this.respond(() => this.cards.products(ownerId));
  }
  createLocalListing(cardId: string, ownerId: string, productId: unknown) {
    return this.respond(() => this.cards.createLocalListing(cardId, ownerId, productId));
  }
  get(cardId: string, ownerId: string) {
    return this.respond(() => this.cards.get(cardId, ownerId));
  }
  productImages(productId: string, ownerId: string) {
    return this.respond(() => this.cards.productImages(productId, ownerId));
  }
  updateListing(cardId: string, ownerId: string, input: unknown) {
    return this.respond(() => this.cards.updateListing(cardId, ownerId, input));
  }
  link(cardId: string, ownerId: string, listingId: unknown) {
    return this.respond(() => this.cards.link(cardId, ownerId, listingId));
  }
  transition(cardId: string, ownerId: string, expectedState: unknown, nextState: unknown) {
    return this.respond(() => this.cards.transition(cardId, ownerId, expectedState, nextState));
  }
  history(cardId: string, ownerId: string) {
    return this.respond(() => this.cards.history(cardId, ownerId));
  }
  addNegotiation(cardId: string, ownerId: string, input: unknown) {
    return this.respond(() => this.cards.addNegotiation(cardId, ownerId, input));
  }
  unlink(cardId: string, ownerId: string) {
    return this.respond(() => this.cards.unlink(cardId, ownerId));
  }
}
@Controller('marketplace-cards')
export class RumoMarketplaceCardsController {
  constructor(
    @Inject(RumoMarketplaceCardsService) private readonly service: RumoMarketplaceCardsService,
    @Inject(AccessService) private readonly access: AccessService,
  ) {}

  private async owner(req: Request) {
    const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
    return (await this.access.authenticate(token)).id;
  }

  @Get('listings') async listings(@Req() req: Request) {
    return this.service.listings(await this.owner(req));
  }
  @Get('products') async products(@Req() req: Request) {
    return this.service.products(await this.owner(req));
  }
  @Get('products/:productId/images') async productImages(@Req() req: Request, @Param('productId') product: string) {
    return this.service.productImages(product, await this.owner(req));
  }
  @Post('listings') async createLocalListing(@Req() req: Request, @Body() body: Record<string, unknown>) {
    if (Object.keys(body).some((key) => !['card_id', 'product_id'].includes(key)) || !uuid(body.card_id))
      throw new HttpException('Informe o cartão e o produto local.', 400);
    return this.service.createLocalListing(body.card_id, await this.owner(req), body.product_id);
  }
}

@Controller('cards/:cardId/marketplace')
export class RumoMarketplaceCardController {
  constructor(
    @Inject(RumoMarketplaceCardsService) private readonly service: RumoMarketplaceCardsService,
    @Inject(AccessService) private readonly access: AccessService,
  ) {}

  private async owner(req: Request) {
    const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
    return (await this.access.authenticate(token)).id;
  }

  @Get() async get(@Req() req: Request, @Param('cardId') card: string) {
    return this.service.get(card, await this.owner(req));
  }
  @Put() async link(@Req() req: Request, @Param('cardId') card: string, @Body() body: Record<string, unknown>) {
    if (Object.keys(body).length !== 1 || !Object.hasOwn(body, 'listing_id'))
      throw new HttpException('Informe somente o anúncio a vincular.', 400);
    return this.service.link(card, await this.owner(req), body.listing_id);
  }
  @Patch() async transition(@Req() req: Request, @Param('cardId') card: string, @Body() body: Record<string, unknown>) {
    if (Object.keys(body).length !== 2 || !Object.hasOwn(body, 'expected_state') || !Object.hasOwn(body, 'next_state'))
      throw new HttpException('Informe somente o estado atual e o próximo estado.', 400);
    return this.service.transition(card, await this.owner(req), body.expected_state, body.next_state);
  }
  @Patch('details') async updateDetails(@Req() req: Request, @Param('cardId') card: string, @Body() body: unknown) {
    return this.service.updateListing(card, await this.owner(req), body);
  }
  @Get('history') async history(@Req() req: Request, @Param('cardId') card: string) {
    return this.service.history(card, await this.owner(req));
  }
  @Post('negotiations') async addNegotiation(
    @Req() req: Request,
    @Param('cardId') card: string,
    @Body() body: unknown,
  ) {
    return this.service.addNegotiation(card, await this.owner(req), body);
  }
  @Delete() async unlink(@Req() req: Request, @Param('cardId') card: string) {
    return this.service.unlink(card, await this.owner(req));
  }
}
