import type {
  EntryInput,
  CategoryInput,
  CategoryUpdateInput,
  CostCenterInput,
  PaymentMethodInput,
  PaymentMethodUpdateInput,
  BankAccountInput,
  AccountTransferInput,
  SettlementInput,
  ReversalInput,
} from './domain/gastro-finance';
import { createHash } from 'node:crypto';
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
import { AccessService, id } from './access/access';
import type { AccessRequest } from './access/access';
import { Db } from './db';
import { PluginRegistry } from './execution/registries';
import type { PluginDefinition } from './plugins/contract';

import { GastroFinanceUseCases } from './application/gastro-finance';
import { PostgresFinance } from './infrastructure/gastro-finance';
const fail = (message: string, status = 400): never => {
  throw new HttpException(message, status);
};
const fingerprint = (value: Record<string, unknown>) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const gastroFinancePlugin: PluginDefinition = {
  id: 'gastro-finance',
  name: 'Financeiro administrativo',
  version: '1.7.0',
  parentPlugin: 'gastro-clinic',
  dependencies: ['gastro-clinic'],
  description:
    'Lançamentos internos vinculados a conta administrativa, liquidações e estornos auditáveis; não emite documentos fiscais.',
  capabilities: [
    { id: 'read', name: 'Consultar lançamentos financeiros', permissions: ['plugin.gastro-finance.read'] },
    { id: 'write', name: 'Administrar lançamentos financeiros', permissions: ['plugin.gastro-finance.write'] },
  ],
  handlesRoute: (path) => /^\/gastro-finance(?:\/|$)/.test(path),
  routePermission: () => null,
  contributions: {
    navigation: [
      {
        id: 'gastro-finance',
        label: 'Financeiro',
        href: '/gastro-finance',
        permission: 'plugin.gastro-finance.read',
        order: 28,
        group: { id: 'gastro-operations', label: 'Operações', order: 3 },
        section: { id: 'daily-operations', label: 'Rotina', order: 0 },
      },
    ],
    profileSimulationExamples: (context) =>
      context.permissions.includes('plugin.gastro-finance.read')
        ? [
            {
              id: 'receivable-demo',
              title: 'Serviços administrativos',
              type: 'A receber',
              state: 'parcial',
              description: 'R$ 280,00 fictícios · exercício de consulta somente leitura.',
              is_demo: true,
            },
            {
              id: 'payable-demo',
              title: 'Suprimentos',
              type: 'A pagar',
              state: 'em aberto',
              description: 'R$ 145,00 fictícios · exercício de consulta somente leitura.',
              is_demo: true,
            },
            {
              id: 'ledger-summary-demo',
              title: 'Resumo do livro auxiliar',
              type: 'indicador financeiro',
              state: 'somente leitura',
              description:
                'A receber: R$ 280,00 lançados · R$ 75,00 liquidados · R$ 205,00 em aberto. Valores fictícios; nenhum registro financeiro real é consultado.',
              is_demo: true,
            },
          ]
        : [],
  },
};

