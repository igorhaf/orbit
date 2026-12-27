import {tmpdir} from 'node:os';
import {writeFileSync,mkdtempSync,realpathSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {inventoryAt,globalProjection,analyzerPolicy} from './global-reconciliation.mjs';
import {fingerprint,requireState} from './generation-baseline.mjs';
import {topology} from './topology.mjs';

// Developer preview. An absent baseline, detached provider or unregistered
// dependency is observable here without requesting privileged live access.
export function inventoryPreview(root){
  const plan=topology(),view=inventoryAt(root,plan,{preview:true});
  const declared=new Set(view.components.map(row=>row.id));
  const blockers=['stable-release-and-supervisor-unobserved'];
  const facts=[];
  const validity=analyzerPolicy();
  for(const issue of view.composition.differences)blockers.push('catalog:'+issue);
  if(validity.R10!=='resolved')blockers.push('P06-R10-partial-production-hold');
  if(plan.control.operationalAuthority!==true)blockers.push('control-handover-required');
  // Connectivity is evaluated against the signed release scope at each hop.
  for(const item of view.components){
    if(!item.source||!item.contract||!item.version)blockers.push('incomplete-source:'+item.id);
    for(const id of item.dependencies)if(!declared.has(id))blockers.push('unregistered-dependency:'+item.id+'->'+id);
    facts.push({component:item.id,kind:item.kind,path:item.path,source:item.source,version:item.version,
      contract:item.contract,dependencies:item.dependencies,desired:null,observed:null,status:'unconfirmed'});
  }
  return {operation:'global-reconciliation-inspection',environment:'dev',readOnly:true,decision:'blocked',
    grant:false,baseline:null,inventoryHash:fingerprint(facts),revision:view.composition.revision,
    catalog:view.registered,components:facts,blockers,policy:validity,authority:plan.control,
    stages:plan.targets.map(({id,component,stage,branch})=>({id,component,stage,branch,installed:null})),
    connectivity:{status:plan.acm.status,decision:'requires-release-scope'},
    counters:{calls:null,tokens:null},observation:globalProjection([])};
}

const escape=value=>String(value??'desconhecido').replace(/[&<>"']/g,
  char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

// Both projections are derived from the same journal entries. Only allowlisted
// version facts are rendered. No actor, absolute directory or application text.
export function renderGlobalDashboard(events,now=Date.now()){
  const latest=globalProjection(events,now);
  const table=(columns,rows)=>'<div><table><thead><tr>'+columns.map(x=>'<th>'+escape(x)+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+escape(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const rows=events.flatMap(item=>item.targets.map(row=>[item.stage,row.target,row.commit,row.tag,row.artifact,
    row.health?.ok?'saudável':'desconhecido',item.gate,item.baseline,item.durationMs,item.measured?.calls,item.measured?.tokens]));
  const evidence=(latest.components??[]).map(item=>[item.id,item.dependencies.join(' · '),
    item.action==='reuse'?'Reutilizado':'Revalidado',item.invalidatedBy.join(' · ')||'—',
    item.version,item.commit,item.tag,item.artifact,item.proof]);
  return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;">'+
    '<title>GRG | Laboratório</title><style>body{margin:4vw auto;padding:0 3vw;background:#f2f6fb;color:#163047;max-width:1500px;font:16px system-ui}'+
    'h1{font-size:clamp(25px,4vw,42px)}h2{margin-top:2rem}div{overflow:auto;border:1px solid #ccd5e0}table{width:100%;background:white;border-collapse:collapse;text-align:left}'+
    'th,td{padding:.7rem;vertical-align:top;border-bottom:1px solid #dfe6ef}th{background:#173451;color:white}td{font:14px monospace;min-width:7em;max-width:21em;overflow-wrap:anywhere}p{overflow-wrap:anywhere}</style>'+
    '<main><h1>Conciliação global · DEV isolado</h1><p>Forge → Integration Gate → CONTROL de laboratório. A réplica representa PROD.</p>'+
    '<p>Estado na geração do relatório · '+escape(latest.status)+' · '+escape(latest.observedAt===null?null:new Date(latest.observedAt).toISOString())+
    ' · Gate '+escape(latest.gate)+'</p><p>Baseline inicial · '+escape(events[0]?.baseline)+'<br>Baseline verificada · '+escape(latest.baseline)+
    '<br>Composição candidata · '+escape(latest.versions?.candidate)+'</p>'+
    '<h2>OPA · Histórico da promoção</h2>'+table(['Fase','Destino','Commit','Tag','SHA-256','Saúde','Gate','Baseline','ms acumulados','Chamadas','Tokens'],rows)+
    '<p>Bloqueios · '+escape(latest.blockers?.join(', ')||'consulte o histórico')+' · Inferências evitadas · sem medição</p>'+
    '<h2>OAM · Integration Gate e dependências</h2>'+table(['Componente','Depende de','Validação','Causa','Versão','Commit','Tag','Artefato','Prova'],evidence)+
    '<p>Recibo da composição · '+escape(latest.proof)+'</p></main></html>';
}

export function publishSnapshot(root,report){
  const receipt=report.reconciliation;
  const events=receipt.events;
  requireState(events.length===2 && events[0].stage==='homolog' && events[1].stage==='replica' &&
    events.every(entry=>entry.referenceHash===events[0].referenceHash && entry.gate==='approved') &&
    events[0].targets[0].artifact===events[1].targets[0].artifact && events[1].targets[0].health.ok &&
    events[1].targets[0].artifact===report.candidate.artifact,'incomplete-rehearsal');
  requireState(report.environment==='laboratory' && report.operationalAuthority===false &&
    receipt.events.at(-1).baseline===report.next.manifest && receipt.events.at(-1).stage==='replica','snapshot-not-reconciled');
  requireState(receipt.events.every(event=>event.referenceHash===receipt.events[0].referenceHash &&
    event.gate==='approved' && event.targets.every(target=>target.artifact===report.candidate.artifact &&
    target.commit===report.candidate.commit && target.health?.ok)), 'projection-history-invalid');
  const name=report.candidate.manifest;
  requireState(/^[0-9a-f]{64}$/.test(name),'invalid-report-id');
  // Write a unique directory controlled by the caller, outside the candidate.
  // Do not broaden local cache permissions or follow any project .orbit links.
  const rootInfo=lstatSync(root);
  requireState(rootInfo.isDirectory() && realpathSync(root)===root,'untrusted-snapshot-root');
  const directory=mkdtempSync(join(tmpdir(),'orbit-grg-'));
  const info=lstatSync(directory);
  requireState(info.isDirectory() && info.uid===process.getuid() && !(info.mode&0o077),'private-view-required');
  const dashboard=join(directory,name+'.html'),path=join(directory,name+'.json');
  writeFileSync(path,JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});
  writeFileSync(dashboard,renderGlobalDashboard(receipt.events),{flag:'wx',mode:0o600});
  return {...report,operation:'global-reconciliation-rehearsal',dashboard,evidencePath:path};
}
