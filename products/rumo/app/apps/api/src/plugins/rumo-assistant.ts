import {
  Body,
  Controller,
  Get,
  HttpException,
  Inject,
  Injectable,
  Optional,
  Param,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Db } from '../db';
import { AccessService, type AccessRequest } from '../access/access';
import { PluginRegistry } from '../execution/registries';
import { AI_TEXT, type TextAssistance } from './ai-port';
import { CalendarService } from '../calendar/calendar.service';
import { RumoTaskCardsService } from './rumo-task-cards';
import { RumoOlxService } from './rumo-olx/rumo-olx.service';
import { RumoOlxChatService } from './rumo-olx/chat-service';
import { RumoOlxOperationLedger } from './rumo-olx/operation-ledger';
import { RumoNutritionService } from './rumo-nutrition';
import { RumoFinanceService } from './rumo-finance';

import { discoverPromptTools, resolvePromptPeriod } from './prompts/assistant-engine';
import { OperationalAgentService, readOperationalProviderUsage } from './prompts/operational-agents';
import { PostgresAssistant } from '../infrastructure/rumo-assistant';
import { AssistantUseCases } from '../application/rumo-assistant';
export { promptAssistantActivityTitle } from '../domain/rumo-assistant';
export {
  sealNutritionConversationMessage,
  openNutritionConversationMessage,
  sealFinanceConversationMessage,
  openFinanceConversationMessage,
} from '../infrastructure/rumo-assistant';
const invalid = (message: string, status = 400): never => {
  throw new HttpException({ message }, status);
};
export function assistantFailureMessage(error: unknown) {
  if (!(error instanceof HttpException))
    return 'Não foi possível consultar os módulos ou gerar a resposta. Tente novamente.';
  const response = error.getResponse();
  const detail =
    typeof response === 'string'
      ? response
      : response && typeof response === 'object'
        ? String((response as { message?: unknown }).message || '')
        : '';
  if (/Codex local não está autenticado/i.test(detail))
    return 'A autenticação Codex do runtime Rumo não está disponível.';
  return detail.slice(0, 500) || 'Consulta não autorizada.';
}
@Injectable()
export class RumoAssistantService extends AssistantUseCases {
  constructor(
    @Inject(Db) db: Db,
    @Inject(PluginRegistry) plugins: PluginRegistry,
    @Inject(AccessService) access: AccessService,
    @Inject(AI_TEXT) ai: TextAssistance,
    @Inject(CalendarService) calendar: CalendarService,
    @Inject(RumoTaskCardsService) tasks: RumoTaskCardsService,
    @Inject(RumoOlxService) olx: RumoOlxService,
    @Inject(RumoOlxChatService) olxChat: RumoOlxChatService,
    @Inject(RumoOlxOperationLedger) olxLedger: RumoOlxOperationLedger,
    @Inject(RumoNutritionService) nutrition: RumoNutritionService,
    @Inject(RumoFinanceService) finance: RumoFinanceService,
    @Optional() @Inject(OperationalAgentService) operational?: OperationalAgentService,
  ) {
    super(
      new PostgresAssistant(db),
      {
        invalid,
        failure: assistantFailureMessage,
        access,
        enabled: (id) => plugins.isEnabled(id),
        discover: () => discoverPromptTools(plugins as unknown as Parameters<typeof discoverPromptTools>[0]),
        ai,
        services: {
          calendar,
          tasks,
          rumoTaskCards: tasks,
          rumoOlx: olx,
          rumoOlxChat: olxChat,
          rumoOlxLedger: olxLedger,
          nutrition,
          finance,
          resolvePeriod: (value: string) => resolvePromptPeriod(value),
        },
        completedEvent: (id, user, revision) => tasks.completedEvent(id, user, revision),
        usage: (userId, title, called) => readOperationalProviderUsage(db, userId, title, called),
      },
      operational,
    );
  }
}
@Controller('assistant')
export class RumoAssistantController {
  constructor(@Inject(RumoAssistantService) private readonly service: RumoAssistantService) {}
  private user(req: Request) {
    return (req as AccessRequest).orbitActor || invalid('Autenticação necessária.', 401);
  }
  @Get('agents') agents(@Req() req: Request) {
    return this.service.agents(this.user(req));
  }
  @Get('agents/runs') agentRuns(@Req() req: Request) {
    return this.service.agentRuns(this.user(req));
  }
  @Get('agents/runs/:id') agentRunDetail(@Req() req: Request, @Param('id') id: string) {
    return this.service.agentRunDetail(this.user(req), id);
  }
  @Put('agents/:key') saveAgent(@Req() req: Request, @Param('key') key: string, @Body() body: unknown) {
    return this.service.saveAgent(this.user(req), key, body);
  }
  @Post('agents/:key/run') runAgent(@Req() req: Request, @Param('key') key: string, @Body() body: unknown) {
    return this.service.runAgent(this.user(req), key, body);
  }
  @Get('conversations') conversations(@Req() req: Request) {
    return this.service.conversations(this.user(req));
  }
  @Get('conversations/:id') conversation(@Req() req: Request, @Param('id') id: string) {
    return this.service.conversation(this.user(req), id);
  }
  @Post('messages') send(@Req() req: Request, @Body() body: unknown) {
    return this.service.send(this.user(req), body);
  }
  @Post('stream') async stream(@Req() req: Request, @Body() body: unknown, @Res() response: Response) {
    const userId = this.user(req);
    response.status(200).set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    response.flushHeaders();
    const write = (event: unknown) => {
      if (!response.writableEnded) response.write(`data: ${JSON.stringify(event)}\n\n`);
    };
    const heartbeat = setInterval(() => {
      if (!response.writableEnded) response.write(': keep-alive\n\n');
    }, 15000);
    heartbeat.unref();
    try {
      const result = await this.service.send(userId, body, (event) => write(event));
      write({ type: 'done', result });
    } catch (error) {
      const message =
        error instanceof HttpException
          ? String((error.getResponse() as { message?: unknown })?.message || 'Consulta não autorizada.')
          : 'Não foi possível concluir a consulta.';
      write({ type: 'error', message: message.slice(0, 500) });
    } finally {
      clearInterval(heartbeat);
      if (!response.writableEnded) response.end();
    }
  }
}
