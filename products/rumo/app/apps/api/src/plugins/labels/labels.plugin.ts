import type {PluginDefinition} from '../contract';

export const labelsPlugin:PluginDefinition={
 id:'labels',
 name:'Etiquetas de cartões',
 version:'1.0.0',
 description:'CRUD base de etiquetas reutilizável para identificar alterações e classificar cartões de projetos.',
 handlesRoute:path=>/^\/boards\/[^/]+\/labels(?:\/[^/]+)?$/.test(path)||/^\/cards\/[^/]+\/labels\/[^/]+\/toggle$/.test(path),
 routePermission:(_path,method)=>['GET','HEAD'].includes(method)?'boards.read':'boards.write',
 capabilities:[
  {id:'labels.read',name:'Consultar etiquetas de cartões',permissions:['boards.read']},
  {id:'labels.manage',name:'Gerenciar etiquetas de cartões',permissions:['boards.write']},
 ],
};
