import type {PluginConfigurationField} from '../plugins/contract';
import type {EnvironmentSettingsReject} from '../ports/environment-settings';

export const environmentGroups = [
  { id: 'runtime', label: 'Aplicação', fields: [
    ['DATABASE_URL','URL do banco de dados',true],['JWT_SECRET','Chave de sessão',true],['API_PORT','Porta da API',false],['WEB_ORIGIN','Origem web permitida',false],['NEXT_PUBLIC_API_URL','URL pública da API web',false],['API_PUBLIC_URL','URL pública da API',false],['ORBIT_DOCUMENT_SCANNER_URL','Endpoint TCP do scanner de documentos',false],['ORBIT_SECRET_KEY','Chave ativa de criptografia de integrações',true],['ORBIT_SECRET_KEY_PREVIOUS','Chave anterior de criptografia de integrações (rotação)',true],['VAULT_ENCRYPTION_KEY','Chave ativa de criptografia do cofre',true],['VAULT_ENCRYPTION_KEY_PREVIOUS','Chave anterior de criptografia do cofre (rotação)',true],['ORBIT_DATA_ENCRYPTION_KEY','Chave ativa de criptografia de dados de registros',true],['ORBIT_DATA_ENCRYPTION_KEY_PREVIOUS','Chave anterior de criptografia de dados de registros (rotação)',true],
  ] },
  { id: 'backup', label: 'Backups', fields: [
    ['ORBIT_BACKUP_KEY','Chave de criptografia dos backups',true],['ORBIT_BACKUP_DIR','Pasta local dos backups',false],['ORBIT_BACKUP_KEEP','Quantidade de backups locais',false],['ORBIT_CONFIG_BACKUP_PATHS','Outros arquivos de configuração ignorados pelo Git (caminhos relativos, separados por vírgulas)',false],['ORBIT_RESTORE_DATABASE_URL','Banco de destino para restauração',true],
  ] },
  { id: 'google', label: 'Credenciais Google compartilhadas', fields: [
    ['GOOGLE_CLIENT_ID','Google OAuth Client ID',false],['GOOGLE_CLIENT_SECRET','Google OAuth Client Secret',true],
  ] },
  { id: 'microsoft', label: 'Credenciais Microsoft compartilhadas', fields: [
    ['MICROSOFT_CLIENT_ID','Microsoft Application ID',false],['MICROSOFT_CLIENT_SECRET','Microsoft Client Secret',true],['MICROSOFT_TENANT','Tenant Microsoft',false],['MICROSOFT_REDIRECT_URI','URL de retorno OAuth',false],
  ] },
  { id: 'email', label: 'E-mail e relatórios', fields: [
    ['SMTP_HOST','Servidor SMTP',false],['SMTP_PORT','Porta SMTP',false],['SMTP_SECURE','SMTP com TLS implícito',false],['SMTP_FROM','Endereço remetente',false],['SMTP_USER','Usuário SMTP',false],['SMTP_PASSWORD','Senha SMTP',true],['EMAIL_INGEST_TOKEN','Token de recebimento de e-mail',true],['COMMENT_EMAIL_DOMAIN','Domínio de comentários por e-mail',false],
  ] },
  { id: 'execution', label: 'Execução', fields: [
    ['ORBIT_EXECUTION_TIMEOUT_MS','Tempo limite de execução (ms)',false],
  ] },
].map(group => ({ ...group, fields: group.fields.map(([key,label,secret]) => ({ key: String(key), label: String(label), secret: Boolean(secret) })) }));

const fields = environmentGroups.flatMap(group => group.fields);
export const environmentFieldsByKey = new Map(fields.map(field => [field.key, field]));

export function validateEnvironmentChanges(body:Record<string,unknown>,allowed:Set<string>,reject:EnvironmentSettingsReject){
    const values=body?.values,clear=body?.clear;
    if(!values||typeof values!=='object'||Array.isArray(values)||!Array.isArray(clear))return reject('Configuração inválida.',400);
    const changes:Record<string,string>={};
    for(const [key,value] of Object.entries(values)){
      if(!allowed.has(key)||typeof value!=='string'||value.length>20_000)return reject('Configuração inválida.',400);
      if(value.length)changes[key]=value;
    }
    if(clear.some(key=>typeof key!=='string'||!allowed.has(key)))return reject('Configuração inválida.',400);
    if(Object.keys(changes).length+clear.length>100)return reject('Muitas configurações.',400);
    return {changes,clear:clear as string[]};
  }


export function validatePluginEnvironmentFields(changes:Record<string,string>,clear:string[],fields:PluginConfigurationField[],reject:EnvironmentSettingsReject){
    const byKey=new Map(fields.map(field=>[field.key,field]));
    for(const key of clear)if(byKey.get(key)?.required)return reject(`O campo ${byKey.get(key)!.label} é obrigatório.`,400);
    for(const [key,value] of Object.entries(changes)){
      const field=byKey.get(key)!;const type=field.type||'text';
      if(value.startsWith('orbit-vault://')){
        if(!(field.secret||field.allowVaultReference))return reject(`O campo ${field.label} não aceita referência ao Cofre.`,400);
        continue;
      }
      if(field.secret)return reject(`O segredo de ${field.label} deve ser salvo no Cofre deste produto e selecionado como constante.`,400);
      if(field.required&&!value.trim())return reject(`O campo ${field.label} é obrigatório.`,400);
      if(field.maxLength!==undefined&&value.length>field.maxLength)return reject(`O campo ${field.label} excede o limite de ${field.maxLength} caracteres.`,400);
      if(type==='number'){
        const number=Number(value);
        if(!value.trim()||!Number.isFinite(number)||(field.min!==undefined&&number<field.min)||(field.max!==undefined&&number>field.max))return reject(`O campo ${field.label} deve ser numérico e respeitar os limites definidos.`,400);
      }else if(type==='boolean'&&!['true','false'].includes(value))return reject(`O campo ${field.label} deve ser verdadeiro ou falso.`,400);
      else if(type==='url'){
        try{const url=new URL(value);if(!['http:','https:'].includes(url.protocol))throw new Error('protocol')}catch{return reject(`O campo ${field.label} deve ser uma URL HTTP ou HTTPS válida.`,400)}
      }else if(type==='select'&&!field.options?.some(option=>option.value===value))return reject(`O campo ${field.label} deve corresponder a uma opção declarada pelo plugin.`,400);
    }
  }
