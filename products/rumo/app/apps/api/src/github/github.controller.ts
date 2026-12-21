import {Body,Controller,Get,Inject,Param,Post,Query,Req,Res,Headers,RawBodyRequest} from '@nestjs/common';
import type {Request,Response} from 'express';
import {FeaturesService} from '../features';
import {GitHubPlugin} from '../adapters/github-plugin';
import {rejectIntegration} from '../adapters/external-integration-http';
import {integrationId,githubRepository,githubNumber} from '../domain/external-integration-input';

const uid=(value:unknown,label='ID')=>integrationId(value,label,rejectIntegration);
const repo=(input:unknown)=>githubRepository(input,rejectIntegration);
const number=(input:unknown,label:string)=>githubNumber(input,label,rejectIntegration);

@Controller("github")
export class GitHubController {
  constructor(@Inject(GitHubPlugin) private github: GitHubPlugin, @Inject(FeaturesService) private features: FeaturesService) {}
  @Get("status") async status(@Req() req: Request) { return { configured:this.github.configured(), connections:await this.github.connections(this.features.user(req)) }; }
  @Get("oauth/start") start(@Req() req: Request) { return this.github.oauthUrl(this.features.user(req)); }
  @Get("oauth/callback") async callback(@Query("code") code:string,@Query("state") state:string,@Res() response:Response) { try { await this.github.oauthCallback(code,state); response.redirect(`${process.env.WEB_ORIGIN||"http://localhost:3000"}/plugins?configure=github&connected=true`); } catch(error) { response.redirect(`${process.env.WEB_ORIGIN||"http://localhost:3000"}/plugins?configure=github&error=${encodeURIComponent((error as Error).message)}`); } }
  @Get("repositories") repositories(@Req() req:Request,@Query("connectionId") connection:string) { return this.github.repositories(this.features.user(req),uid(connection,"Conexão")); }
  @Post("cards/:cardId/issues") issue(@Req() req:Request,@Param("cardId") card:string,@Body() body:Record<string,unknown>) { return this.github.cardToIssue(this.features.user(req),uid(body.connectionId,"Conexão"),uid(card,"Cartão"),repo(body.repository)); }
  @Post("cards/:cardId/pull-requests") pull(@Req() req:Request,@Param("cardId") card:string,@Body() body:Record<string,unknown>) { return this.github.cardToPullRequest(this.features.user(req),uid(body.connectionId,"Conexão"),uid(card,"Cartão"),body); }
  @Post("cards/:cardId/link") link(@Req() req:Request,@Param("cardId") card:string,@Body() body:Record<string,unknown>) { const type=body.resourceType==='pull_request'?'pull_request':'issue'; return this.github.link(this.features.user(req),uid(body.connectionId,"Conexão"),uid(card,"Cartão"),type,repo(body.repository),number(body.number,type)); }
  @Post("webhook") webhook(@Req() req:RawBodyRequest<Request>,@Headers("x-hub-signature-256") signature?:string,@Headers("x-github-delivery") delivery?:string,@Headers("x-github-event") event?:string) { return this.github.webhook(req.rawBody||Buffer.from(JSON.stringify(req.body)),signature,delivery,event,req.body as Record<string,unknown>); }
}