@Injectable()
export class GastroFinanceService extends GastroFinanceUseCases {
  constructor(
    @Inject(Db) db: Db,
    @Inject(AccessService) access: AccessService,
    @Inject(PluginRegistry) plugins: PluginRegistry,
  ) {
    super(new PostgresFinance(db), {
      id,
      fail,
      fingerprint,
      enabled: () => plugins.isEnabled('gastro-finance'),
      require: (user, permission, scope, workspaceId) => access.require(user, permission, scope, workspaceId),
      audit: (user, action, detail) => access.audit(user, action, detail),
    });
  }
}
@Controller('gastro-finance')
export class GastroFinanceController {
  constructor(@Inject(GastroFinanceService) private readonly finance: GastroFinanceService) {}
  @Get('workspaces/:workspace/summary') summary(@Req() req: AccessRequest, @Param('workspace') workspace: string) {
    return this.finance.summary(workspace, String(req.orbitUser));
  }
  @Get('workspaces/:workspace/bank-accounts') bankAccounts(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
  ) {
    return this.finance.bankAccounts(workspace, String(req.orbitUser));
  }
  @Get('workspaces/:workspace/account-transfers') accountTransfers(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('limit') limit?: string,
  ) {
    return this.finance.accountTransfers(workspace, String(req.orbitUser), limit === undefined ? 200 : Number(limit));
  }
  @Post('workspaces/:workspace/account-transfers') createAccountTransfer(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Body() body: AccountTransferInput,
  ) {
    return this.finance.createAccountTransfer(workspace, String(req.orbitUser), body);
  }
  @Post('workspaces/:workspace/bank-accounts') createBankAccount(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Body() body: BankAccountInput,
  ) {
    return this.finance.createBankAccount(workspace, String(req.orbitUser), body);
  }
  @Patch('workspaces/:workspace/bank-accounts/:id') updateBankAccount(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') account: string,
    @Body() body: BankAccountInput,
  ) {
    return this.finance.updateBankAccount(workspace, String(req.orbitUser), account, body);
  }
  @Delete('workspaces/:workspace/bank-accounts/:id') deleteBankAccount(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') account: string,
  ) {
    return this.finance.deleteBankAccount(workspace, String(req.orbitUser), account);
  }
  @Get('workspaces/:workspace/payment-methods') paymentMethods(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
  ) {
    return this.finance.paymentMethods(workspace, String(req.orbitUser));
  }
  @Post('workspaces/:workspace/payment-methods') createPaymentMethod(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Body() body: PaymentMethodInput,
  ) {
    return this.finance.createPaymentMethod(workspace, String(req.orbitUser), body);
  }
  @Patch('workspaces/:workspace/payment-methods/:id') updatePaymentMethod(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') method: string,
    @Body() body: PaymentMethodUpdateInput,
  ) {
    return this.finance.updatePaymentMethod(workspace, String(req.orbitUser), method, body);
  }
  @Get('workspaces/:workspace/categories') categories(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
  ) {
    return this.finance.categories(workspace, String(req.orbitUser));
  }
  @Get('workspaces/:workspace/cost-centers') costCenters(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
  ) {
    return this.finance.costCenters(workspace, String(req.orbitUser));
  }
  @Post('workspaces/:workspace/cost-centers') createCostCenter(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Body() body: CostCenterInput,
  ) {
    return this.finance.createCostCenter(workspace, String(req.orbitUser), body);
  }
  @Patch('workspaces/:workspace/cost-centers/:id') updateCostCenter(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') center: string,
    @Body() body: CostCenterInput,
  ) {
    return this.finance.updateCostCenter(workspace, String(req.orbitUser), center, body);
  }
  @Delete('workspaces/:workspace/cost-centers/:id') deleteCostCenter(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') center: string,
  ) {
    return this.finance.deleteCostCenter(workspace, String(req.orbitUser), center);
  }
  @Post('workspaces/:workspace/categories') createCategory(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Body() body: CategoryInput,
  ) {
    return this.finance.createCategory(workspace, String(req.orbitUser), body);
  }
  @Patch('workspaces/:workspace/categories/:id') updateCategory(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') category: string,
    @Body() body: CategoryUpdateInput,
  ) {
    return this.finance.updateCategory(workspace, String(req.orbitUser), category, body);
  }
  @Delete('workspaces/:workspace/categories/:id') deleteCategory(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') category: string,
  ) {
    return this.finance.deleteCategory(workspace, String(req.orbitUser), category);
  }
  @Get('workspaces/:workspace/entries') entries(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('direction') direction?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
  ) {
    return this.finance.entries(
      workspace,
      String(req.orbitUser),
      direction,
      status,
      limit === undefined ? 200 : Number(limit),
    );
  }
  @Post('workspaces/:workspace/entries') createEntry(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Body() body: EntryInput,
  ) {
    return this.finance.createEntry(workspace, String(req.orbitUser), body);
  }
  @Post('workspaces/:workspace/entries/:id/settlements') settle(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') entry: string,
    @Body() body: SettlementInput,
  ) {
    return this.finance.settle(workspace, String(req.orbitUser), entry, body);
  }
  @Post('workspaces/:workspace/entries/:id/void') voidEntry(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') entry: string,
  ) {
    return this.finance.voidEntry(workspace, String(req.orbitUser), entry);
  }
  @Get('workspaces/:workspace/movements') movements(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('limit') limit?: string,
  ) {
    return this.finance.movements(workspace, String(req.orbitUser), limit === undefined ? 200 : Number(limit));
  }
  @Post('workspaces/:workspace/movements/:id/reversal') reverse(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Param('id') movement: string,
    @Body() body: ReversalInput,
  ) {
    return this.finance.reverse(workspace, String(req.orbitUser), movement, body);
  }
}
