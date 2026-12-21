import {createPublicKey,timingSafeEqual,verify as verifySignature,type JsonWebKey} from 'node:crypto';
import {verifiedSocialIdentity} from '../domain/social-login';
import type {OidcMetadata,OidcClaims,SocialFlow,SocialLoginReject,SocialOidcGateway,SocialProviderConfig,VerifiedSocialIdentity} from '../ports/social-login';

type OidcJwk=JsonWebKey&{kid?:string;alg?:string;use?:string};
const safeEqual=(left:string,right:string)=>{
  const a=Buffer.from(left),b=Buffer.from(right);
  return a.length===b.length&&a.length>0&&timingSafeEqual(a,b);
};
export class OidcSocialGateway implements SocialOidcGateway {
  private readonly metadataCache=new Map<string,{value:OidcMetadata;expires:number}>();
  private readonly pending=new Map<string,Promise<OidcMetadata>>();
  constructor(private readonly fetcher:typeof fetch,private readonly reject:SocialLoginReject){}
  async metadata(issuer:string):Promise<OidcMetadata>{
    const cached=this.metadataCache.get(issuer);
    if(cached&&cached.expires>Date.now())return cached.value;
    const existing=this.pending.get(issuer);
    if(existing)return existing;
    const load=this.loadMetadata(issuer);
    this.pending.set(issuer,load);
    try{return await load;}finally{this.pending.delete(issuer);}
  }
  private async loadMetadata(issuer: string): Promise<OidcMetadata> {
    let response: Response;
    try { response = await this.fetcher(`${issuer}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(10_000), headers: { Accept: "application/json" } }); }
    catch { return this.reject("O serviço de login social está indisponível.", 502); }
    if (!response.ok) return this.reject("Não foi possível carregar a configuração do provedor de login.", 502);
    const data = await response.json().catch(() => null) as Partial<OidcMetadata> | null;
    if (!data || data.issuer !== issuer || !data.authorization_endpoint || !data.token_endpoint || !data.jwks_uri)
      return this.reject("O provedor publicou uma configuração OpenID Connect inválida.", 502);
    for (const endpoint of [data.authorization_endpoint, data.token_endpoint, data.jwks_uri]) {
      let url:URL;
      try { url = new URL(endpoint); } catch { return this.reject("O provedor publicou endpoints inseguros.",502); }
      if (url.protocol !== "https:" || url.username || url.password) return this.reject("O provedor publicou endpoints inseguros.", 502);
    }
    const value = data as OidcMetadata;
    this.metadataCache.set(issuer, { value, expires: Date.now() + 5 * 60_000 });
    return value;
  }

  private async claims(idToken: unknown, metadata: OidcMetadata, clientId: string, nonce: string): Promise<VerifiedSocialIdentity> {
    if (typeof idToken !== "string") return this.reject("O provedor não confirmou a identidade.", 401);
    const [encodedHeader, encodedClaims, encodedSignature, ...extra] = idToken.split(".");
    if (!encodedHeader || !encodedClaims || !encodedSignature || extra.length) return this.reject("Resposta de identidade inválida.", 401);
    let header: { alg?: string; kid?: string }; let claims: OidcClaims;
    try { header = JSON.parse(Buffer.from(encodedHeader, "base64url").toString("utf8")); claims = JSON.parse(Buffer.from(encodedClaims, "base64url").toString("utf8")); }
    catch { return this.reject("Resposta de identidade inválida.", 401); }
    if (!header || !claims || !(header.alg === "RS256" || header.alg === "ES256") || !header.kid) return this.reject("Algoritmo de identidade não aceito.", 401);
    const response = await this.fetcher(metadata.jwks_uri, { signal: AbortSignal.timeout(10_000), headers: { Accept: "application/json" } }).catch(() => null);
    if (!response?.ok) return this.reject("Não foi possível validar a identidade do provedor.", 502);
    const jwks = await response.json().catch(()=>null) as { keys?: OidcJwk[] } | null;
    const jwk = Array.isArray(jwks?.keys) ? jwks.keys.find((key) => key && key.kid === header.kid && (!key.alg || key.alg === header.alg) && (!key.use || key.use === "sig")) : undefined;
    if (!jwk) return this.reject("Chave de assinatura do provedor não encontrada.", 401);
    let publicKey:ReturnType<typeof createPublicKey>;
    try{publicKey=createPublicKey({key:jwk,format:"jwk"});}catch{return this.reject("Chave de assinatura do provedor inválida.",401);}
    const valid = header.alg === "RS256"
      ? verifySignature("RSA-SHA256", Buffer.from(`${encodedHeader}.${encodedClaims}`), publicKey, Buffer.from(encodedSignature, "base64url"))
      : verifySignature("sha256", Buffer.from(`${encodedHeader}.${encodedClaims}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(encodedSignature, "base64url"));
    return verifiedSocialIdentity(claims,metadata,clientId,nonce,valid,Math.floor(Date.now()/1000),safeEqual,this.reject);
  }

  async identity(config:SocialProviderConfig,metadata:OidcMetadata,code:string,flow:SocialFlow):Promise<VerifiedSocialIdentity>{
    let tokenResponse: Response;
    try {
      tokenResponse = await this.fetcher(metadata.token_endpoint, {
        method: "POST", redirect:"error", signal: AbortSignal.timeout(10_000), headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: config.callback, client_id: config.clientId, client_secret: config.clientSecret, code_verifier: flow.code_verifier }),
      });
    } catch { return this.reject("O serviço de login social está indisponível.", 502); }
    if (!tokenResponse.ok) return this.reject("O provedor recusou a autenticação. Tente novamente.", 401);
    const tokens = await tokenResponse.json().catch(()=>null) as { id_token?: unknown } | null;
    return this.claims(tokens?.id_token, metadata, config.clientId, flow.nonce);
  }
}
