import type {ComponentImpactPolicy} from './card-impact-policy';

// Compatibility policy for the historical technical board. The core has no product-specific component identifiers.
const components=[
 {id:'prontuario',label:'Prontuário'},
 {id:'agenda',label:'Agenda e consultas'},
 {id:'cadastros',label:'Pacientes e cadastros'},
 {id:'unidades',label:'Unidades e grupos'},
 {id:'equipe',label:'Profissionais e equipe'},
 {id:'acessos',label:'Perfis e permissões'},
 {id:'modelos-documentais',label:'Modelos e documentos'},
 {id:'comunicacao',label:'Comunicação'},
 {id:'gestao-financeira',label:'Gestão financeira'},
 {id:'estoque',label:'Estoque'},
 {id:'relatorios',label:'Relatórios'},
] as const;
const boardId='6f858652-d753-4819-88a6-f3165dc6e8ad';
export const cardImpactHostPolicy:ComponentImpactPolicy={boardId,components,unavailableMessage:'Classificação por componente disponível apenas no quadro técnico da Gastro.',promptLabel:'Gastro'};
