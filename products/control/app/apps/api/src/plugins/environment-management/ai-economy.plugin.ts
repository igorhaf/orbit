import type {PluginDefinition} from '../contract';

/** Control-only navigation for environment operations and AI context economy. */
export const controlConsolePlugin:PluginDefinition={
 id:'control-console',name:'Console Orbita',version:'1.0.0',parentPlugin:'environment-management',dependencies:['environment-management'],
 description:'Visão operacional da Orbita, monitoramento RAG, ambientes, pipeline e economia de IA.',
 contributions:{navigation:[
  {id:'environments',label:'Ambientes',href:'/environments',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:90}},
  {id:'environment-provisioning',label:'Provisionamento',href:'/provisioning',permission:'environments.manage',group:{id:'platform',label:'Plataforma',order:91}},
  {id:'rag-monitoring',label:'Monitoramento RAG',href:'/rag-monitoring',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:92}},
  {id:'production-pipeline',label:'Pipeline de produção',href:'/release-pipeline',permission:'environments.manage',group:{id:'platform',label:'Plataforma',order:93}},
  {id:'ai-economy',label:'Economia de IA',href:'/ai-economy',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:94}},
  {id:'spider-operations',label:'Rastreios externos',href:'/spider-operations',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:95}},
 ]},
};
