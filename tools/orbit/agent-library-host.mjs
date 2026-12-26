import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
const require=createRequire(new URL('../../forge/app/package.json',import.meta.url));
const previousConfig=process.env.TSX_TSCONFIG_PATH;
process.env.TSX_TSCONFIG_PATH=fileURLToPath(new URL('../../forge/app/apps/api/tsconfig.json',import.meta.url));
let resolveExecutionAgent,emptyConfig,ProjectRegistry,AgentRegistry,parseYaml,knowledgeRecordAccess,PostgresAgentStore,resourceSecurity;
let unregister;
try{
  unregister=require('tsx/cjs/api').register();
  const fromHost=path=>require(fileURLToPath(new URL('../../forge/app/apps/api/src/'+path+'.ts',import.meta.url)));
  ({resolveExecutionAgent}=fromHost('execution/agent-resolution'));
  ({emptyConfig}=fromHost('execution/types'));
  ({ProjectRegistry,AgentRegistry,parseYaml}=fromHost('execution/project-registry'));
  ({knowledgeRecordAccess}=fromHost('execution/knowledge-record-host'));
  resourceSecurity=fromHost('execution/security');
  ({PostgresAgentStore}=require(fileURLToPath(new URL('../../packages/orbit-prompts/src/infrastructure/operational-agents.ts',import.meta.url))));
}finally{
  unregister?.();
  if(previousConfig===undefined)delete process.env.TSX_TSCONFIG_PATH;
  else process.env.TSX_TSCONFIG_PATH=previousConfig;
}
// Resolve the application ports once using the same API compiler as G17.
// The role names below are views of registered engineering documents.
const base=new URL('../../.orbit/',import.meta.url);
export const roleIndex={
  developer:['Engenharia','api','web','implementação','integração','banco'],
  qa:['QAA','qualidade','testes','revisão'],
  'orbita-ux':['DSA','design','fluxo','acessibilidade','web'],
  'orbita-business':['BAA','negócio','requisitos'],
  'forge-reviewer':['TSA','contratos','especificação','integração'],
  'forge-reconciler':['Forge','plugins','compatibilidade'],
  'orbita-validator':['Auditoria','rastreabilidade','jornadas'],
  'workspace-orchestrator':['Coordenação','planejamento','entrega']
};
export {PostgresAgentStore};
export async function registeredAgents(scope){
  const config=parseYaml(readFileSync(new URL('orbit.yaml',base),'utf8'));
  const project={id:scope.projectId,config,resourcesRoot:fileURLToPath(base),
    resources:config.agents.map(id=>({kind:'agents',id}))};
  const registry=new AgentRegistry(new ProjectRegistry(null,null,knowledgeRecordAccess,resourceSecurity));
  const documents=new Map();
  for(const item of project.resources){
    const row=await registry.resolve(project,item.id);
    if(!row.agentProfile||!roleIndex[row.id])continue;
    documents.set(row.id,row);
  }
  return {documents,project};
}

export async function resolveRole({project,boardId,documents,action,permissions,selected,preferred,prior,revision,title}){
  const available=documents.map(item=>item.id);
  const rules=preferred.map(agent=>({agent,action}));
  const rule={order:['manual','deterministic','previous','default'],rules,semantic:false};
  const config={...emptyConfig(),executor:'codex',action,permissions,agent:selected??null};
  const receipt=await resolveExecutionAgent({
    project:{...project,resources:documents,config:{...project.config,agents:available,
      agent_resolution:{boards:{[boardId]:rule}}}},
    config,boardId,title,description:'',cardRevision:revision,pinned:null,
    previous:async()=>prior,document:async id=>documents.find(item=>item.id===id),redactText:value=>value
  });
  return receipt;
}
