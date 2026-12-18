import type {PluginDefinition} from './contract';

export const workspaceSettingsPlugin:PluginDefinition={
 id:'workspace-settings',name:'Configurações do Workspace',version:'1.0.0',parentPlugin:'settings',dependencies:['settings'],scope:'account',
 description:'Configurações do ambiente de desenvolvimento, predição e execução do produto Workspace.',
 contributions:{settings:[
  {id:'workspace-runtime',label:'Ambiente Workspace',description:'Controles de predição e execução desta instalação.',scope:'instance',href:'/profile?tab=integrations'},
  {id:'workspace-preferences',label:'Preferências Workspace',description:'Preferências de IA e interface da conta.',scope:'account',href:'/profile?tab=settings'},
 ]},
};
