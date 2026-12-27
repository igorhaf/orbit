import {plans,inspectStage,root as supervisorRoot} from './stage-layout.mjs';
import {promotionStatus} from './board-promotions.mjs';
import {repositoryMatrix,pendingSet} from './inventory.mjs';

const names={workspace:'Workspace',forge:'Forge',core:'Core',rumo:'Rumo','gastro-oceanica':'Gastro Oceânica'};
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const revision=row=>`<code>${escape(row.branch)}</code><small title="${escape(row.commit)}">${escape(row.commit.slice(0,12))}</small>`;
export function bios(root,proposals=[],readOnly=false){
  const [supervisor,...matrix]=repositoryMatrix(root);
  const databaseLabels={prepared:'Banco preparado',absent:'Banco pendente',stale:'Revisão diferente',
    'in-use':'Verificar processo','migration-required':'Aguarda migração do catálogo',unverified:'Banco não verificado'};
  const statuses=new Map();
  if(root===undefined||root===supervisorRoot){
    for(const plan of plans(matrix))statuses.set(plan.branch,databaseLabels[inspectStage(plan)]);
  }
  const cell=row=>revision(row)+(statuses.has(row.branch)?'<small>'+escape(statuses.get(row.branch))+'</small>':'');
  const rows=Object.entries(names).map(([id,name])=>{
    const stages=matrix.filter(item=>item.component===id);
    const same=new Set(stages.map(row=>row.commit)).size===1;
    const waits=['hom','prod'].map(to=>promotionStatus(matrix,id,to)).filter(s=>s.changed&&s.waiting.length)
      .map(s=>`<small>Promoção para ${s.to==='hom'?'homologação':'produção'} travada. Aguarda ${s.waiting.map(key=>names[key]).join(', ')}.</small>`).join('');
    return `<tr><th scope="row">${name}${id==='core'?'<small>Validação sem runtime</small>':''}</th>
      ${['dev','hom','prod'].map(stage=>`<td>${cell(stages.find(row=>row.stage===stage))}</td>`).join('')}
      <td><span class="${same?'equal':'different'}">${same?'Mesmo commit':'Há diferenças'}</span>${waits}</td></tr>`;
  }).join('');
  const interrupted=pendingSet(root??supervisorRoot);
  const forms=(interrupted||readOnly?[]:proposals).map(({operation,component,source,previous,from,to,proof,expires,mountedProduction,changes})=>`
    <form method="post" action="/promote">
      <strong>${changes?'Promoção coordenada':escape(names[component])} · ${from==='dev'?'DEV → Homologação':'Homologação → Produção'}</strong>
      <ol>${(changes??[{component,source,previous}]).map(item=>`<li>${escape(names[item.component])} · <code>${escape(item.previous.slice(0,12))}</code> → <code>${escape(item.source.slice(0,12))}</code></li>`).join('')}</ol>
      <p>Confirme até ${escape(new Date(expires).toLocaleTimeString('pt-BR',{timeZone:'America/Recife'}))} (Recife).</p>
      ${changes?'<p>As branches avançam na ordem indicada. Se houver interrupção, revise os commits já aplicados antes de prosseguir.</p>':''}
      ${mountedProduction?'<p>A operação atualizará os arquivos locais de produção durante a manutenção aprovada.</p>':''}
      <input type="hidden" name="operation" value="${escape(operation)}">
      <input type="hidden" name="proof" value="${escape(proof)}">
      <label><input type="checkbox" required name="confirm" value="yes"> Confirmo a atualização local ${changes?'de todos os componentes listados':'de '+escape(names[component])}</label>
      <button>Aplicar promoção para ${to==='hom'?'homologação':'produção'}</button>
    </form>`).join('');
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'">
  <title>Orbita · BIOS · Referências Git</title>
  <style>
  *{box-sizing:border-box}body{margin:0;background:#f4f6fa;color:#142a42;font:16px system-ui}
  main{max-width:1160px;margin:5vh auto;padding:0 22px}header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px}
  h1{font-size:clamp(24px,4vw,36px);letter-spacing:-.04em;margin:12px 0}b{color:#2553b8}
  aside{border-left:3px solid #2553b8;padding:4px 16px}aside code{margin-left:1em}
  p,small{color:#526580}small{display:block;font-size:13px;margin-top:5px}
  section{overflow:auto;background:white;border:1px solid #dbe2ed;border-radius:14px;margin:28px 0}
  table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}td,th{padding:20px 18px}
  thead{background:#17304c;color:white;font-size:14px}tbody tr+tr{border-top:1px solid #e5e9ef}
  span{font-size:13px;padding:6px 10px;border-radius:20px}.equal{color:#145c49;background:#e3f5ed}.different{color:#75400c;background:#ffefce}
  form{background:white;border:1px solid #dbe2ed;border-radius:12px;padding:20px;margin-bottom:16px}
  button{display:block;background:#2553b8;color:white;border:0;border-radius:8px;padding:12px 18px;margin-top:14px;cursor:pointer}
  </style><main><header><div><b>Orbita / BIOS</b><h1>Referências Git locais</h1></div>
  <aside>Supervisor ${revision(supervisor)}</aside></header>
  ${readOnly?'<p role="status">Somente leitura. As promoções estão desativadas neste processo.</p>':''}
  ${interrupted?'<p role="alert">Promoção coordenada em andamento ou interrompida. Confira as branches e os recibos antes de qualquer outra promoção.</p>':''}
  <p>Leitura de ${escape(new Date().toLocaleString('pt-BR',{timeZone:'America/Recife'}))} · Recife</p>
  <section><table aria-label="Branches por produto"><thead><tr><th>Produto</th><th>DEV</th><th>Homologação</th><th>Produção</th><th>Comparação</th></tr></thead><tbody>${rows}</tbody></table></section>
  <p>As referências mostram o estado local do Git. Os bancos preparados têm recibo local. A versão em execução depende do recibo de implantação.</p>
  ${forms?'<h2>Promoções com duas assinaturas</h2><p>O Control confere a compatibilidade novamente antes de atualizar a branch. A operação não publica nem reinicia o produto.</p>'+forms:''}</main></html>`;
}
if(process.argv[1]===import.meta.filename)process.stdout.write(bios());
