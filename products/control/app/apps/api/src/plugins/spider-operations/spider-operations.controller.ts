import { Body, Controller, Get, HttpException, Inject, Param, Post, Query, Req } from '@nestjs/common';
import { AccessService, type AccessRequest } from '../../access/access';
import { SpiderOperationsService } from './spider-operations.service';

const ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/;

@Controller('spider-operations')
export class SpiderOperationsController {
  constructor(
    @Inject(AccessService) private readonly access: AccessService,
    @Inject(SpiderOperationsService) private readonly spider: SpiderOperationsService,
  ) {}

  private async actor(request: AccessRequest, permission: 'environments.read' | 'environments.manage') {
    if (!request.orbitActor) throw new HttpException('Autenticação necessária.', 401);
    await this.access.require(request.orbitActor, permission);
    return request.orbitActor;
  }

  @Get()
  async overview(@Req() request: AccessRequest) {
    await this.actor(request, 'environments.read');
    return this.spider.overview();
  }

  @Get('jobs/:id/logs')
  async logs(@Req() request: AccessRequest, @Param('id') id: string, @Query('after') after?: string) {
    await this.actor(request, 'environments.read');
    if (!ID.test(id)) throw new HttpException('Identificador de job inválido.', 400);
    return this.spider.logs(id, after);
  }

  @Get('jobs/:id/demands')
  async demands(@Req() request: AccessRequest, @Param('id') id: string) {
    await this.actor(request, 'environments.read');
    if (!ID.test(id)) throw new HttpException('Identificador de job inválido.', 400);
    return this.spider.demands(id);
  }

  @Post('jobs/:id/demands/:demandId/approve')
  async approveDemand(@Req() request: AccessRequest, @Param('id') id: string, @Param('demandId') demandId: string, @Body() body: Record<string, unknown>) {
    const actor = await this.actor(request, 'environments.manage');
    if (!ID.test(id) || !ID.test(demandId) || !body || Object.keys(body).some(key => key !== 'reason')) throw new HttpException('Solicitação de aprovação inválida.', 400);
    if (typeof body.reason !== 'string' || !body.reason.trim() || body.reason.length > 4000) throw new HttpException('Informe um motivo de aprovação com até 4 mil caracteres.', 400);
    const result = await this.spider.approveDemand(id, demandId, body.reason.trim());
    await this.access.audit(actor, 'spider.demand.approved', `${id}:${demandId}`);
    return result;
  }

  @Post('jobs/:id/actions')
  async action(@Req() request: AccessRequest, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    await this.actor(request, 'environments.manage');
    if (!ID.test(id) || !body || Object.keys(body).some(key => !['action', 'reason'].includes(key))) throw new HttpException('Solicitação inválida.', 400);
    if (!['retry', 'intervene'].includes(String(body.action)) || typeof body.reason !== 'string' || !body.reason.trim() || body.reason.length > 4000) throw new HttpException('Informe retry ou intervenção e um motivo de até 4 mil caracteres.', 400);
    return this.spider.action(id, body.action as 'retry' | 'intervene', body.reason.trim());
  }
}
