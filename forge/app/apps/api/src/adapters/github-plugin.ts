import {HttpException,Inject,Injectable,Optional} from '@nestjs/common';
import {Db} from '../db';
import {SecretVault} from '../secrets';
import {FeaturesService} from '../features';
import {publicApiUrl} from '../public-api-url';
import {INTEGRATION_OBSERVER,observedJsonRequest,type IntegrationObserver} from '../plugins/integration-observation';
import {GitHubClient} from '../github/github.client';
import {PostgresExternalIntegrationStore} from '../infrastructure/external-integration-store';
import {ExternalIntegrationAuthorization} from '../application/external-integration-authorization';
import {GitHubUseCases} from '../application/github-integration';
import {integrationOAuthState,rejectIntegration} from './external-integration-http';
import type {ExternalOAuthProvider} from '../ports/external-integration';
import {createHmac,timingSafeEqual} from 'node:crypto';

function verifyWebhook(raw:Uint8Array,signature?:string,delivery?:string,event?:string){
  const secret=process.env.GITHUB_WEBHOOK_SECRET;
  if(!secret||!signature||!delivery||!event)throw new HttpException("Webhook GitHub não autorizado.",401);
  const expected=`sha256=${createHmac("sha256",secret).update(raw).digest("hex")}`,left=Buffer.from(expected),right=Buffer.from(signature);
  if(left.length!==right.length||!timingSafeEqual(left,right))throw new HttpException("Assinatura GitHub inválida.",401);
  return {delivery,event};
}

function oauthProvider(vault:SecretVault,observer?:IntegrationObserver):ExternalOAuthProvider{
 return {
  configured() { return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && process.env.GITHUB_WEBHOOK_SECRET); },
  authorization(state:string) {
    if (!process.env.GITHUB_CLIENT_ID) throw new HttpException("GitHub App não configurado.", 503);
    const redirect = `${publicApiUrl()}/github/oauth/callback`;
    return { redirectUri:redirect,url: `https://github.com/login/oauth/authorize?${new URLSearchParams({ client_id: process.env.GITHUB_CLIENT_ID, redirect_uri: redirect, state })}` };
  },
  async exchange(code:string,redirectUri:string) {
    const tokens = await observedJsonRequest(observer, "github", "https://github.com/login/oauth/access_token", { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: process.env.GITHUB_CLIENT_ID || "", client_secret: process.env.GITHUB_CLIENT_SECRET || "", code, redirect_uri: redirectUri }) }, async (response, json) => {
      const tokens = await json() as { access_token?: string; refresh_token?: string; expires_in?: number; error_description?: string };
      if (!response.ok || !tokens.access_token) throw new HttpException(tokens.error_description || "Falha ao autorizar GitHub.", 400);
      return tokens;
    }, { sensitive: true });
    const account = await observedJsonRequest(observer, "github", "https://api.github.com/user", { headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${tokens.access_token}`, "X-GitHub-Api-Version": "2026-03-10", "User-Agent": "Orbit" } }, async (response, json) => {
      if (!response.ok) throw new HttpException("Não foi possível obter a conta GitHub.", 400);
      const account = await json() as { id: number; login: string; name?: string };
      return account;
    }, { sensitive: true });
    const credentials = vault.seal({ access_token: tokens.access_token, refresh_token: tokens.refresh_token, expires_at: tokens.expires_in ? Date.now() + tokens.expires_in * 1000 : undefined });
    return {externalId:String(account.id),displayName:account.name || account.login,credentials,metadata:{login:account.login,authType:"github_app_user"}};
  }
 };
}

@Injectable()
export class GitHubPlugin extends GitHubUseCases {
  constructor(@Inject(Db) db:Db,@Inject(SecretVault) vault:SecretVault,@Inject(GitHubClient) client:GitHubClient,@Inject(FeaturesService) features:FeaturesService,@Optional() @Inject(INTEGRATION_OBSERVER) observer?:IntegrationObserver){
    const store=new PostgresExternalIntegrationStore(db);
    super(store,client,(cardId,ownerId)=>features.cardBoard(cardId,ownerId),new ExternalIntegrationAuthorization('github',store,oauthProvider(vault,observer),integrationOAuthState,rejectIntegration),rejectIntegration,verifyWebhook);
  }
}
