import type {PluginDefinition} from './contract';

export const workspaceVaultPlugin:PluginDefinition={
 id:'workspace-vault',name:'Cofre do Workspace',version:'1.0.0',parentPlugin:'workspaces',dependencies:['workspaces','vault'],scope:'workspace',configurable:true,
 description:'Vincula credenciais do Cofre a variáveis de ambiente isoladas por Grupo e runtime Workspace. O .env guarda referências, nunca os valores secretos.',
 handlesRoute:path=>/^\/workspaces\/[^/]+\/environment-variables(?:\/|$)/.test(path),
 routePermission:(_path,method)=>`plugin.workspace-vault.${['GET','HEAD'].includes(method)?'read':'write'}`,
 capabilities:[{id:'read',name:'Consultar variáveis do Workspace',permissions:['plugin.workspace-vault.read']},{id:'write',name:'Configurar variáveis do Workspace',permissions:['plugin.workspace-vault.write']}],
};
