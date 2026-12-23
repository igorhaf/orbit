import { Body, Controller, Delete, Get, HttpException, Inject, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Db } from '../../db';
import type { PluginDefinition } from '../contract';

type ActorRequest = Request & { orbitActor?: string };
import type { EventInput } from '../../domain/adope';
import { Events } from '../../application/adope';
import { EventStore } from '../../infrastructure/adope';
import { apiResult } from '../../adapters/adope';
const uuidActor = (request: ActorRequest) => {
  if (!request.orbitActor) throw new HttpException({ message: 'Autenticação necessária.' }, 401);
  return request.orbitActor;
};

export const adopeEventsPlugin: PluginDefinition = {
  id: 'adope-events',
  name: 'Agenda de eventos Adope',
  version: '1.0.0',
  parentPlugin: 'adope-site',
  dependencies: ['adope-site'],
  description:
    'Cadastro e publicação dos eventos exibidos na agenda pública da Adope, com datas próprias e estado editorial.',
  handlesRoute: (path) =>
    path === '/public/adope/events' || path === '/adope/events' || path.startsWith('/adope/events/'),
  routePermission: (path, method) =>
    path === '/public/adope/events' ? null : `adope.events.${['GET', 'HEAD'].includes(method) ? 'read' : 'write'}`,
  capabilities: [
    { id: 'events.read', name: 'Consultar a agenda de eventos', permissions: ['adope.events.read'] },
    { id: 'events.write', name: 'Editar a agenda de eventos', permissions: ['adope.events.write'] },
  ],
  contributions: {
    navigation: [
      { id: 'adope-events', label: 'Agenda', href: '/site/events', permission: 'adope.events.read', order: 13 },
    ],
  },
};

@Controller()
export class AdopeEventsController {
  private readonly events: Events;
  constructor(@Inject(Db) db: Db) {
    this.events = new Events(new EventStore(db));
  }
  @Get('public/adope/events') publicEvents() {
    return this.events.publicEvents();
  }
  @Get('adope/events') managementList() {
    return this.events.managementList();
  }
  @Post('adope/events') async create(@Req() request: ActorRequest, @Body() body: EventInput) {
    return apiResult(() => this.events.create(uuidActor(request), body));
  }
  @Patch('adope/events/:id') async update(
    @Req() request: ActorRequest,
    @Param('id') rawId: string,
    @Body() body: EventInput,
  ) {
    return apiResult(() => this.events.update(uuidActor(request), rawId, body));
  }
  @Delete('adope/events/:id') async archive(@Req() request: ActorRequest, @Param('id') rawId: string) {
    return apiResult(() => this.events.archive(uuidActor(request), rawId));
  }
}
