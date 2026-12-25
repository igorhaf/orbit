const sensitive=/(^|\/)(\.env(?:\..*)?|\.git|\.ssh|\.codex|node_modules|(?:.*\.)?(?:pem|key|p12|pfx)|credentials(?:\..*)?|auth\.json)(\/|$)/i;
export function isReservedExecutionPath(path:string){return sensitive.test(path.replaceAll('\\','/'));}

export const sensitiveExecutionKey=/(?:password|secret|token|credential|api[_-]?key|authorization|private[_-]?key|database_url)/i;
// Environment names also include vendor-specific prefixes such as ORBIT_SIGNING_KEY.
const sensitiveEnvironmentKey=/(?:password|secret|token|credential|key|authorization|database_url)/i;
const providerToken=/\b(?:sk-|ghp_|glpat-|xox[baprs]-)[A-Za-z0-9_-]{12,}/gi;
const authorization=/\b(Bearer|authorization["']?\s*[:=]\s*["']?Basic)\s+[A-Za-z0-9._~+/-]+=*/gi;
const privateKey=/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/gi;
const assignment=/(?<![\w.-])([\w.-]*(?:password|secret|token|credential|api[_-]?key|authorization|private[_-]?key|database_url)["']?\s*[:=]\s*)("(?:\\.|[^"\\])*(?:"|$)|'(?:\\.|[^'\\])*(?:'|$)|[^\s,"';]+)/gi;

export function containsSecretText(value:string,environment:Readonly<Record<string,string|undefined>>){
  // Orbit card links carry a non-authorizing selection UUID. Board access still
  // requires membership, so this one exact internal URL shape is not a secret.
  const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  const internalCardUrl=new RegExp(`(^|[\\s(])(/board/${uuid}\\?card=${uuid}&)token=${uuid}(?=$|[\\s)#])`,'gi');
  const text=value.replace(internalCardUrl,'$1$2selection=[card]');
  return [privateKey,providerToken,authorization,assignment].some(pattern=>text.search(pattern)>=0) ||
    Object.entries(environment).some(([key,secret])=>sensitiveEnvironmentKey.test(key)&&Boolean(secret&&secret.length>=8&&text.includes(secret)));
}
/** Context compilation must budget the complete redacted material, never a silent prefix. */
export function redactContext(value:string,environment:Readonly<Record<string,string|undefined>>){
  let text=value;
  for(const [key,secret] of Object.entries(environment)){
    if(sensitiveEnvironmentKey.test(key)&&secret&&secret.length>=8)text=text.split(secret).join('[REDACTED]');
  }
  return text.replace(privateKey,'[REDACTED]')
    .replace(authorization,'$1 [REDACTED]')
    .replace(providerToken,'[REDACTED]')
    .replace(assignment,(_match,prefix:string,body:string)=>{
      const quote=body.startsWith('"')||body.startsWith("'")?body[0]:'';
      return prefix+quote+'[REDACTED]'+quote;
    });
}
