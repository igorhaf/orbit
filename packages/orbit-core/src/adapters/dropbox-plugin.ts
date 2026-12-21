import {HttpException,Inject,Injectable,Optional} from '@nestjs/common';
import {Db} from '../db';
import {SecretVault} from '../secrets';
import {FeaturesService} from '../features';
import {publicApiUrl} from '../public-api-url';
import {INTEGRATION_OBSERVER,observedJsonRequest,type IntegrationObserver} from '../plugins/integration-observation';
import {DropboxClient} from '../dropbox/dropbox.client';
import {PostgresExternalIntegrationStore} from '../infrastructure/external-integration-store';
import {ExternalIntegrationAuthorization} from '../application/external-integration-authorization';
import {DropboxUseCases} from '../application/dropbox-integration';
import {integrationOAuthState,rejectIntegration} from './external-integration-http';
import type {ExternalOAuthProvider} from '../ports/external-integration';

type Account = { account_id: string; name: { display_name: string }; email?: string };

function oauthProvider(vault:SecretVault,observer?:IntegrationObserver):ExternalOAuthProvider{
 return {
  configured() { return Boolean(process.env.DROPBOX_CLIENT_ID && process.env.DROPBOX_CLIENT_SECRET); },
  authorization(state:string) {
    const clientId = process.env.DROPBOX_CLIENT_ID;
    if (!clientId) throw new HttpException("Dropbox não configurado.", 503);
    const redirect = process.env.DROPBOX_REDIRECT_URI || `${publicApiUrl()}/dropbox/oauth/callback`;
    const params = new URLSearchParams({ client_id: clientId, response_type: "code", redirect_uri: redirect, state, token_access_type: "offline", scope: "account_info.read files.metadata.read sharing.read sharing.write" });
    return { redirectUri:redirect,url: `https://www.dropbox.com/oauth2/authorize?${params}` };
  },
  async exchange(code:string,redirectUri:string) {
    const clientId = process.env.DROPBOX_CLIENT_ID || "", clientSecret = process.env.DROPBOX_CLIENT_SECRET || "";
    const token = await observedJsonRequest(observer, "dropbox", "https://api.dropboxapi.com/oauth2/token", { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, grant_type: "authorization_code", redirect_uri: redirectUri }) }, async (response, json) => {
      const token = await json().catch(() => ({})) as { access_token?: string; refresh_token?: string; expires_in?: number; error_description?: string };
      if (!response.ok || !token.access_token || !token.refresh_token) throw new HttpException(token.error_description || "Falha ao autorizar Dropbox.", 400);
      return token;
    }, { sensitive: true });
    const account = await observedJsonRequest(observer, "dropbox", "https://api.dropboxapi.com/2/users/get_current_account", { method: "POST", headers: { Authorization: `Bearer ${token.access_token}` } }, async (response, json) => {
      const account = await json().catch(() => ({})) as Account;
      if (!response.ok || !account.account_id) throw new HttpException("Não foi possível obter a conta Dropbox.", 400);
      return account;
    }, { sensitive: true });
    const credentials = vault.seal({ access_token: token.access_token, refresh_token: token.refresh_token, expires_at: Date.now() + (token.expires_in || 14_400) * 1000 });
    return {externalId:account.account_id,displayName:account.name.display_name || account.email || "Dropbox",credentials,metadata:{email:account.email || null}};
  }
 };
}

@Injectable()
export class DropboxPlugin extends DropboxUseCases {
  constructor(@Inject(Db) db:Db,@Inject(SecretVault) vault:SecretVault,@Inject(DropboxClient) client:DropboxClient,@Inject(FeaturesService) features:FeaturesService,@Optional() @Inject(INTEGRATION_OBSERVER) observer?:IntegrationObserver){
    const store=new PostgresExternalIntegrationStore(db);
    super(store,client,(cardId,ownerId)=>features.cardBoard(cardId,ownerId),new ExternalIntegrationAuthorization('dropbox',store,oauthProvider(vault,observer),integrationOAuthState,rejectIntegration),rejectIntegration);
  }
}
