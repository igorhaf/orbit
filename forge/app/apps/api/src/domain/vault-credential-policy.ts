export type VaultCredential={id:string;name:string;constant?:string;value:string};
const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
export function validateCredentials(value:unknown,reject:(message:string,status:number)=>never):VaultCredential[]{
  if(value===undefined)return [];
  if(!Array.isArray(value))return reject('Campos do cofre inválidos.',400);
  const ids=new Set<string>();
  return value.map(row=>{
    if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(key=>!['id','name','constant','value'].includes(key)))return reject('Campo do cofre inválido.',400);
    const entry=row as VaultCredential;
    if(typeof entry.id!=='string'||!new RegExp(`^${uuid}$`,'i').test(entry.id)||ids.has(entry.id)||typeof entry.name!=='string'||entry.name.length>300||entry.constant!==undefined&&(typeof entry.constant!=='string'||entry.constant.length>120)||typeof entry.value!=='string'||entry.value.length>20000)return reject('Nome ou valor do cofre inválido.',400);
    const constant=(entry.constant||'').trim();
    if(constant&&!/^[A-Za-z_][A-Za-z0-9_]*$/.test(constant))return reject('A constante deve usar letras, números e sublinhado, começando por letra ou sublinhado.',400);
    ids.add(entry.id);return {id:entry.id,name:entry.name,constant,value:entry.value};
  });
}

type Reject=(message:string,status?:number)=>never;
export function validateVaultItemBody(body:Record<string,unknown>,reject:Reject){
  if(Object.keys(body).some(key=>!['title','credentials'].includes(key)))return reject('O Cofre armazena somente nome e credenciais.');
}
export function vaultItemTitle(value:unknown,reject:Reject){
  if(typeof value!=='string'||!value.trim()||value.trim().length>160)return reject('Nome inválido.');
  return value.trim();
}
