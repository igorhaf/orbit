import type {PluginDefinition} from '../contract';

/** Workspace surface for Control-owned operations and AI context economy. */
export const controlConsolePlugin:PluginDefinition={
 id:'environment-control-client',name:'Conexão com Orbita Control',version:'1.0.0',parentPlugin:'environment-management',dependencies:['environment-management'],
 description:'Navegação unificada do Workspace para operações cuja autoridade permanece no Control.',
 contributions:{navigation:[
  {id:'platform-overview',label:'Visão da plataforma',href:'/overview',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:89}},
  {id:'environments',label:'Ambientes',href:'/environments',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:90}},
  {id:'environment-provisioning',label:'Provisionamento',href:'/provisioning',permission:'environments.manage',group:{id:'platform',label:'Plataforma',order:91}},
  {id:'rag-monitoring',label:'Monitoramento RAG',href:'/rag-monitoring',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:92}},
  {id:'production-pipeline',label:'Pipeline Forge → Workspace',href:'/release-pipeline',permission:'environments.manage',group:{id:'platform',label:'Plataforma',order:93}},
  {id:'ai-economy',label:'Economia de IA',href:'/ai-economy',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:94}},
  {id:'spider-operations',label:'Rastreios externos',href:'/spider-operations',permission:'environments.read',group:{id:'platform',label:'Plataforma',order:95}},
 ]},
};
