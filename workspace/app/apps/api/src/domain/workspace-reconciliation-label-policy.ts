export type LabelReconciliationState='changed'|'created'|'reconciled'|'archived'|'kept';
const reconciliationLabels={changed:{name:'Codex · Alterado',color:'blue'},created:{name:'Codex · Novo card',color:'blue'},reconciled:{name:'Codex · Reconciliado',color:'blue'},archived:{name:'Codex · Arquivado',color:'red'},kept:{name:'Codex · Mantido',color:'green'}} as const;


export function workspaceReconciliationLabel(state:LabelReconciliationState,reject:(message:string)=>never){
  if(!Object.hasOwn(reconciliationLabels,state))return reject('Estado de reconciliação inválido.');
  return {selected:reconciliationLabels[state],names:Object.values(reconciliationLabels).map(item=>item.name)};
}
