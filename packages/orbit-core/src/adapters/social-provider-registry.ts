import {socialProviderName} from '../domain/social-login';
import type {SocialLoginReject,SocialProviderRegistry} from '../ports/social-login';

export class EnvironmentSocialProviderRegistry implements SocialProviderRegistry {
  constructor(private readonly env:NodeJS.ProcessEnv,private readonly reject:SocialLoginReject){}
  config(input: string) {
    const provider = socialProviderName(input,this.reject);
    const enabled = (this.env.ORBIT_SOCIAL_PROVIDERS || "").split(",").map((value) => value.trim().toLowerCase());
    const prefix = `ORBIT_OAUTH_${provider.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_`;
    const clientId = this.env[`${prefix}CLIENT_ID`]?.trim();
    const clientSecret = this.env[`${prefix}CLIENT_SECRET`];
    const issuer = this.env[`${prefix}ISSUER`]?.trim().replace(/\/$/, "");
    if (!enabled.includes(provider) || !clientId || !clientSecret || !issuer)
      return this.reject("Este provedor de login não está configurado.", 404);
    let issuerUrl: URL;
    try { issuerUrl = new URL(issuer); } catch { return this.reject("Configuração de login social inválida.", 503); }
    if (issuerUrl.protocol !== "https:" || issuerUrl.username || issuerUrl.password || issuerUrl.search || issuerUrl.hash)
      return this.reject("O emissor do login social precisa usar uma URL HTTPS válida.", 503);
    const apiOrigin = this.env.API_PUBLIC_URL || "";
    let callback: URL;
    try { callback = new URL(`/auth/social/${provider}/callback`, apiOrigin); } catch { return this.reject("Configure API_PUBLIC_URL para habilitar login social.", 503); }
    if (callback.protocol !== "https:" && !["localhost", "127.0.0.1", "::1"].includes(callback.hostname))
      return this.reject("API_PUBLIC_URL precisa usar HTTPS para login social fora do ambiente local.", 503);
    return { provider, clientId, clientSecret, issuer, callback: callback.toString() };
  }

  list() {
    const providers = (this.env.ORBIT_SOCIAL_PROVIDERS || "").split(",").map((value) => value.trim()).filter(Boolean);
    return { providers: [...new Set(providers)].flatMap((provider) => {
      try { const config = this.config(provider); return [{ id: config.provider, name: config.provider === "google" ? "Google" : config.provider === "microsoft" ? "Microsoft" : config.provider === "apple" ? "Apple" : config.provider }]; }
      catch { return []; }
    }) };
  }

}
