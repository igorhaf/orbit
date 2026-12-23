import { Controller, Get, Post, Param, Req, Body, Inject, HttpException } from '@nestjs/common';
import { type AccessRequest, id } from '../../access/access';
import type { PluginDefinition } from '../contract';
import { RecordCardsService } from '../../adapters/record-cards';
export { RecordCardsService };
export const recordCardsPlugin: PluginDefinition = {
  id: 'record-cards',
  name: 'Cartões de registros',
  version: '1.0.0',
  dependencies: ['versioned-records', 'cards'],
  description:
    'Comentários, anexos, checklist e datas nativos para registros de plugins, com acesso validado no registro original.',
  handlesRoute: (path) =>
    path === '/record-cards/mine' ||
    /^\/record-cards\/boards\/[0-9a-f-]{36}(?:\/templates\/[a-z0-9-]+)?$/.test(path) ||
    /^\/record-cards\/[a-z0-9-]+\/records\/[0-9a-f-]{36}$/.test(path),
  routePermission: () => null,
  capabilities: ['read', 'write'].map((action) => ({
    id: action,
    name: action === 'read' ? 'Consultar cartões de registros' : 'Colaborar nos cartões de registros',
    permissions: [`plugin.record-cards.${action}`],
  })),
};
@Controller('record-cards')
export class RecordCardsController {
  constructor(@Inject(RecordCardsService) private service: RecordCardsService) {}
  @Get('boards/:board') scope(@Req() req: AccessRequest, @Param('board') board: string) {
    return this.service.scope(id(board), String(req.orbitActor));
  }
  @Post('boards/:board/templates/:template') template(
    @Req() req: AccessRequest,
    @Param('board') board: string,
    @Param('template') template: string,
    @Body() body: { operation_key: string },
  ) {
    if (!body || Object.keys(body).some((key) => key !== 'operation_key'))
      throw new HttpException('Campos fora do modelo.', 400);
    return this.service.fromTemplate(board, template, String(req.orbitActor), body.operation_key);
  }
  @Get('mine') mine(@Req() req: AccessRequest) {
    return this.service.mine(String(req.orbitActor));
  }
  @Get(':plugin/records/:id') get(
    @Req() req: AccessRequest,
    @Param('plugin') plugin: string,
    @Param('id') record: string,
  ) {
    return this.service.card(plugin, record, String(req.orbitActor));
  }
  @Post(':plugin/records/:id') create(
    @Req() req: AccessRequest,
    @Param('plugin') plugin: string,
    @Param('id') record: string,
  ) {
    return this.service.card(plugin, record, String(req.orbitActor), true);
  }
}
