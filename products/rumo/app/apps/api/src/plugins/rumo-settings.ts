import type {PluginDefinition} from './contract';

export const rumoSettingsPlugin:PluginDefinition={
 id:'rumo-settings',name:'Configurações do Rumo',version:'1.0.0',parentPlugin:'settings',dependencies:['settings'],scope:'account',
 description:'Configurações próprias da plataforma Rumo, desacopladas das preferências compartilhadas do Core.',
 contributions:{settings:[
  {id:'rumo-identity',label:'Identidade do Rumo',description:'Marca, login e identidade visual da plataforma.',scope:'instance',href:'/profile?tab=branding'},
  {id:'rumo-assistants',label:'Assistentes do Rumo',description:'Assistentes e canais específicos do Rumo.',scope:'plugin',href:'/plugins'},
 ]},
};
