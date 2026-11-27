import type {PluginDefinition} from '../contract';

/** Control-only navigation for environment operations and AI context economy. */
export const controlConsolePlugin:PluginDefinition={
 id:'control-console',name:'Console do Control',version:'1.0.0',parentPlugin:'environment-management',dependencies:['environment-management'],
 description:'Navegação do painel Control para ambientes, pipeline e economia de IA.',
 contributions:{navigation:[
  {id:'environments',label:'Ambientes',href:'/environments',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:90}},
  {id:'production-pipeline',label:'Pipeline de produção',href:'/release-pipeline',permission:'environments.manage',group:{id:'platform',label:'Plataforma',order:91}},
  {id:'ai-economy',label:'Economia de IA',href:'/ai-economy',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:92}},
 ]},
};
