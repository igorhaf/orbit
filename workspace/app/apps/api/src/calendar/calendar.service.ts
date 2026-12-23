import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  Inject,
  Injectable,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { CalendarSourceRegistry } from './source-registry';
import { PluginRegistry } from '../execution/registries';

import { Calendar } from '../application/calendar';
import { CalendarError } from '../domain/calendar';
import { CalendarRepository } from '../infrastructure/calendar';
@Injectable()
export class CalendarService {
  private readonly calendar: Calendar;
  constructor(
    @Inject(Db) db: Db,
    @Inject(FeaturesService) private features: FeaturesService,
    @Inject(CalendarSourceRegistry) private registry: CalendarSourceRegistry,
    @Inject(PluginRegistry) plugins: PluginRegistry,
  ) {
    this.calendar = new Calendar(new CalendarRepository(db), features, registry, plugins, randomUUID);
  }
  private async respond<T>(work: () => Promise<T>) {
    try {
      return await work();
    } catch (error) {
      if (error instanceof CalendarError) throw new HttpException({ message: error.message }, error.status);
      throw error;
    }
  }
  user(req: Request) {
    return this.features.user(req);
  }
  catalog() {
    return this.registry.catalog();
  }
  sources(ownerId: string) {
    return this.respond(() => this.calendar.sources(ownerId));
  }
  connect(ownerId: string, providerId: string, option?: string) {
    return this.respond(() => this.calendar.connect(ownerId, providerId, option));
  }
  sync(ownerId: string, sourceId: string) {
    return this.respond(() => this.calendar.sync(ownerId, sourceId));
  }
  updateSource(ownerId: string, id: string, body: Record<string, unknown>) {
    return this.respond(() => this.calendar.updateSource(ownerId, id, body));
  }
  items(ownerId: string, startValue: string, endValue: string, ids?: string) {
    return this.respond(() => this.calendar.items(ownerId, startValue, endValue, ids));
  }
  create(ownerId: string, sourceId: string, body: Record<string, unknown>) {
    return this.respond(() => this.calendar.create(ownerId, sourceId, body));
  }
  update(ownerId: string, itemId: string, body: Record<string, unknown>) {
    return this.respond(() => this.calendar.update(ownerId, itemId, body));
  }
  remove(ownerId: string, itemId: string) {
    return this.respond(() => this.calendar.remove(ownerId, itemId));
  }
  linkCard(ownerId: string, itemId: string, body: Record<string, unknown>) {
    return this.respond(() => this.calendar.linkCard(ownerId, itemId, body));
  }
  unlink(ownerId: string, itemId: string) {
    return this.respond(() => this.calendar.unlink(ownerId, itemId));
  }
  availability(ownerId: string, body: Record<string, unknown>) {
    return this.respond(() => this.calendar.availability(ownerId, body));
  }
}
@Controller('calendar')
export class CalendarController {
  constructor(@Inject(CalendarService) private service: CalendarService) {}
  @Get('sources') sources(@Req() req: Request) {
    return this.service.sources(this.service.user(req));
  }
  @Get('catalog') catalog() {
    return this.service.catalog();
  }
  @Get('providers/:provider/connect') connect(
    @Req() req: Request,
    @Param('provider') provider: string,
    @Query('option') option?: string,
  ) {
    return this.service.connect(this.service.user(req), provider, option);
  }
  @Post('sources/:id/sync') sync(@Req() req: Request, @Param('id') id: string) {
    return this.service.sync(this.service.user(req), id);
  }
  @Patch('sources/:id') updateSource(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateSource(this.service.user(req), id, body);
  }
  @Get('items') items(
    @Req() req: Request,
    @Query('start') start: string,
    @Query('end') end: string,
    @Query('sources') sources?: string,
  ) {
    return this.service.items(this.service.user(req), start, end, sources);
  }
  @Post('sources/:id/items') create(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.create(this.service.user(req), id, body);
  }
  @Patch('items/:id') update(@Req() req: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.service.update(this.service.user(req), id, body);
  }
  @Delete('items/:id') remove(@Req() req: Request, @Param('id') id: string) {
    return this.service.remove(this.service.user(req), id);
  }
  @Post('items/:id/link-card') link(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.linkCard(this.service.user(req), id, body);
  }
  @Delete('items/:id/link-card') unlink(@Req() req: Request, @Param('id') id: string) {
    return this.service.unlink(this.service.user(req), id);
  }
  @Post('availability') availability(@Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.service.availability(this.service.user(req), body);
  }
}
