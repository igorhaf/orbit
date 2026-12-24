import 'reflect-metadata';
import 'dotenv/config';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {parse} from 'dotenv';
import * as jwt from 'jsonwebtoken';
import {Db} from './db';
import {SecretVault} from './secrets';
import {SINGLE_EMAIL} from './features';
import {encryptVaultPayload} from './vault-crypto';
import {parseVaultReference,vaultReference,resolveVaultReference} from './credential-store';
import {observedJsonRequest,type IntegrationObservation} from './plugins/integration-observation';

type Field={key:string;label:string;configured:boolean;vaultReference?:string;secret?:boolean;allowVaultReference?:boolean};
type Group={id:string;label:string;fields:Field[]};
const coreGroups=new Set(['google','microsoft','email']);
const acceptsReference=(group:Group,field:Field)=>coreGroups.has(group.id)||field.secret===true||field.allowVaultReference===true;
type RecoveryPlan = {
  owner:string;
  paths:string[];
  references:Record<string,string>;
  backup:string;
};

export async function migrateIntegrationCredentials(replaceFile:typeof rename=rename){
  if(process.env.ORBIT_CREDENTIAL_MIGRATION_APPLY!=='development')throw new Error('Defina ORBIT_CREDENTIAL_MIGRATION_APPLY=development para executar a migração DEV.');
  const paths=[...new Set((process.env.ORBIT_CREDENTIAL_ENV_PATHS||'').split(',').filter(Boolean).map(path=>resolve(path)))];
  if(!paths.length)throw new Error('Informe os arquivos de configuração DEV em ORBIT_CREDENTIAL_ENV_PATHS.');
  if(process.env.ORBIT_SELENIUM_DB_HOST){const url=new URL(process.env.DATABASE_URL!);url.hostname=process.env.ORBIT_SELENIUM_DB_HOST;process.env.DATABASE_URL=url.toString()}
  const db=new Db(),vault=new SecretVault();
  try{
    const client=await db.pool.connect();
    try{
      // The session lock covers the snapshot, SQL commit, file replacements and last PATCH.
      const lock=await client.query('SELECT pg_try_advisory_lock(hashtext($1)) AS acquired',['orbit:vault-credential-migration']);
      if(!lock.rows[0].acquired)throw new Error('Migração de credenciais já em andamento.');
      const sources=new Map<string,string>();for(const path of paths)sources.set(path,await readFile(path,'utf8'));
      const stored=parse(sources.get(paths[0])!);
      if(stored.ORBIT_ENV&&stored.ORBIT_ENV!=='development')throw new Error('A configuração informada não é DEV.');
      // Encryption roots and database credentials must continue to match the application.
      for(const key of ['VAULT_ENCRYPTION_KEY','ORBIT_SECRET_KEY','JWT_SECRET'])if(stored[key]&&process.env[key]!==stored[key])throw new Error(`A configuração DEV diverge em ${key}. Migração cancelada.`);
      const user=await db.one<{id:string;email:string;is_root:boolean;disabled:boolean;session_version:number}>('SELECT id,email,is_root,disabled,session_version FROM users WHERE email=$1',[SINGLE_EMAIL]);if(!user?.is_root||user.disabled)throw new Error('Administrador ROOT ativo não encontrado.');
      const owner=user.id,token=jwt.sign({sub:owner,email:user.email,version:user.session_version},process.env.JWT_SECRET!,{expiresIn:'20m'});
      const base=process.env.ORBIT_CREDENTIAL_API_URL||'http://127.0.0.1:4001';
      async function transport<T>(path:string,init:RequestInit,consume:(response:Response,json:()=>Promise<unknown>)=>Promise<T>){
        let operationId:string|null=null;
        let publication:Promise<unknown>|undefined;
        const observe=(receipt:IntegrationObservation)=>{
          console.log(JSON.stringify({type:'credential-migration-transport',side:'origin',...receipt,operationId}));
          publication=db.query(`INSERT INTO integration_transport_observations
            (id,component,method,attempt,observed_at,duration_ms,status_code,failed,operation_id)
            VALUES($1,'credential_migration',$2,1,$3,$4,$5,$6,$7)`,
            [receipt.id,receipt.method,receipt.observedAt,receipt.durationMs,receipt.statusCode,receipt.failed,operationId])
            .catch(()=>console.warn('OAM: recibo de origem indisponível.'));
        };
        const headers=new Headers(init.headers);
        headers.set('x-orbit-credential-migration','1');
        try{
          return await observedJsonRequest(observe,'credential_migration',base+path,{...init,headers},async(response,json)=>{
            const id=response.headers.get('x-orbit-request-id');
            if(id&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id))operationId=id;
            return consume(response,json);
          },{sensitive:true});
        }finally{await publication;}
      }
      async function get<T>(path:string):Promise<T>{return transport(path,{headers:{authorization:`Bearer ${token}`},redirect:'error',signal:AbortSignal.timeout(20000)},async(response,json)=>{if(!response.ok)throw new Error(`Não foi possível consultar ${path}: HTTP ${response.status}.`);return await json() as T});}
      const core=await get<{groups:Group[]}>('/settings/environment'),catalog=await get<{plugins:Array<{id:string;name:string;configurable:boolean}>}>('/plugins');
      const groups=core.groups.filter(group=>coreGroups.has(group.id));
      for(const plugin of catalog.plugins.filter(plugin=>plugin.configurable)){const settings=await get<{fields:Field[]}>(`/settings/environment/plugins/${plugin.id}`);groups.push({id:plugin.id,label:plugin.name,fields:settings.fields})}
      // References already persisted by an earlier attempt must be reapplied after an interrupted API request.
      const existing:Record<string,string>={};
      for(const group of groups)for(const field of group.fields){
        if(!acceptsReference(group,field)||!stored[field.key])continue;
        const value=stored[field.key],reference=parseVaultReference(value);
        if(reference){await resolveVaultReference(db,value,owner);existing[field.key]=value;}
        for(const source of sources.values()){
          const other=parse(source)[field.key];
          if(!other||other===value)continue;
          const otherReference=parseVaultReference(other);
          // Refuse ambiguous or divergent snapshots before changing the database or files.
          if(!reference||otherReference||await resolveVaultReference(db,value,owner)!==other)throw new Error(`Configurações divergentes em ${field.key}. Migração cancelada.`);
        }
      }
      const backupRoot=resolve(process.env.ORBIT_CREDENTIAL_MIGRATION_BACKUP_DIR||'');if(!process.env.ORBIT_CREDENTIAL_MIGRATION_BACKUP_DIR)throw new Error('Informe uma pasta privada para recuperação da migração.');
      await mkdir(backupRoot,{recursive:true,mode:0o700});
      const changes:Record<string,string>={...existing},expected:Array<{reference:string;value:string}>=[];const created:string[]=[];
      let committed=false;
      try{
        await client.query('BEGIN');
        const pending=await client.query('SELECT plan_encrypted FROM credential_migration_recovery FOR UPDATE');
        if(pending.rows.length>1)throw new Error('Há mais de um plano pendente. Verifique os backups.');
        const plan=pending.rows.length?vault.open<RecoveryPlan>(pending.rows[0].plan_encrypted):null;
        let backup:string;
        if(plan){
          if(plan.owner!==owner||JSON.stringify(plan.paths)!==JSON.stringify(paths))throw new Error('Plano pendente exige os arquivos originais.');
          backup=plan.backup;
          const original=vault.open<{owner:string;environment:Record<string,string>}>(await readFile(backup,'utf8'));
          if(original.owner!==owner)throw new Error('Proprietário do backup divergente.');
          if(Object.keys(existing).some(key=>plan.references[key]!==existing[key]))throw new Error('Referência fora do plano pendente.');
          for(const [key,reference] of Object.entries(plan.references)){
            const value=await resolveVaultReference(db,reference,owner);
            if(!groups.some(group=>group.fields.some(field=>field.key===key&&acceptsReference(group,field))))throw new Error('Contrato de configuração divergente.');
            for(const [path,source] of sources){
              const before=parse(original.environment[path])[key],current=parse(source)[key];
              if((before&&before!==reference&&before!==value)||(current!==before&&(!before||current!==reference)))throw new Error('Configuração alterada durante a recuperação.');
            }
            changes[key]=reference;
          }
        }else{
          const connections=(await client.query<{id:string;plugin_id:string;display_name:string;credentials_encrypted:string;metadata:Record<string,unknown>}>("SELECT id,plugin_id,display_name,credentials_encrypted,metadata FROM integration_connections WHERE owner_id=$1 AND credentials_encrypted<>'' ORDER BY id FOR UPDATE",[owner])).rows;
          const delivery=(await client.query<{id:string;name:string;kind:string;encrypted_value:string}>('SELECT id,name,kind,encrypted_value FROM delivery_credentials WHERE owner_id=$1 ORDER BY id FOR UPDATE',[owner])).rows;
          backup=join(backupRoot,`credentials-${new Date().toISOString().replaceAll(':','-')}-${randomUUID()}.rollback.enc`);
          await writeFile(backup,vault.seal({format:'orbit-credential-migration-v1',owner,environment:Object.fromEntries(sources),connections,delivery}),{mode:0o600,flag:'wx'});
          async function notebook(categoryName:string,title:string,fields:Array<{key:string;label:string;value:string}>,description:string){
            const category=(await client.query<{id:string}>('INSERT INTO vault_categories(owner_id,name,icon) VALUES($1,$2,$3) ON CONFLICT(owner_id,name) DO UPDATE SET name=excluded.name RETURNING id',[owner,categoryName,'KeyRound'])).rows[0];
            const id=randomUUID(),credentials=fields.map(field=>({id:randomUUID(),name:field.label,constant:field.key,value:field.value}));
            const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
            const notes=`<h2>${escape(title)}</h2><p>${escape(description)}</p><ul>${fields.map(field=>`<li><strong>${escape(field.key)}</strong>: ${escape(field.label)}.</li>`).join('')}</ul><p>Os valores ficam nos campos protegidos acima. As integrações usam referências a estas constantes; não copie os valores para cards ou comentários. Remova o vínculo da integração antes de excluir uma constante em uso.</p>`;
            await client.query('INSERT INTO vault_items(id,owner_id,title,category,secret_data) VALUES($1,$2,$3,$4,$5)',[id,owner,title,category.id,encryptVaultPayload({content_html:notes,credentials})]);created.push(id);
            return credentials.map(field=>{const reference=vaultReference(owner,id,field.id);expected.push({reference,value:field.value});return reference});
          }
          const seen=new Set<string>();
          for(const group of groups){const fields=group.fields.filter(field=>acceptsReference(group,field)&&!seen.has(field.key)&&stored[field.key]&&!parseVaultReference(stored[field.key]));for(const field of group.fields)if(acceptsReference(group,field))seen.add(field.key);if(!fields.length)continue;
            const refs=await notebook(group.id.startsWith('google')||group.id==='gmail'?'Google':group.id==='microsoft'?'Microsoft':'Integrações',`${group.label} · configuração`,fields.map(field=>({key:field.key,label:field.label,value:stored[field.key]})),`Configuração de ${group.label}. Estes campos substituem os valores diretos da configuração DEV. O seletor de cada variável já fica vinculado à constante correspondente. Credenciais compartilhadas permanecem nas configurações do core; campos específicos permanecem no plugin.`);
            fields.forEach((field,index)=>{changes[field.key]=refs[index]});
          }
          for(const connection of connections){
            const payload=vault.open<Record<string,unknown>>(connection.credentials_encrypted);
            const keys=Object.keys(payload).filter(key=>typeof payload[key]==='string'&&payload[key]&&!parseVaultReference(String(payload[key]))&&/^(access_token|refresh_token|token|api_key|client_secret|password|private_key)$/.test(key));if(!keys.length)continue;
            if(!['google','cloudflare-tunnel'].includes(connection.plugin_id))throw new Error(`Conexão ${connection.plugin_id} exige suporte de referências antes da migração.`);
            const isGoogle=connection.plugin_id==='google';
            const refs=await notebook(isGoogle?'Google':'Cloudflare',`${isGoogle?'Conta Google':'Cloudflare Tunnel'} · ${connection.display_name}`,keys.map(key=>({key:(isGoogle?'GOOGLE_':'CLOUDFLARE_')+key.toUpperCase(),label:key==='access_token'?'Token de acesso (renovado automaticamente)':key==='refresh_token'?'Token de renovação da conta':'Token de execução do tunnel',value:String(payload[key])})),isGoogle?'Conta Google já autorizada na Orbita. O token de acesso permite acessar os serviços autorizados; o token de renovação mantém a conexão ativa. A Orbita atualiza os campos durante a renovação OAuth. As permissões e a conta selecionada foram preservadas.':'Credencial do Cloudflare Tunnel já instalado. O token autentica o conector do domínio público configurado. Nome do tunnel, rotas, execução e preferências existentes foram preservados. A configuração do plugin seleciona a constante deste caderno.');
            keys.forEach((key,index)=>{payload[key]=refs[index]});await client.query('UPDATE integration_connections SET credentials_encrypted=$2,updated_at=now() WHERE id=$1',[connection.id,vault.seal(payload)]);
          }
          for(const credential of delivery){const payload=vault.open<{value:string}>(credential.encrypted_value);if(parseVaultReference(payload.value))continue;const [reference]=await notebook('Implantação',`Deploy · ${credential.name}`,[{key:credential.kind,label:credential.name,value:payload.value}],`Credencial de implantação do tipo ${credential.kind}. Servidores, repositórios e pipelines continuam usando o mesmo registro; o valor agora é resolvido pela constante do cofre.`);await client.query('UPDATE delivery_credentials SET encrypted_value=$2 WHERE id=$1',[credential.id,vault.seal({value:reference})])}
          const recovery:RecoveryPlan={owner,paths,references:changes,backup};
          await client.query('INSERT INTO credential_migration_recovery(owner_id,plan_encrypted) VALUES($1,$2)',[owner,vault.seal(recovery)]);
        }
        await client.query('COMMIT');committed=true;
        // The encrypted plan and vault references now share the same committed snapshot.
        for(const [path,source] of sources){
          const parsed=parse(source),lines=source.split(/\r?\n/);
          for(const [key,reference] of Object.entries(changes)){
            if(!parsed[key]||parsed[key]===reference)continue;
            if(await resolveVaultReference(db,reference,owner)!==parsed[key])throw new Error(`Configurações divergentes em ${key}; consulte o arquivo de recuperação.`);
            const pattern=new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`);for(let index=0;index<lines.length;index++)if(pattern.test(lines[index]))lines[index]=`${key}=${JSON.stringify(reference)}`;
          }
          const next=lines.join('\n');
          if(next===source)continue;
          if(await readFile(path,'utf8')!==source)throw new Error('Arquivo alterado durante a migração.');
          const temporary=`${path}.${randomUUID()}.tmp`;
          await writeFile(temporary,next,{mode:0o600,flag:'wx'});
          try{await replaceFile(temporary,path)}
          catch(error){await unlink(temporary).catch(()=>{});throw error}
        }
        for(const entry of expected)if(await resolveVaultReference(db,entry.reference,owner)!==entry.value)throw new Error('Falha de validação da credencial migrada.');
        // Set runtime values through the normal settings API and trigger the existing encrypted config backup.
        for(const group of groups){const values=Object.fromEntries(group.fields.filter(field=>acceptsReference(group,field)&&changes[field.key]).map(field=>[field.key,changes[field.key]]));if(!Object.keys(values).length)continue;const coreGroup=coreGroups.has(group.id);await transport((coreGroup?'/settings/environment':`/settings/environment/plugins/${group.id}`),{method:'PATCH',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({values,clear:[]}),redirect:'error',signal:AbortSignal.timeout(120000)},async(response)=>{await response.body?.cancel();if(!response.ok)throw new Error(`Migração persistida; aplicação em memória de ${group.id} retornou HTTP ${response.status}.`);});}
        for(const path of paths){
          const applied=parse(await readFile(path,'utf8'));
          const before=parse(sources.get(path)!);
          for(const [key,reference] of Object.entries(changes)){
            if(before[key]&&applied[key]!==reference)throw new Error('Referência persistida divergente.');
          }
        }
        await client.query('DELETE FROM credential_migration_recovery WHERE owner_id=$1',[owner]);
        console.log(JSON.stringify({notebooks:created.length,credentials:expected.length,environmentFields:Object.keys(changes),validated:true,recovery:backup}));
      }catch(error){if(!committed)await client.query('ROLLBACK');throw error}
    }finally{client.release(true)}
  }finally{await db.pool.end()}
}
if(require.main===module)void migrateIntegrationCredentials().catch(error=>{console.error((error as Error).message);process.exitCode=1});
