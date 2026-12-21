import type {OidcClaims,OidcMetadata,SocialLoginReject,SocialProviderConfig,VerifiedSocialIdentity} from '../ports/social-login';

export function socialProviderName(input:string,reject:SocialLoginReject){
  const provider=input.trim().toLowerCase();
  if(!/^[a-z][a-z0-9_-]{1,39}$/.test(provider))return reject("Provedor de login inválido.",404);
  return provider;
}
export function validSocialCallback(state:unknown,code:unknown):boolean{
  return typeof state==="string"&&/^[A-Za-z0-9_-]{40,60}$/.test(state)&&typeof code==="string"&&code.length>=8&&code.length<=4096;
}
export function socialAuthorization(config:SocialProviderConfig,metadata:OidcMetadata,flow:{state:string;nonce:string;challenge:string}){
  const authorize=new URL(metadata.authorization_endpoint);
  authorize.search=new URLSearchParams({
    client_id:config.clientId,response_type:"code",redirect_uri:config.callback,
    scope:config.provider==="apple"?"openid email name":"openid email profile",state:flow.state,nonce:flow.nonce,
    code_challenge:flow.challenge,code_challenge_method:"S256",...(config.provider==="apple"?{response_mode:"form_post"}:{}),
  }).toString();
  return {url:authorize.toString()};
}
export function verifiedSocialIdentity(claims:OidcClaims,metadata:OidcMetadata,clientId:string,nonce:string,validSignature:boolean,now:number,nonceMatches:(actual:string,expected:string)=>boolean,reject:SocialLoginReject):VerifiedSocialIdentity{
  const audiences=Array.isArray(claims.aud)?claims.aud:[claims.aud];
  if(!validSignature||claims.iss!==metadata.issuer||!audiences.includes(clientId)
    ||(audiences.length>1&&claims.azp!==clientId)||!Number.isFinite(claims.exp)||Number(claims.exp)<=now
    ||!Number.isFinite(claims.iat)||Number(claims.iat)>now+60||!nonceMatches(String(claims.nonce||""),nonce)
    ||typeof claims.sub!=="string"||!claims.sub||typeof claims.email!=="string"
    ||!(claims.email_verified===true||claims.email_verified==="true")||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claims.email))
    return reject("A identidade ou o e-mail não pôde ser confirmado pelo provedor.",401);
  return {issuer:metadata.issuer,subject:claims.sub,email:claims.email.trim().toLowerCase()};
}
