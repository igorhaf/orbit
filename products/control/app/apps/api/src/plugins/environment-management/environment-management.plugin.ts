import type {PluginDefinition} from '../contract';

export const environmentManagementPlugin:PluginDefinition={
 id:'environment-management',
 name:'Ambientes e atualizações',
 version:'1.0.0',
 dependencies:['delivery'],
 coreCompatibility:{minVersion:'1.0.0',maxExclusive:'2.0.0',pluginApiVersion:1},
 description:'Inventário, operações, compatibilidade, monitoramento RAG e publicação da plataforma Orbita.',
 handlesRoute:path=>/^\/environment-management(?:\/|$)/.test(path),
 routePermission:(_path,method)=>['GET','HEAD'].includes(method)?'environments.read':'environments.manage',
 capabilities:[
  {id:'environments.read',name:'Consultar ambientes e compatibilidade',permissions:['environments.read']},
  {id:'environments.manage',name:'Preparar, validar e publicar atualizações de ambientes',permissions:['environments.manage']},
 ],
};
