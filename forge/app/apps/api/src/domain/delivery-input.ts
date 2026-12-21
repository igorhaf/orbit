export const uid=(value:unknown)=>{if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))throw new Error('ID inválido.');return value};
export const txt=(value:unknown,label:string,max=300)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new Error(`${label} inválido.`);return value.trim()};
export const record=(value:unknown):Record<string,unknown>=>{if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Objeto inválido.');return value as Record<string,unknown>};
export function gitRemoteUrl(value:unknown){
  const url=txt(value,'URL',1000);
  if(/^[A-Za-z0-9._-]+@[A-Za-z0-9._-]+:[A-Za-z0-9._/~+-]+$/.test(url))return url;
  try{
    const parsed=new URL(url);
    if(!['https:','ssh:'].includes(parsed.protocol)||!parsed.hostname||!parsed.pathname||parsed.pathname==='/'||parsed.password||parsed.search||parsed.hash||parsed.protocol==='https:'&&parsed.username)throw new Error('invalid');
    return url;
  }catch{throw new Error('URL Git deve ser HTTPS ou SSH sem segredo embutido.')}
}
export function noInlineSecrets(value:unknown){
  if(typeof value==='string'){if(/-----BEGIN .*PRIVATE KEY-----|\b(?:ghp_|sk-)[A-Za-z0-9_-]{15,}|\bBearer\s+[A-Za-z0-9._-]{10,}/.test(value))throw new Error('Segredo literal não permitido.');return}
  if(!value||typeof value!=='object')return;
  for(const [key,item] of Object.entries(value)){if(/(?:password|secret|token|privateKey|authorization)/i.test(key)&&!key.endsWith('Id'))throw new Error('Use credentialId em vez de segredo literal.');noInlineSecrets(item)}
}

