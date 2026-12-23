import {
  Body,
  Controller,
  Get,
  HttpException,
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { Db } from '../db';
import { AccessService, type AccessRequest } from '../access/access';
import { PluginRegistry } from '../execution/registries';
import { PluggyClient, PluggyClientError } from './pluggy-client';
import { INTEGRATION_OBSERVER, type IntegrationObserver } from './integration-observation';
import type { AssistantPluginDefinition } from './rumo-assistant.contract';
const invalid = (message: string, status = 400): never => {
  throw new HttpException({ message }, status);
};

import { FinanceUseCases } from '../application/rumo-finance';
import { FinanceRepository, financeRuntime } from '../infrastructure/rumo-finance';
@Injectable()
export class RumoFinanceService extends FinanceUseCases implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private syncTimer?: NodeJS.Timeout;
  constructor(
    @Inject(Db) db: Db,
    @Inject(AccessService) access: AccessService,
    @Inject(PluginRegistry) plugins: PluginRegistry,
    @Optional() @Inject(INTEGRATION_OBSERVER) observer?: IntegrationObserver,
  ) {
    super(new FinanceRepository(db, invalid), access, () => plugins.isEnabled('rumo-finance'), {
      ...financeRuntime,
      invalid,
      provider: (credentials) =>
        new PluggyClient(
          { clientId: credentials.clientId, clientSecret: credentials.clientSecret },
          undefined,
          undefined,
          observer,
        ),
      providerError: (status, code) => new PluggyClientError(status, code),
      errorCode: (error, fallback) => (error instanceof PluggyClientError ? error.code : fallback),
    });
  }

  onModuleInit() {
    this.timer = setInterval(() => void this.processWebhookQueue().catch(() => undefined), 1500);
    this.timer.unref();
    this.syncTimer = setInterval(() => void this.syncDue().catch(() => undefined), 60_000);
    this.syncTimer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    if (this.syncTimer) clearInterval(this.syncTimer);
  }
}
@Controller('finance')
export class RumoFinanceController {
  constructor(@Inject(RumoFinanceService) private readonly service: RumoFinanceService) {}
  private user(req: Request) {
    return (req as AccessRequest).orbitActor || invalid('Autenticação necessária.', 401);
  }
  @Get('settings') settings(@Req() req: Request) {
    return this.service.getSettings(this.user(req));
  }
  @Put('settings') saveSettings(@Req() req: Request, @Body() body: unknown) {
    return this.service.saveSettings(this.user(req), body);
  }
  @Post('settings/test') test(@Req() req: Request) {
    return this.service.testConnection(this.user(req));
  }
  @Get('dashboard') dashboard(@Req() req: Request) {
    return this.service.dashboard(this.user(req));
  }
  @Post('sync') sync(@Req() req: Request) {
    return this.service.sync(this.user(req));
  }
  @Post('categories') category(@Req() req: Request, @Body() body: unknown) {
    return this.service.addCategory(this.user(req), body);
  }
  @Post('ledger') ledger(@Req() req: Request, @Body() body: unknown) {
    return this.service.addLedgerEntry(this.user(req), body);
  }
  @Patch('transactions/:id/classification') classify(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.classify(this.user(req), id, body);
  }
  @Post('budgets') budget(@Req() req: Request, @Body() body: unknown) {
    return this.service.addBudget(this.user(req), body);
  }
  @Post('goals') goal(@Req() req: Request, @Body() body: unknown) {
    return this.service.addGoal(this.user(req), body);
  }
  @Get('knowledge') knowledge(@Req() req: Request) {
    return this.service.listKnowledge(this.user(req));
  }
  @Post('knowledge') saveKnowledge(@Req() req: Request, @Body() body: unknown) {
    return this.service.saveKnowledge(this.user(req), body);
  }
  @Post('data/delete') deletePersonalData(@Req() req: Request, @Body() body: unknown) {
    return this.service.deletePersonalData(this.user(req), body);
  }
  @Get('events') events(@Req() req: Request) {
    return this.service.listEvents(this.user(req));
  }
  @Post('events/:id/retry') retryEvent(@Req() req: Request, @Param('id') id: string) {
    return this.service.retryEvent(this.user(req), id);
  }
  @Post('pluggy/webhooks') webhook(@Req() req: RawBodyRequest<Request>, @Body() body: unknown) {
    return this.service.receiveWebhook(
      req,
      body,
      String(req.headers['x-pluggy-signature'] || ''),
      String(req.headers.authorization || ''),
    );
  }
}

export const rumoFinancePlugin: AssistantPluginDefinition = {
  id: 'rumo-finance',
  name: 'Inteligência financeira',
  version: '1.0.0',
  parentPlugin: 'rumo-assistant',
  dependencies: ['rumo-assistant', 'prompts', 'ai'],
  scope: 'account',
  description: 'Integração pessoal consultiva Pluggy, painel financeiro e contexto individual de finanças.',
  capabilities: [
    { id: 'read', name: 'Consultar dados financeiros próprios', permissions: ['plugin.rumo-finance.read'] },
    {
      id: 'write',
      name: 'Gerenciar dados e planejamento financeiros próprios',
      permissions: ['plugin.rumo-finance.write'],
    },
  ],
  assistantTools: [
    {
      id: 'financial-context',
      name: 'Contexto financeiro pessoal',
      domain: 'finance',
      description:
        'Consulta saldos, movimentos, categorias, recorrências, orçamentos e metas próprios a partir da última sincronização Pluggy. Sem consentimento/configuração, informa a limitação.',
      keywords: [
        'finanças',
        'financas',
        'financeiro',
        'saldo',
        'conta',
        'contas',
        'gasto',
        'gastos',
        'despesa',
        'despesas',
        'renda',
        'orçamento',
        'orcamento',
        'meta financeira',
        'fatura',
        'cartão',
        'cartao',
        'investimento',
        'recorrente',
      ],
      permissions: ['plugin.rumo-finance.read'],
      readOnly: true,
      inputSchema: {
        type: 'object',
        properties: { question: { type: 'string', minLength: 1, maxLength: 4000 } },
        required: ['question'],
        additionalProperties: false,
      },
      maxOutputBytes: 16000,
      async execute(
        input: Record<string, unknown>,
        context: { userId: string; services?: Readonly<Record<string, unknown>> },
      ) {
        const finance = context.services?.finance as
          | { queryContext(userId: string, question: string): Promise<unknown> }
          | undefined;
        if (!finance) throw new Error('Contexto financeiro indisponível.');
        return finance.queryContext(context.userId, String(input.question));
      },
    },
  ],
  contributions: {
    navigation: [
      {
        id: 'rumo-finance',
        label: 'Finanças',
        href: '/finance',
        permission: 'plugin.rumo-finance.read',
        order: 37,
        group: { id: 'personal', label: 'Pessoal', order: 15 },
      },
    ],
  },
  handlesRoute: (path: string) => /^\/finance(?:\/|$)/.test(path),
  routePermission: (path: string, method: string) =>
    path === '/finance/pluggy/webhooks'
      ? null
      : `plugin.rumo-finance.${['GET', 'HEAD'].includes(method) ? 'read' : 'write'}`,
};
