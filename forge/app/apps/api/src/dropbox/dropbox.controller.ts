import {Body,Controller,Get,Inject,Param,Post,Query,Req,Res} from '@nestjs/common';
import type {Request,Response} from 'express';
import {FeaturesService} from '../features';
import {DropboxPlugin} from '../adapters/dropbox-plugin';
import {rejectIntegration} from '../adapters/external-integration-http';
import {integrationId,dropboxPath} from '../domain/external-integration-input';

const uid=(value:unknown,label='ID')=>integrationId(value,label,rejectIntegration);
const path=(input:unknown,required=false)=>dropboxPath(input,required,rejectIntegration);

@Controller("dropbox")
export class DropboxController {
  constructor(@Inject(DropboxPlugin) private dropbox: DropboxPlugin, @Inject(FeaturesService) private features: FeaturesService) {}
  @Get("status") async status(@Req() req: Request) { return { configured: this.dropbox.configured(), connections: await this.dropbox.connections(this.features.user(req)) }; }
  @Get("oauth/start") start(@Req() req: Request) { return this.dropbox.oauthUrl(this.features.user(req)); }
  @Get("oauth/callback") async callback(@Query("code") code: string, @Query("state") state: string, @Res() response: Response) { try { await this.dropbox.oauthCallback(code, state); response.redirect(`${process.env.WEB_ORIGIN || "http://localhost:3000"}/plugins?configure=dropbox&connected=true`); } catch (error) { response.redirect(`${process.env.WEB_ORIGIN || "http://localhost:3000"}/plugins?configure=dropbox&error=${encodeURIComponent((error as Error).message)}`); } }
  @Get("files") files(@Req() req: Request, @Query("connectionId") connection: string, @Query("path") folderPath?: string) { return this.dropbox.listFolder(this.features.user(req), uid(connection, "Conexão"), folderPath || ""); }
  @Get("search") search(@Req() req: Request, @Query("connectionId") connection: string, @Query("query") query: string) { return this.dropbox.search(this.features.user(req), uid(connection, "Conexão"), query); }
  @Post("cards/:cardId/link") link(@Req() req: Request, @Param("cardId") cardId: string, @Body() body: Record<string, unknown>) { return this.dropbox.link(this.features.user(req), uid(body.connectionId, "Conexão"), uid(cardId, "Cartão"), path(body.path, true)); }
}
