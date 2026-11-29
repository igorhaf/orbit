import type {PluginDefinition} from '../contract';

export const environmentManagementPlugin:PluginDefinition={
 id:'environment-management',
 name:'Operações de ambientes',
 version:'1.0.0',
 coreCompatibility:{minVersion:'1.0.0',maxExclusive:'2.0.0',pluginApiVersion:1},
 description:'Base administrativa para inventário, operações, compatibilidade e atualização dos produtos Orbita.',
 configuration:[
  {key:'ORBIT_ENVIRONMENT_CONTROL_SECRET',label:'Chave da ponte autenticada com Workspace',secret:true},
  {key:'ORBIT_ENVIRONMENT_CONTROL_ALLOW_LOOPBACK_HTTP',label:'Permitir HTTP local para o Workspace',secret:false,type:'boolean'},
 ],
 handlesRoute:path=>/^\/environment-management(?:\/|$)/.test(path),
 routePermission:(_path,method)=>['GET','HEAD'].includes(method)?'environments.read':'environments.manage',
 capabilities:[
  {id:'environments.read',name:'Consultar ambientes e compatibilidade',permissions:['environments.read']},
  {id:'environments.manage',name:'Preparar, validar e publicar atualizações de ambientes',permissions:['environments.manage']},
 ],
};
