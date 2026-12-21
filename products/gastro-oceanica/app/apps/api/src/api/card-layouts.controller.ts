import { Body, Controller, Get, Patch, Param, Req, Inject } from '@nestjs/common';
import type { Request } from 'express';
import { AccessService } from '../access/access';
import { CardLayoutsService } from '../adapters/card-layouts';
@Controller('cards/:id')
export class CardLayoutsController {
  constructor(
    @Inject(CardLayoutsService) private layouts: CardLayoutsService,
    @Inject(AccessService) private access: AccessService,
  ) {}
  @Get('plugins') async get(@Req() req: Request, @Param('id') id: string) {
    const user = await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    return this.layouts.get(id, user.id);
  }
  @Get('facets') async facets(@Req() req: Request, @Param('id') id: string) {
    const user = await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    return this.layouts.facets(id, user.id);
  }
  @Patch('facets/:facet') async setFacet(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('facet') facet: string,
    @Body() body: Record<string, unknown>,
  ) {
    const user = await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    return this.layouts.setFacet(id, user.id, facet, body);
  }
  @Patch('plugins/:pluginId/fields') async fields(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('pluginId') pluginId: string,
    @Body() body: Record<string, unknown>,
  ) {
    const user = await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    return this.layouts.fields(id, user.id, pluginId, body);
  }
  @Patch('plugins') async set(@Req() req: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    const user = await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    return this.layouts.set(id, user.id, body);
  }
}
@Controller('cards/:id/impact')
export class CardImpactController {
  constructor(
    @Inject(CardLayoutsService) private layouts: CardLayoutsService,
    @Inject(AccessService) private access: AccessService,
  ) {}
  @Get() async get(@Req() req: Request, @Param('id') id: string) {
    const user = await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    return this.layouts.impact(id, user.id);
  }
  @Patch() async set(@Req() req: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    const user = await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    return this.layouts.setImpact(id, user.id, body);
  }
}
