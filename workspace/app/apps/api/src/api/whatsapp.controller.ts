import { Body, Controller, Get, HttpCode, Inject, Patch, Post, Query, Req, RawBodyRequest } from '@nestjs/common';
import { Request } from 'express';
import { FeaturesService } from '../features';
import { MetaWhatsAppAssistantService } from '../adapters/whatsapp';
import { WEBHOOK } from '../domain/whatsapp';
@Controller()
export class MetaWhatsAppAssistantController {
  constructor(
    @Inject(MetaWhatsAppAssistantService) private service: MetaWhatsAppAssistantService,
    @Inject(FeaturesService) private features: FeaturesService,
  ) {}
  @Get(WEBHOOK) async verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    return this.service.verify(mode, token, challenge);
  }
  @Post(WEBHOOK) @HttpCode(200) receive(@Req() request: RawBodyRequest<Request>) {
    return this.service.receive(request);
  }
  @Get('plugins/meta-whatsapp-assistant/configuration') settings(@Req() req: Request) {
    return this.service.settings(this.features.user(req));
  }
  @Get('plugins/meta-whatsapp-assistant/options') options(@Req() req: Request) {
    return this.service.options(this.features.user(req));
  }
  @Patch('plugins/meta-whatsapp-assistant/configuration') save(@Req() req: Request, @Body() body: unknown) {
    return this.service.save(this.features.user(req), body);
  }
}
