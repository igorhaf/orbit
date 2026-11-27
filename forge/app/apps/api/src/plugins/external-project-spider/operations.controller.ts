import { Body, Controller, Get, Inject, Param, Post, Query } from '@nestjs/common';
import { ExternalProjectSpiderService } from './spider.service';

/** Machine-only surface for the isolated Control product. AccessGuard authenticates its dedicated bearer token. */
@Controller('spider-operations')
export class SpiderOperationsController {
  constructor(@Inject(ExternalProjectSpiderService) private readonly spider: ExternalProjectSpiderService) {}
  @Get('jobs') jobs(@Query('limit') limit?: string, @Query('after') after?: string) { return this.spider.operationsJobs(limit, after); }
  @Get('jobs/:id/logs') logs(@Param('id') id: string, @Query('after') after?: string) { return this.spider.operationsLogs(id, after); }
  @Post('jobs/:id/actions') action(@Param('id') id: string, @Body() body: Record<string, unknown>) { return this.spider.operationsAction(id, body); }
  @Get('jobs/:id/demands') demands(@Param('id') id: string) { return this.spider.operationsDemands(id); }
  @Post('jobs/:id/demands/:demandId/approve') approveDemand(@Param('id') id: string, @Param('demandId') demandId: string, @Body() body: Record<string, unknown>) { return this.spider.operationsApproveDemand(id, demandId, body); }
}
