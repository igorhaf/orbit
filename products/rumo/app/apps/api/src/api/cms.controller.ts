import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query, Req, HttpException } from '@nestjs/common';
import type { Request } from 'express';
import type { EntryInput } from '../ports/cms';
import { CmsService } from '../adapters/cms';
type ActorRequest = Request & { orbitActor?: string };
const fail = (message: string, status = 400): never => {
  throw new HttpException({ message }, status);
};
@Controller()
export class CmsController {
  constructor(@Inject(CmsService) private cms: CmsService) {}
  private actor(req: ActorRequest) {
    if (!req.orbitActor) return fail('Autenticação necessária.', 401);
    return req.orbitActor;
  }
  @Get('site/entries') entries(@Query('kind') kind?: string) {
    return this.cms.list(kind);
  }
  @Get('site/entries/:id') entry(@Param('id') entryId: string) {
    return this.cms.get(entryId);
  }
  @Post('site/entries') create(@Req() req: ActorRequest, @Body() body: EntryInput) {
    return this.cms.save(this.actor(req), body);
  }
  @Patch('site/entries/:id') update(@Req() req: ActorRequest, @Param('id') entryId: string, @Body() body: EntryInput) {
    return this.cms.save(this.actor(req), body, entryId);
  }
  @Delete('site/entries/:id') remove(@Param('id') entryId: string) {
    return this.cms.remove(entryId);
  }
  @Get('site/entries/:id/revisions') revisions(@Param('id') entryId: string) {
    return this.cms.revisions(entryId);
  }
  @Get('site/public/:slug') publicPage(@Param('slug') slug: string) {
    return this.cms.published(slug);
  }
  @Get('site/public/navigation/:location') publicNavigation(@Param('location') location: string) {
    return this.cms.publicMenu(location);
  }
  @Get('site/media') media() {
    return this.cms.listMedia();
  }
  @Post('site/media') addMedia(@Req() req: ActorRequest, @Body() body: Record<string, unknown>) {
    return this.cms.media(this.actor(req), body);
  }
  @Get('site/taxonomies') taxonomies() {
    return this.cms.listTaxonomy();
  }
  @Post('site/taxonomies') addTaxonomy(@Body() body: Record<string, unknown>) {
    return this.cms.taxonomy(body);
  }
  @Get('site/navigation') menus() {
    return this.cms.listMenus();
  }
  @Post('site/navigation') saveMenu(@Body() body: Record<string, unknown>) {
    return this.cms.menu(body);
  }
  @Post('site/navigation/:id/items') addMenuItem(@Param('id') menuId: string, @Body() body: Record<string, unknown>) {
    return this.cms.menuItem(menuId, body);
  }
  @Get('site/templates') templates() {
    return this.cms.templates();
  }
  @Post('site/templates') saveTemplate(@Body() body: Record<string, unknown>) {
    return this.cms.saveTemplate(body);
  }
}
