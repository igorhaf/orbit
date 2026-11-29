import type {PluginDefinition} from '../contract';

export const environmentManagementPlugin:PluginDefinition={
 id:'environment-management',
 name:'Ambientes e atualizações',
 version:'1.0.0',
 coreCompatibility:{minVersion:'1.0.0',maxExclusive:'2.0.0',pluginApiVersion:1},
 description:'Atualizações do core entre ambientes, compatibilidade, verificações e histórico de publicação.',
 handlesRoute:path=>/^\/(?:environment-management|spider-operations)(?:\/|$)/.test(path),
 routePermission:(_path,method)=>['GET','HEAD'].includes(method)?'environments.read':'environments.manage',
 configuration:[
  {key:'ORBIT_ENVIRONMENT_CONTROL_URL',label:'Endereço privado do CONTROL',secret:false,type:'url'},
  {key:'ORBIT_ENVIRONMENT_CONTROL_SECRET',label:'Chave da ponte Workspace–Control',secret:true},
  {key:'ORBIT_ENVIRONMENT_CONTROL_ALLOW_LOOPBACK_HTTP',label:'Permitir HTTP local para o Control',secret:false,type:'boolean'},
 ],
 capabilities:[
  {id:'environments.read',name:'Consultar ambientes e compatibilidade',permissions:['environments.read']},
  {id:'environments.manage',name:'Preparar, validar e publicar atualizações de ambientes',permissions:['environments.manage']},
 ],
};
