import type {PluginDefinition} from './contract';

/** Shared host for product settings. It owns discovery and access semantics, not product policy. */
export const settingsPlugin:PluginDefinition={
 id:'settings',name:'Configurações',version:'1.0.0',scope:'account',configurable:true,
 description:'Base agnóstica para descobrir e apresentar configurações compartilhadas e módulos de configuração dos produtos.',
 capabilities:[{id:'read',name:'Consultar configurações',permissions:['settings.read']},{id:'manage',name:'Administrar configurações',permissions:['settings.manage']}],
 contributions:{settings:[{id:'shared',label:'Configurações compartilhadas',scope:'account',host:'/profile'}]},
};
