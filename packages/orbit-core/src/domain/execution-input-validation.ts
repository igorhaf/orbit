export function noSecrets(value:unknown){
  if(!value||typeof value!=='object')return;
  for(const [key,item] of Object.entries(value)){
    if(/(?:password|secret|token|credential|api[_-]?key|authorization|private[_-]?key)/i.test(key))throw new Error('Credenciais não podem ser armazenadas no cartão. Configure-as no servidor.');
    if(typeof item==='string'&&/(?:-----BEGIN .*PRIVATE KEY-----|\b(?:sk-|ghp_)[A-Za-z0-9_-]{15,}|\bBearer\s+[A-Za-z0-9._-]{10,})/.test(item))throw new Error('Remova a credencial da configuração.');
    noSecrets(item);
  }
}

export const stringList=(value:unknown,name:string):string[]=>{if(value===undefined)return [];if(!Array.isArray(value)||value.length>30||value.some(x=>typeof x!=='string'||x.length>1000))throw new Error(`${name}: lista inválida.`);return [...new Set(value)] as string[]};
