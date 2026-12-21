const sensitive=/(^|\/)(\.env(?:\..*)?|\.git|\.ssh|\.codex|node_modules|(?:.*\.)?(?:pem|key|p12|pfx)|credentials(?:\..*)?|auth\.json)(\/|$)/i;
export function isReservedExecutionPath(path:string){return sensitive.test(path.replaceAll('\\','/'));}

export function containsSecretText(value:string,environment:Readonly<Record<string,string|undefined>>){
  // Orbit card links carry a non-authorizing selection UUID. Board access still
  // requires membership, so this one exact internal URL shape is not a secret.
  const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  const internalCardUrl=new RegExp(`(^|[\\s(])(/board/${uuid}\\?card=${uuid}&)token=${uuid}(?=$|[\\s)#])`,'gi');
  const text=value.replace(internalCardUrl,'$1$2selection=[card]');
  if(/(?:-----BEGIN .*PRIVATE KEY-----|\b(?:sk-|ghp_|glpat-|xox[baprs]-)[A-Za-z0-9_-]{12,}|\bBearer\s+[A-Za-z0-9._-]{10,}|\b(?:[\w.-]*(?:password|secret|token|api[_-]?key|authorization|private[_-]?key))['"]?\s*[:=]\s*['"]?[^\s,'";]+)/i.test(text))return true;
  return Object.entries(environment).some(([key,secret])=>/(?:PASSWORD|TOKEN|SECRET|KEY|DATABASE_URL)/i.test(key)&&Boolean(secret&&secret.length>=8&&text.includes(secret)));
}
/** Context compilation must budget the complete redacted material, never a silent prefix. */
export function redactContext(value:string,environment:Readonly<Record<string,string|undefined>>){
  let text=value.replace(/(?:Bearer\s+)[\w.-]+/gi,'Bearer [REDACTED]').replace(/\b(?:sk-|ghp_|glpat-|xox[baprs]-)[A-Za-z0-9_-]{12,}/gi,'[REDACTED]').replace(/(?<![\w.-])((?:[\w.-]*(?:password|secret|token|api[_-]?key|authorization|private[_-]?key))["']?\s*[:=]\s*["']?)[^\s,"';]+/gi,'$1[REDACTED]');
  for(const [key,secret] of Object.entries(environment))if(/PASSWORD|TOKEN|SECRET|KEY|DATABASE_URL/i.test(key)&&secret&&secret.length>=8)text=text.split(secret).join('[REDACTED]');
  return text;
}
