import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { FeaturesService } from '../features';

import { PlannerPlugin } from '../adapters/planner';
import type { Input } from '../ports/planner';
@Controller()
export class PlannerController {
  constructor(
    @Inject(PlannerPlugin) private planner: PlannerPlugin,
    @Inject(FeaturesService) private features: FeaturesService,
  ) {}
  @Get('planner') workspace(@Req() req: Request, @Query('board_id') boardId?: string) {
    return this.planner.workspace(this.features.user(req), boardId);
  }
  @Post('planner/focus-events') focus(@Req() req: Request, @Body() body: Input) {
    return this.planner.createFocus(this.features.user(req), body);
  }
  @Post('planner/focus-events/:id/cards/:cardId') link(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('cardId') cardId: string,
  ) {
    return this.planner.linkFocus(this.features.user(req), id, cardId);
  }
  @Delete('planner/focus-events/:id/cards/:cardId') unlink(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('cardId') cardId: string,
  ) {
    return this.planner.unlinkFocus(this.features.user(req), id, cardId);
  }
  @Post('ai/schedule') aiSchedule(@Req() req: Request, @Body() body: Input) {
    return this.planner.aiSchedule(this.features.user(req), body);
  }
  @Post('planner/rules') createRule(@Req() req: Request, @Body() body: Input) {
    return this.planner.createRule(this.features.user(req), body);
  }
  @Patch('planner/rules/:id') updateRule(@Req() req: Request, @Param('id') id: string, @Body() body: Input) {
    return this.planner.updateRule(this.features.user(req), id, body);
  }
  @Delete('planner/rules/:id') deleteRule(@Req() req: Request, @Param('id') id: string) {
    return this.planner.deleteRule(this.features.user(req), id);
  }
  @Post('planner/focus-blocks') createBlock(@Req() req: Request, @Body() body: Input) {
    return this.planner.createFocusBlock(this.features.user(req), body);
  }
  @Post('planner/suggestions/:id/resolve') resolve(@Req() req: Request, @Param('id') id: string, @Body() body: Input) {
    return this.planner.resolveSuggestion(this.features.user(req), id, body);
  }
}
