import {isObservabilityComponent} from './product-observability-contract';
import { Controller, Get, HttpException, Inject, Query, Req } from '@nestjs/common';
import { AccessService, type AccessRequest } from './access/access';
import { callForgeCodex } from './plugins/codex-ide/forge-gateway.client';

/** Workspace owns presentation; Forge remains the source of execution telemetry. */
@Controller('architecture-observability')
export class ArchitectureObservabilityController {
  constructor(@Inject(AccessService) private readonly access: AccessService) {}

  @Get()
  async snapshot(@Req() req: AccessRequest, @Query('cardId') cardId?: string, @Query('runId') runId?: string, @Query('component') component?: string, @Query('agent') agent?: string, @Query('model') model?: string, @Query('product') product?: string, @Query('hours') hours?: string) {
    const actor = req.orbitActor!;
    await this.access.require(actor, 'monitoring.read');
    if (cardId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(cardId)) throw new HttpException('Identificador de Card inválido.', 400);
    if (runId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(runId)) throw new HttpException('Identificador de execução inválido.', 400);
    if (component !== undefined && !isObservabilityComponent(component)) throw new HttpException('Componente inválido.', 400);
    if ([agent,model].some(value => value !== undefined && (value.length > 100 || !/^[\w.:/+-]+$/.test(value)))) throw new HttpException('Agente ou modelo inválido.', 400);
    if (product !== undefined && !['forge','workspace','rumo','gastro-oceanica'].includes(product)) throw new HttpException('Produto inválido.', 400);
    if (hours !== undefined && !['1','24','168','720'].includes(hours)) throw new HttpException('Período inválido.', 400);
    const account = await this.access.account(actor);
    return callForgeCodex({ operation: 'observability_snapshot', actorEmail: account.email, ...(cardId ? { cardId } : {}), ...(runId ? { runId } : {}), ...(component ? {component} : {}), ...(agent ? {agent} : {}), ...(model ? {model} : {}), ...(product ? {product} : {}), ...(hours ? {hours:Number(hours)} : {}) }, 8_000);
  }
}
