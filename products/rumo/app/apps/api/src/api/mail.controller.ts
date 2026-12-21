import { Body, Controller, Get, Inject, Param, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { FeaturesService } from '../features';
import { GoogleCredentials, GOOGLE_MAIL_SCOPES } from '../google/credentials';
import { googleRedirectUri } from '../google/redirect-uri';
import { MailService } from '../adapters/mail';
@Controller('mail')
export class MailController {
  constructor(
    @Inject(MailService) private service: MailService,
    @Inject(FeaturesService) private features: FeaturesService,
    @Inject(GoogleCredentials) private google: GoogleCredentials,
  ) {}
  @Get('providers') catalog() {
    return this.service.catalog();
  }
  @Get('connections') connections(@Req() req: Request, @Query('provider') provider?: string) {
    return this.service.connections(this.features.user(req), provider);
  }
  @Get('gmail/oauth/start') gmailStart(@Req() req: Request) {
    return this.google.start(this.features.user(req), 'gmail', GOOGLE_MAIL_SCOPES, googleRedirectUri('gmail'));
  }
  @Get('gmail/oauth/callback') async gmailCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Res() response: Response,
  ) {
    try {
      await this.google.complete(code, state, 'gmail');
      response.redirect(`${process.env.WEB_ORIGIN || 'http://localhost:3000'}/plugins?configure=gmail&connected=true`);
    } catch (error) {
      response.redirect(
        `${process.env.WEB_ORIGIN || 'http://localhost:3000'}/plugins?configure=gmail&error=${encodeURIComponent((error as Error).message)}`,
      );
    }
  }
  @Get(':provider/threads') list(
    @Req() req: Request,
    @Param('provider') provider: string,
    @Query('connectionId') connection: string,
    @Query('q') query?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.service.list(this.features.user(req), provider, connection, query, cursor);
  }
  @Get(':provider/threads/:id') thread(
    @Req() req: Request,
    @Param('provider') provider: string,
    @Param('id') thread: string,
    @Query('connectionId') connection: string,
  ) {
    return this.service.thread(this.features.user(req), provider, connection, thread);
  }
  @Get(':provider/messages/:id') message(
    @Req() req: Request,
    @Param('provider') provider: string,
    @Param('id') message: string,
    @Query('connectionId') connection: string,
  ) {
    return this.service.message(this.features.user(req), provider, connection, message);
  }
  @Post(':provider/drafts') draft(
    @Req() req: Request,
    @Param('provider') provider: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.compose(this.features.user(req), provider, body.connectionId, 'draft', body);
  }
  @Post(':provider/send') send(
    @Req() req: Request,
    @Param('provider') provider: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.compose(this.features.user(req), provider, body.connectionId, 'send', body);
  }
  @Post(':provider/reply') reply(
    @Req() req: Request,
    @Param('provider') provider: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.compose(this.features.user(req), provider, body.connectionId, 'reply', body);
  }
  @Post('resources/link') link(@Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.service.link(this.features.user(req), body);
  }
  @Post('resources/create-card') createCard(@Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.service.createCard(this.features.user(req), body);
  }
}
