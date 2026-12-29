import {readFileSync} from 'node:fs';
import {plans,inspectStage,root as supervisorRoot} from './stage-layout.mjs';
import {promotionStatus} from './board-promotions.mjs';
import {repositoryMatrix,pendingSet} from './inventory.mjs';

const styles=readFileSync(new URL('./bios.css',import.meta.url),'utf8');
const names={core:'Core',forge:'Forge',workspace:'Workspace'};
const routes={hom:'DEV → HOM',prod:'HOM → PROD'};
const destinations={hom:'homologação',prod:'produção'};
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const revision=row=>`<code>${escape(row.branch)}</code><small title="${escape(row.commit)}">${escape(row.commit.slice(0,12))}</small>`;

function page(title,content,actions=''){
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'">
  <title>${title} · Orbita Control</title><style>${styles}</style></head>
  <body><main><header><div><b>Orbita / Control</b><h1>${title}</h1></div>${actions}</header>${content}</main></body></html>`;
}

function review({operation,component,source,previous,from,to,proof,expires,mountedProduction,changes},index,expanded=false){
  const items=changes??[{component,source,previous}];
  const name=changes?'Promoção coordenada':names[component];
  const destination=destinations[to];
  const scope=changes?'todos os componentes listados':names[component];
  return `<details class="review ${to}" id="proposal-${index}"${expanded?' open':''}>
    <summary>${changes?'Revisar conjunto · '+routes[to]:'Revisar '+escape(name)+' → '+to.toUpperCase()}</summary>
    <form method="post" action="/promote">
      <strong>${escape(name)} · ${from==='dev'?'DEV → Homologação':'Homologação → Produção'}</strong>
      <p>Versão atual do destino → nova versão</p>
      <ol>${items.map(item=>`<li>${escape(names[item.component])} · <code>${escape(item.previous.slice(0,12))}</code> → <code>${escape(item.source.slice(0,12))}</code></li>`).join('')}</ol>
      ${changes?'<p>O Control segue a ordem acima. Em caso de interrupção, revise as versões já aplicadas.</p>':''}
      ${mountedProduction?'<p class="warning">Esta ação altera os arquivos locais de produção durante a manutenção aprovada.</p>':''}
      <p>Ao abrir a página, você tem ${Math.max(0,Math.floor((expires-Date.now())/1000))} s para confirmar. Se o prazo expirar, atualize o painel.</p>
      <input type="hidden" name="operation" value="${escape(operation)}">
      <input type="hidden" name="proof" value="${escape(proof)}">
      ${to==='hom'
        ?'<button type="submit" name="confirm" value="yes">Promover para homologação</button>'
        :`<label><input type="checkbox" required name="confirm" value="yes"> Confirmo a atualização local de ${escape(scope)} em ${destination}.</label>
          <button type="submit">Promover para ${destination}</button>`}
    </form></details>`;
}

function productDetails(id,matrix,statuses){
  const stages=matrix.filter(row=>row.component===id);
  const same=new Set(stages.map(row=>row.commit)).size===1;
  const items=['dev','hom','prod'].map(stage=>{
    const row=stages.find(item=>item.stage===stage);
    const db=statuses.get(row.branch);
    return `<div><dt>${stage.toUpperCase()}</dt><dd>${revision(row)}${db?'<small>'+escape(db)+'</small>':''}</dd></div>`;
  });
  const label=id==='core'?'Referências Git':'Referências Git e bancos';
  return `<tr class="versions"><td colspan="3"><details>
    <summary aria-label="${label} de ${names[id]}">${label}</summary>
    <dl>${items.join('')}</dl>
    <small>${same?'Mesmo commit':'Há diferenças'}${id==='core'?' · Validação sem runtime':''}</small>
  </details></td></tr>`;
}

function homPanel(request,issue){
  if(!request)return '';
  if(request.unavailable)return '<p role="alert" class="warning">Não foi possível conferir o pedido local. Verifique as permissões e a integridade do arquivo de homologação.</p>';
  const title=request.scope==='orbita'?'Orbita · '+request.members.map(id=>names[id]).join(', '):request.count===1?'1 produto para homologar':request.count+' produtos para homologar';
  if(request.blocked){
    const area=request.blocked==='supervisor'?'no supervisor':'em '+names[request.component]+' · '+request.blocked.toUpperCase();
    return `<section id="hom-request" class="blocked" role="status"><div>
      <h2>Homologação indisponível</h2>
      <p>Há alterações sem commit ${escape(area)}. Conclua a revisão dessas alterações e atualize o painel.</p>
    </div></section>`;
  }
  const problem=issue==='outdated'?'A aprovação venceu ou as versões mudaram. Aguarde uma nova proposta.':
    issue==='invalid'?'O Control não validou a proposta. A homologação continua pendente.':'';
  return `<section id="hom-request" aria-labelledby="hom-title">
    <div><h2 id="hom-title">${title}</h2>
      ${request.verified?'<p>Forge e Core verificaram a compatibilidade desta composição.</p>':''}
      ${problem?'':`<p>${request.prepared?'Pedido salvo no Control. A promoção ficará disponível após a aprovação técnica.':
        'Prepare a revisão das mudanças de DEV. A homologação só começa quando você confirmar.'}</p>`}
      ${problem?'<p role="alert" class="warning">'+problem+'</p>':''}</div>
    ${request.prepared?'<div class="bar"><a href="/v1/hom-requests/'+escape(request.id)+'" download>Baixar pedido</a><a class="refresh" href="/">Verificar aprovação</a></div>':
      '<form method="post" action="/prepare-hom"><input type="hidden" name="id" value="'+escape(request.id)+'"><button>Preparar homologação</button></form>'}
  </section>`;
}

function syncForm(slot,statuses=new Map()){
  const options=['dev','hom'].map(stage=>Object.entries(names).filter(([id])=>id!=='core').map(([id,name])=>{
    const key=id+'-'+stage;
    const migration=statuses.get(key)==='Aguarda migração do catálogo';
    return `<option value="${key}"${key===slot?' selected':''}${migration?' disabled':''}>${name} · ${stage.toUpperCase()}${migration?' (aguarda migração)':''}</option>`;
  }).join('')).join('');
  return `<section class="sync import"><div><h2>Importar dados de produção</h2>
    <p>Textos mascarados e contas locais preservadas. A prévia não altera dados.</p></div>
    <form method="post" action="/stage-sync"><label>Destino <select name="slot">${options}</select></label>
    <button name="action" value="plan">Ver prévia</button></form></section>`;
}

// Only display known operator guidance. Never echo database or API errors.
function syncIssue(code,name){
  switch(code){
    case 'sample-plan-changed':case 'stage-revision-changed':
      return 'Os dados ou a versão mudaram. Gere outra prévia antes de continuar.';
    case 'stage-offline':
      return 'O banco de '+name+' está desligado. Inicie o ambiente de destino e gere outra prévia.';
    case 'stage-owner-required':
      return 'O destino precisa de uma única conta ROOT ativa e verificada para receber os dados.';
    case 'wrong-stage-owner':case 'stage-login-rejected':case 'wrong-stage-login':
      return 'Não foi possível autenticar a conta local de '+name+'. Confira o acesso antes de continuar.';
    case 'stage-group-unconfirmed':
      return 'Não foi possível confirmar a criação do Grupo. Confira os Grupos no destino e gere uma nova prévia.';
    case 'stage-board-conflict':
      return 'Um quadro local mudou ou foi substituído. Confira os quadros no destino antes de continuar.';
    case 'stage-api-rejected':case 'stage-board-missing':
      return 'A API de '+name+' não confirmou a preparação. Confira os Grupos e quadros locais e gere outra prévia.';
    case 'stage-sync-busy':
      return 'Já existe uma sincronização em andamento. Aguarde a conclusão e gere outra prévia.';
    case 'unknown-source-project':
      return 'Um quadro de produção está vinculado a um projeto ausente no catálogo de destino. Confira o vínculo no Workspace.';
    default:
      return 'Não foi possível confirmar a sincronização com '+name+'. Verifique o acesso ao ambiente e gere outra prévia.';
  }
}

export function syncPage(slot,result,issue){
  const id=slot.slice(0,-4);
  const name=names[id]+' · '+slot.slice(-3).toUpperCase();
  const panel=content=>page('Produção → '+name,`<section class="sync">${content}</section>
    ${syncForm(slot)}<a href="/">Voltar às promoções</a>`);
  if(!result)return panel(`<p role="alert">${escape(syncIssue(issue,name))}</p>`);
  if(result.groupCreated)return panel('<p role="status">Grupo criado no destino. Gere outra prévia para continuar a importação.</p>');
  if(result.prepared)return panel(`<p>Quadros preparados pelo Workspace · ${result.prepared}. Gere outra prévia para conferir as listas e cartões.</p>`);
  const {action,counts,pin,applied}=result;
  const rows=[['Listas',counts.lists],['Cartões',counts.cards]].map(([label,c])=>
    `<tr><th scope="row">${label}</th><td>${c.total}</td><td>${c.insert}</td><td>${c.update}</td><td>${c.conflicts}</td></tr>`).join('');
  const message=applied?'Dados sincronizados e verificados.':{
    current:'Dados em dia.',review:'Há mudanças locais em conflito. Revise o destino antes de sincronizar.',
    group:'Crie um Grupo de teste para receber os quadros. A importação virá na etapa seguinte.',
    prepare:'Prepare os quadros pelo Workspace e confira a nova prévia.',apply:'Confira as alterações antes de aplicar.'
  }[action];
  const buttons={group:'Criar Grupo de teste',prepare:'Preparar quadros',apply:'Aplicar alterações'};
  return panel(`<h2>${message}</h2><p>Quadros de origem · ${counts.boards} &nbsp; Ausentes no destino · ${counts.missingBoards} &nbsp; Registros mantidos fora da amostra · ${counts.retained}</p>
    <div class="sync-table"><table aria-label="${applied?'Alterações aplicadas':'Prévia'}">
      <thead><tr><th>Dados</th><th>Total</th><th>Inclusões</th><th>Atualizações</th><th>Conflitos</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${!applied&&Object.hasOwn(buttons,action)?`<form method="post" action="/stage-sync">
      <input type="hidden" name="slot" value="${escape(slot)}"><input type="hidden" name="pin" value="${escape(pin)}">
      <button name="action" value="${action}">${buttons[action]} em ${name}</button></form>`:''}`);
}

export function bios(root,proposals=[],readOnly=false,localOwner=false,requests,issue,canSync=false,canReview=false){
  const [supervisor,...matrix]=repositoryMatrix(root);
  const databaseLabels={prepared:'Banco preparado',absent:'Banco pendente',stale:'Revisão diferente',
    'in-use':'Verificar processo','migration-required':'Aguarda migração do catálogo',unverified:'Banco não verificado'};
  const statuses=new Map();
  if(root===undefined||root===supervisorRoot){
    for(const plan of plans(matrix))statuses.set(plan.branch,databaseLabels[inspectStage(plan)]);
  }
  const interrupted=pendingSet(root??supervisorRoot);
  const available=interrupted||readOnly?[]:proposals;
  let request;
  if(localOwner&&requests&&!readOnly&&!interrupted&&!available.some(entry=>entry.to==='hom')){
    try{request=requests.status([supervisor,...matrix]);}catch{request={unavailable:true};}
  }
  // One signed set always has one confirmation, never one form per member.
  const groups=available.map((entry,index)=>entry.changes?review(entry,index,available.length===1&&entry.to==='hom'):'').join('');
  function transition(id,to){
    const {changed,waiting}=promotionStatus(matrix,id,to);
    if(!changed)return '<span class="status ok">Em dia</span>';
    if(interrupted)return '<span class="status hold">Em revisão</span>';
    const actions=available.map((entry,index)=>{
      if(entry.to!==to)return '';
      if(entry.changes?.some(item=>item.component===id))
        return `<a href="#proposal-${index}">Ver conjunto ${routes[to]}</a>`;
      return entry.component===id&&!waiting.length?review(entry,index):'';
    }).join('');
    if(actions)return actions;
    if(to==='hom'&&request&&!request.unavailable&&request.members.includes(id)){
      if(request.blocked)return '<span class="status hold">Aguarda revisão</span>';
      const label=request.prepared?'Aguarda aprovação':'Pronto para revisão';
      return `<span class="status pending">${label}</span>${waiting.length?'<small>Após '+waiting.map(key=>names[key]).join(', ')+'</small>':''}`;
    }
    if(waiting.length){
      const dependencies=waiting.map(key=>names[key]).join(', ');
      return `<details class="wait"><summary>Aguarda Orbita</summary><small>Promoção para ${destinations[to]} travada. Aguarda ${dependencies}.</small></details>`;
    }
    return `<span class="status pending">${readOnly?'Há alterações':'Aguarda proposta'}</span>`;
  }
  const rows=Object.entries(names).map(([id,name])=>`<tbody><tr><th scope="rowgroup">${name}</th>
    ${Object.entries(routes).map(([to,route])=>`<td><span class="mobile">${route}</span><div>${transition(id,to)}</div></td>`).join('')}
  </tr>${productDetails(id,matrix,statuses)}</tbody>`).join('');
  const guidance=interrupted?'<p role="alert" class="warning">Promoção coordenada em andamento ou interrompida. Confira as branches e os recibos antes de qualquer outra promoção.</p>'
    :readOnly?'<p role="status">Somente leitura. Use o painel de operação do Control com perfil de operador para promover.</p>'
    :available.length?'<p>Confira as versões e o destino antes de confirmar.</p>'
    :request?''
    :localOwner&&!matrix.some(row=>row.stage!=='prod'&&promotionStatus(matrix,row.component,row.stage==='dev'?'hom':'prod').changed)
      ?'<p role="status">Todas as versões estão em dia.</p>'
    :'<p role="status">Nenhuma promoção disponível. Atualize o painel após a aprovação técnica.</p>';
  const actions=`<nav class="bar">${canReview?'<a href="/revisoes">Revisões de cartões</a>':''}
    <a href="/">Atualizar painel</a></nav>`;
  return page('Promoções',`<section><table class="overview" aria-label="Promoções por produto">
      <thead><tr><th scope="col">Produto</th><th scope="col">DEV → HOM</th><th scope="col">HOM → PROD</th></tr></thead>
      ${rows}</table></section>
    ${canSync&&!interrupted?syncForm("workspace-dev",statuses): `<details class="technical"><summary>Dados de teste · Produção → DEV ou HOM</summary>
      <p>O Control reproduz quadros, listas e cartões com textos mascarados. Mantém os códigos locais e preserva alterações feitas no destino. Não copia contas, credenciais ou prontuários.</p>
      <p>Para visualizar a carga, execute na raiz do supervisor o comando do destino. A prévia não grava dados.</p>
      ${Object.entries(names).filter(([id])=>id!=='core').map(([id,name])=>`<details><summary>${name}</summary>
        <p>DEV<br><code>node control/refresh-stage.mjs --plan ${id}-dev</code></p>
        <p>Homologação<br><code>node control/refresh-stage.mjs --plan ${id}-hom</code></p></details>`).join('')}
      <p>O banco de destino precisa estar ativo. A preparação de quadros e a aplicação são operações manuais do Control.</p>
    </details>`}
    ${guidance}${groups}${homPanel(request,issue)}
    <p class="note">A promoção atualiza o Git local. A publicação e a troca da versão em execução são etapas separadas.</p>
    <p class="supervisor">Supervisor · ${revision(supervisor)}</p>`,actions);
}

export function promotionError(status){
  if(status==='request')return page('Pedido indisponível','<p role="alert">Confira as alterações locais do supervisor, de DEV e de HOM. Atualize o painel para rever as versões. Nenhuma promoção foi executada.</p><a href="/">Voltar às promoções</a>');
  const reason={
    400:'Confira a confirmação e o destino da promoção.',
    403:'A confirmação pode ter expirado. Atualize o painel e confira se você tem acesso de operador.',
    404:'A proposta saiu da fila. Atualize o painel para conferir as opções atuais.',
    409:'Confira as versões, as aprovações e os recibos antes de tentar novamente.',
    423:'Há outra promoção em andamento. Aguarde a conclusão antes de atualizar o painel.'
  }[status]??'Verifique o estado do Control e as versões atuais antes de tentar novamente.';
  return page('Promoção sem confirmação',`<p role="alert">${reason}</p><a href="/">Voltar às promoções</a>`);
}

if(process.argv[1]===import.meta.filename)process.stdout.write(bios(undefined,[],true));

export function reviewPage(rows,stale=false){
  const title='Revisões de cartões';
  const nav='<nav class="bar"><a href="/">Voltar ao Control</a><a href="/revisoes">Atualizar revisões</a></nav>';
  if(!rows)return page(title,nav+'<p role="alert">Não foi possível consultar ou registrar as revisões. Verifique o acesso ao Workspace e atualize a página.</p>');
  if(stale)return page(title,nav+'<p role="alert">A tentativa mudou, ainda está em andamento ou já foi conferida. Atualize as revisões antes de continuar.</p>');
  const state={failed:'Revisar',kept:'Mantido',changed:'Alterado',created:'Criado',reconciled:'Reconciliado',archived:'Arquivado'};
  const render=row=>{
    const board='http://127.0.0.1:3000/board/'+row.boardId;
    const active=row.status==='applying';
    const guidance=active?'Atualização ainda sem confirmação. Não repita o pedido. Atualize esta página para conferir o andamento.'
      :row.noChanges?'Nenhum cartão foi alterado. Não há revisão obrigatória. Confira o login do Codex no Forge e reenvie o pedido em Atualizar cartões no Workspace.'
      :'Confira cada resultado no quadro. Corrija o que faltar nos cartões e envie apenas as pendências em um novo pedido.';
    const cards=row.cards.map(card=>{
      const href=board+'?'+(card.state==='archived'?'archivedCard':'card')+'='+card.id;
      return `<li><strong>${state[card.state]}</strong> · ${card.id?`<a href="${href}" target="_blank" rel="noreferrer">${escape(card.title)}</a>`:escape(card.title)}</li>`;
    }).join('');
    return `<section class="card-review" id="${row.id}">
      <small>Tentativa ${escape(row.id.slice(0,8))}</small>
      <h2>${escape(row.boardTitle)} · ${active?'Em andamento':row.noChanges?'Falha antes de aplicar':'Conferir cartões'}</h2>
      <p>${guidance}</p>${cards?`<ul>${cards}</ul>`:''}
      <a href="${board}" target="_blank" rel="noreferrer">Abrir quadro no Workspace</a>
      ${row.reviewedAt?'<p>Conferido</p>':active?'':`<form method="post" action="/revisoes">
        <input type="hidden" name="pin" value="${row.pin}">
        <label><input type="checkbox" name="checked" value="yes" required> ${row.noChanges?'Li o aviso de falha':'Conferi os resultados no quadro'}</label>
        <button type="submit">${row.noChanges?'Dispensar aviso':'Registrar revisão'}</button>
      </form>`}</section>`;
  };
  const pending=rows.filter(row=>!row.reviewedAt),done=rows.filter(row=>row.reviewedAt);
  return page(title,`${nav}<p>Workspace de produção · até 20 tentativas recentes por ambiente do proprietário local.</p>
    <p>Registrar a revisão guarda a conferência no Control. Essa ação não repete pedidos, altera cartões ou libera código.</p>
    ${pending.map(render).join('')||'<p role="status">Nenhuma tentativa pendente no histórico consultado.</p>'}
    ${done.length?`<details><summary>Conferidas (${done.length})</summary>${done.map(render).join('')}</details>`:''}`);
}
