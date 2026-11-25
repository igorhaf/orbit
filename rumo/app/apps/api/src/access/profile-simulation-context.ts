import {createHash} from 'node:crypto';
import {orbitProductName} from '../orbit-architecture';

export type DemoProfile={id:string;name:string;permissions:string[]};
export function simulatedSubjectId(roleId:string){
 const hex=createHash('sha256').update(`orbit-profile-demo:${roleId}`).digest('hex').slice(0,32);
 return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-8${hex.slice(17,20)}-${hex.slice(20,32)}`;
}
/** Runtime-only fixture; IDs are synthetic and no rows are inserted into users or domain tables. */
export function simulatedDemoContext(profile:DemoProfile,effectivePermissions=profile.permissions){
 const subjectId=simulatedSubjectId(profile.id),tag=`DEMO · ${profile.name}`,grants=new Set(effectivePermissions);
 const allowed=(permission:string)=>grants.has('*')||grants.has(permission);
 const isRumo=orbitProductName==='Rumo';
 const canReadBoards=allowed('boards.read');
 const examples=isRumo?[
  {key:'board',title:'Quadro · Jornada de acolhimento',type:'board',state:'active',description:'Quadro demonstrativo com listas de planejamento, em andamento e concluído.'},
  {key:'active-card',title:'Preparar material de boas-vindas',type:'card',state:'in_progress',description:'Cartão fictício com responsável, prazo e checklist para demonstrar o acompanhamento do trabalho.'},
  {key:'done-card',title:'Revisar roteiro de atendimento',type:'card',state:'done',description:'Cartão demonstrativo concluído; nenhum projeto ou colaborador real é consultado.'},
 ]:[
  {key:'inbox',title:'Revisar solicitação de acesso',type:'task',state:'new',description:'Exemplo fictício para demonstrar as permissões deste perfil.'},
  {key:'progress',title:'Preparar resumo semanal',type:'task',state:'in_progress',description:'Dados demonstrativos; nenhuma pessoa ou operação real está envolvida.'},
  {key:'done',title:'Confirmar rotina de acompanhamento',type:'task',state:'done',description:'Exemplo fictício concluído.'},
 ];
 return {mode:'read_only_demo' as const,product:orbitProductName,
  role:{id:profile.id,name:profile.name,permissions:[...effectivePermissions]},
  persona:{id:subjectId,name:`${tag} · Pessoa de exemplo`,email:`${profile.id}@demo.invalid`},
  workspace:{id:simulatedSubjectId(`${profile.id}:workspace`),name:isRumo?`${tag} · Espaço de projetos`: `${tag} · Operação de exemplo`},
  records:canReadBoards?examples.map(example=>({id:simulatedSubjectId(`${profile.id}:record:${example.key}`),title:example.title,type:example.type,state:example.state,description:example.description,is_demo:true as const})):[],
  flows:[
   {id:'boards.read',label:isRumo?'Consultar quadros e cartões de exemplo':'Consultar tarefas de exemplo',available:canReadBoards,permission:'boards.read'},
   {id:'boards.write',label:isRumo?'Editar cartões de exemplo':'Editar tarefas de exemplo',available:allowed('boards.write'),permission:'boards.write'},
   {id:'access.manage',label:'Gerenciar acessos de exemplo',available:allowed('access.manage'),permission:'access.manage'},
   {id:'access.audit.read',label:'Consultar auditoria de exemplo',available:allowed('access.audit.read'),permission:'access.audit.read'},
   {id:'vault.read',label:'Consultar arquivos de exemplo',available:allowed('vault.read'),permission:'vault.read'},
   {id:'ai.read',label:'Consultar atividades de IA de exemplo',available:allowed('ai.read'),permission:'ai.read'},
  ],
  message:'Este contexto contém apenas dados fictícios. As rotas de domínio permanecem bloqueadas até usarem este fixture isolado.'};
}
