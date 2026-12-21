import { Body, Controller, Get, Inject, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AccessService } from '../../access/access';
import { CardDependenciesService, CardSuccessionService } from '../adapters/card-links';

@Controller('cards/:id/dependencies')
export class CardDependenciesController {
  constructor(@Inject(CardDependenciesService) private service: CardDependenciesService, @Inject(AccessService) private access: AccessService) {}
  private async user(req: Request) { return (await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''))).id; }
  @Get() list(@Req() req: Request, @Param('id') cardId: string) { return this.user(req).then(actor => this.service.list(cardId, actor)); }
  @Get('impact') impact(@Req() req: Request, @Param('id') cardId: string) {
    return this.user(req).then(actor => this.service.impact(cardId, actor));
  }
  @Get('history') history(@Req() req: Request, @Param('id') cardId: string) {
    return this.user(req).then(actor => this.service.history(cardId, actor));
  }
  @Patch() replace(@Req() req: Request, @Param('id') cardId: string, @Body() body: unknown) {
    return this.user(req).then(actor => this.service.replace(cardId, actor, body));
  }
}

@Controller('cards/:id/succession')
export class CardSuccessionController {
  constructor(@Inject(CardSuccessionService) private service: CardSuccessionService, @Inject(AccessService) private access: AccessService) {}
  private async user(req: Request) { return (await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''))).id; }
  @Get() detail(@Req() req: Request, @Param('id') cardId: string) { return this.user(req).then(actor => this.service.detail(cardId, actor)); }
  @Post('successor') link(@Req() req: Request, @Param('id') cardId: string, @Body() body: unknown) {
    return this.user(req).then(actor => this.service.link(cardId, actor, body));
  }
}
