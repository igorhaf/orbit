import type {CapabilityDefinition} from '../contract';
export const EXTERNAL_PROJECT_SPIDER_ID='external-project-spider';
export const externalProjectSpiderCapabilities:CapabilityDefinition[]=[
  {id:'spider.read',name:'Consultar rastreios',permissions:['plugin.external-project-spider.read']},
  {id:'spider.write',name:'Criar rastreios e revisar evidências',permissions:['plugin.external-project-spider.write']},
];
