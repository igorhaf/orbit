import {isObservabilityComponent,isObservabilityOperationMode,isObservabilityCardScope,isObservabilitySubsystem} from './product-observability-contract';
import { Controller, Get, HttpException, Inject, Query, Req } from '@nestjs/common';
import { AccessService, type AccessRequest } from './access/access';
import { callForgeCodex } from './plugins/codex-ide/forge-gateway.client';
import {Db} from './db';

/** Workspace owns presentation; Forge remains the source of execution telemetry. */
@Controller('architecture-observability')
export class ArchitectureObservabilityController {
  constructor(@Inject(AccessService) private readonly access: AccessService,@Inject(Db) private readonly db:Db) {}

  @Get()
  async snapshot(@Req() req: AccessRequest, @Query('cardId') cardId?: string, @Query('runId') runId?: string, @Query('component') component?: string, @Query('agent') agent?: string, @Query('model') model?: string, @Query('product') product?: string, @Query('hours') hours?: string,@Query('boardId') boardId?:string,@Query('operationMode') operationMode?:string,@Query('subsystem') subsystem?:string) {
    const actor = req.orbitActor!;
    await this.access.require(actor, 'monitoring.read');
    if (cardId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(cardId)) throw new HttpException('Identificador de Card inválido.', 400);
    if (runId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(runId)) throw new HttpException('Identificador de execução inválido.', 400);
    if (component !== undefined && !isObservabilityComponent(component)) throw new HttpException('Componente inválido.', 400);
    if ((agent!==undefined&&(agent.length>100||!(/^[\w.:/+-]+$/).test(agent)))||(model!==undefined&&(model.length>100||!(/^[\w.:/@+-]+$/).test(model)))) throw new HttpException('Agente ou modelo inválido.', 400);
    if (product !== undefined && !['forge','workspace','rumo','gastro-oceanica'].includes(product)) throw new HttpException('Produto inválido.', 400);
    if (hours !== undefined && !['1','24','168','720'].includes(hours)) throw new HttpException('Período inválido.', 400);
    if(boardId!==undefined&&!isObservabilityCardScope([boardId]))throw new HttpException('Quadro inválido.',400);
    if(operationMode!==undefined&&!isObservabilityOperationMode(operationMode))throw new HttpException('Modo de execução inválido.',400);
    if(subsystem!==undefined&&!isObservabilitySubsystem(subsystem))throw new HttpException('Subsistema inválido.',400);
    let cardScope:string[]|undefined;
    if(boardId){
      if(!await this.db.one('SELECT id FROM boards WHERE id=$1',[boardId])||!await this.access.boardPermission(boardId,actor,'boards.read'))throw new HttpException('Quadro não encontrado.',404);
      const cards=await this.db.query<{id:string}>('SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id WHERE l.board_id=$1 AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) ORDER BY c.id',[boardId]);
      cardScope=cards.map(card=>card.id);
    }
    const account = await this.access.account(actor);
    const result=await callForgeCodex({ operation: 'observability_snapshot', actorEmail: account.email, ...(cardId ? { cardId } : {}), ...(runId ? { runId } : {}), ...(component ? {component} : {}), ...(agent ? {agent} : {}), ...(model ? {model} : {}), ...(product ? {product} : {}), ...(hours ? {hours:Number(hours)} : {}),...(boardId?{boardId,cardScope}:{}),...(operationMode?{operationMode}:{}),...(subsystem?{subsystem}:{}) }, 8_000);
    if(boardId&&!await this.access.boardPermission(boardId,actor,'boards.read'))throw new HttpException('Quadro não encontrado.',404);
    return result;
  }
}
