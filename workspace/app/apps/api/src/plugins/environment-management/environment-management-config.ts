import type {PluginConfigurationField} from '../contract';
export const environmentManagementConfiguration:PluginConfigurationField[]=[
  {key:'ORBIT_ENVIRONMENT_CATALOG',label:'Catálogo local de ambientes',secret:false},
  {key:'ORBIT_ENVIRONMENT_STATE_DIR',label:'Diretório local de operações',secret:false},
  {key:'ORBIT_SPIDER_FORGE_API_URL',label:'API operacional do Forge',secret:false},
  {key:'ORBIT_SPIDER_FORGE_API_TOKEN',label:'Token de serviço para rastreios no Forge',secret:true},
 ];
