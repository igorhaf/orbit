import type {PluginDefinition} from '../contract';

/** Orbita Control surface for operations, telemetry and estimated AI savings. */
export const controlConsolePlugin:PluginDefinition={
 id:'control-console',name:'Orbita Control',version:'1.0.0',parentPlugin:'environment-management',dependencies:['environment-management'],
 description:'Painel administrativo da Orbita para ambientes, telemetria RAG somente leitura, pipeline e economia estimada de IA.',
 contributions:{navigation:[
  {id:'live-architecture',label:'Arquitetura em tempo real',href:'/architecture',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:89}},
  {id:'environments',label:'Ambientes',href:'/environments',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:90}},
  {id:'environment-provisioning',label:'Provisionamento',href:'/provisioning',permission:'environments.manage',group:{id:'platform',label:'Plataforma',order:91}},
  {id:'rag-monitoring',label:'Monitoramento RAG',href:'/rag-monitoring',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:92}},
  {id:'production-pipeline',label:'Pipeline de produção',href:'/release-pipeline',permission:'environments.manage',group:{id:'platform',label:'Plataforma',order:93}},
  {id:'ai-economy',label:'Economia de IA',href:'/ai-economy',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:94}},
  {id:'spider-operations',label:'Rastreios externos',href:'/spider-operations',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:95}},
 ]},
};
