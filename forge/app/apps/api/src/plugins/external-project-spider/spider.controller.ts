import { Body, Controller, Get, Inject, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { FeaturesService } from '../../features';
import { ExternalProjectSpiderService } from './spider.service';

@Controller('external-project-spider')
export class ExternalProjectSpiderController {
  constructor(@Inject(FeaturesService) private readonly features: FeaturesService, @Inject(ExternalProjectSpiderService) private readonly spider: ExternalProjectSpiderService) {}
  @Get('jobs') list(@Req() request: Request, @Query('workspace_id') workspace: string) { return this.spider.listJobs(this.features.user(request), workspace); }
  @Post('jobs') create(@Req() request: Request, @Body() body: Record<string, unknown>) { return this.spider.createJob(this.features.user(request), body); }
  @Get('jobs/:id') get(@Req() request: Request, @Param('id') id: string) { return this.spider.getJob(this.features.user(request), id); }
  @Post('jobs/:id/crawl') start(@Req() request: Request, @Param('id') id: string) { return this.spider.start(this.features.user(request), id); }
  @Post('jobs/:id/ai-drafts') draft(@Req() request: Request, @Param('id') id: string) { return this.spider.draftIclinicDemands(this.features.user(request), id); }
  @Post('evidence/:id/review') reviewEvidence(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.spider.reviewEvidence(this.features.user(request), id, body); }
  @Post('demands/:id/review') reviewDemand(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.spider.reviewDemand(this.features.user(request), id, body); }
}
