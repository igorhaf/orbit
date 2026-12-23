import { createHash } from 'node:crypto';
import {
  Body,
  Controller,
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
import { AccessService, id } from './access/access';
import type { AccessRequest } from './access/access';
import { Db } from './db';
import { PluginRegistry } from './execution/registries';
import type { PluginDefinition } from './plugins/contract';

import { inventoryRules, type ProductInput, type MovementInput } from './domain/gastro-inventory';
import { InventoryUseCases } from './application/gastro-inventory';
import { InventoryRepository } from './infrastructure/gastro-inventory';
const fail = (message: string, status = 400): never => {
  throw new HttpException(message, status);
};
const requestFingerprint = (value: Record<string, unknown>) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

export const { inventoryMinimum } = inventoryRules(fail);

export const gastroInventoryPlugin: PluginDefinition = {
  id: 'gastro-inventory',
  name: 'Estoque clínico',
  version: '1.3.0',
  parentPlugin: 'gastro-clinic',
  dependencies: ['gastro-clinic'],
  description: 'Produtos, lotes e movimentos de estoque com saldo transacional e histórico imutável.',
  capabilities: [
    { id: 'read', name: 'Consultar estoque', permissions: ['plugin.gastro-inventory.read'] },
    { id: 'write', name: 'Administrar estoque', permissions: ['plugin.gastro-inventory.write'] },
  ],
  handlesRoute: (path) => /^\/gastro-inventory(?:\/|$)/.test(path),
  routePermission: () => null,
  contributions: {
    navigation: [
      {
        id: 'gastro-inventory',
        label: 'Estoque',
        href: '/gastro-inventory',
        permission: 'plugin.gastro-inventory.read',
        order: 26,
        group: { id: 'gastro-operations', label: 'Operações', order: 3 },
        section: { id: 'daily-operations', label: 'Rotina', order: 0 },
      },
    ],
    profileSimulationExamples: (context) =>
      context.permissions.includes('plugin.gastro-inventory.read')
        ? [
            {
              id: 'stock-overview',
              title: 'Visão demonstrativa do estoque',
              type: 'inventory_overview',
              state: 'in_stock',
              description: 'Exemplo sintético de saldo e materiais; nenhum produto ou movimento real é consultado.',
              is_demo: true,
            },
            {
              id: 'lot-review',
              title: 'Conferir lote de exemplo',
              type: 'inventory_lot',
              state: 'review',
              description: 'Cenário fictício para demonstrar lote e validade sem representar um item real.',
              is_demo: true,
            },
          ]
        : [],
  },
};

@Injectable()
export class GastroInventoryService extends InventoryUseCases {
  constructor(
    @Inject(Db) db: Db,
    @Inject(AccessService) access: AccessService,
    @Inject(PluginRegistry) plugins: PluginRegistry,
  ) {
    super(new InventoryRepository(db, fail), {
      id,
      fail,
      fingerprint: requestFingerprint,
      enabled: () => plugins.isEnabled('gastro-inventory'),
      require: (user, write, workspaceId) =>
        access.require(user, `plugin.gastro-inventory.${write ? 'write' : 'read'}`, 'workspace', workspaceId),
      audit: (user, action, target) => access.audit(user, action, target),
    });
  }
}
@Controller('gastro-inventory')
export class GastroInventoryController {
  constructor(@Inject(GastroInventoryService) private readonly inventory: GastroInventoryService) {}
  @Get('workspaces/:workspace/products') products(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('availability') availability?: string,
    @Query('expiry') expiry?: string,
    @Query('search') search?: string,
  ) {
    return this.inventory.products(workspace, String(req.orbitUser), availability, expiry, search);
  }
  @Post('workspaces/:workspace/products') create(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Body() body: ProductInput,
  ) {
    return this.inventory.createProduct(workspace, String(req.orbitUser), body);
  }
  @Patch('products/:id') update(@Req() req: AccessRequest, @Param('id') productId: string, @Body() body: ProductInput) {
    return this.inventory.updateProduct(productId, String(req.orbitUser), body);
  }
  @Post('products/:id/archive') archive(@Req() req: AccessRequest, @Param('id') productId: string) {
    return this.inventory.archiveProduct(productId, String(req.orbitUser));
  }
  @Get('products/:id/lots') lots(@Req() req: AccessRequest, @Param('id') productId: string) {
    return this.inventory.lots(productId, String(req.orbitUser));
  }
  @Get('workspaces/:workspace/movements') movements(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('direction') direction?: string,
    @Query('limit') limit?: string,
  ) {
    const count = limit === undefined ? 100 : Number(limit);
    return this.inventory.movements(workspace, String(req.orbitUser), direction, count);
  }
  @Post('workspaces/:workspace/movements') move(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Body() body: MovementInput,
  ) {
    return this.inventory.move(workspace, String(req.orbitUser), body);
  }
}
