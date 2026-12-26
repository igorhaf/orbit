import {createHmac,timingSafeEqual} from 'node:crypto';
import {ensure} from './mpr-policy.mjs';
import {digest} from './ucs-contract.mjs';

export const workspacePath='/workspace/ia-adaptativa';
const escape=value=>String(value??'desconhecido').replace(/[&<>"']/g,char=>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const percent=value=>Number.isFinite(value)?(value*100).toFixed(1)+'%':'sem amostra';
const date=time=>time?new Date(time).toLocaleString('pt-BR',{timeZone:'America/Recife'}):'sem data';
const money=(value,unit)=>value==null?'desconhecido':value.toFixed(4)+' '+unit;
const group=(value,unit='currency')=>value.groups.map(item=>
  item.subtotal.toFixed(4)+' '+item[unit]).join(' + ')||'desconhecido';
const options=(items,value)=>Object.entries(items).map(([code,title])=>
  '<option value="'+escape(code)+'"'+(value===code?' selected':'')+'>'+escape(title)+'</option>').join('');
const column=(labels,rows)=>'<div class="scroll"><table><thead><tr>'+labels.map(title=>'<th scope="col">'+escape(title)+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+escape(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const input=(label,key,value,min,max)=>'<label>'+label+'<input type="number" required min="'+min+'" max="'+max+
  '" name="'+key+'" value="'+value+'"></label>';
const select=(label,name,items,selected)=>'<label>'+label+'<select name="'+name+'">'+options(items,selected)+'</select></label>';
const modes={auto:'Automático',codex:'Somente Codex',claude:'Somente Claude',preferred:'Preferencial',manual:'Manual',off:'Desativado'};
const groups={agent:'Agente',layer:'Camada',card:'Card',project:'Projeto',execution:'Execução'};
const actions={configure:'Salvar política',rollback:'Restaurar parâmetros',approve:'Aplicar ajuste',revert:'Reverter ajuste'};
const outcomes={'approved':'Ajuste vigente','review-required':'Aguardando revisão','small-sample':'Poucos dados',
  'benchmark-required':'Avaliação local pendente','regression':'Regressão','degraded-evidence':'Evidência piorou',
  'disabled':'Aprendizado desligado','no-ai':'IA desligada','price-unknown':'Preço desconhecido',
  'money-limit':'Teto de gasto','provider-only':'Provedor restrito','manual-only':'Escolha manual',
  'quality-floor':'Piso de qualidade','access-unknown':'Acesso a confirmar','benchmark-expired':'Avaliação vencida'};
const reason=key=>outcomes[key]??key;
const detail=(title,content)=>'<details><summary>'+escape(title)+'</summary>'+content+'</details>';
const layout=`body{margin:0;background:#f5f7fa;color:#172333;font:15px/1.5 system-ui,sans-serif}
main{max-width:1180px;margin:auto;padding:24px}nav,form,.line{display:flex;flex-wrap:wrap;align-items:end;gap:14px}
nav{padding:10px 0;border-bottom:1px solid #ccd6de}a{color:#11578c}section,details{background:white;padding:18px;
border-radius:12px;border:1px solid #d6dee6;margin:16px 0}h1,h2,h3,p{margin:0 0 10px}
h1{font-size:clamp(23px,4vw,36px)}h2{font-size:21px}summary{cursor:pointer;font-weight:600}
label{font-size:14px;display:grid;gap:6px}input,button,select{font:inherit;padding:9px;border-radius:6px;
border:1px solid #879aaa;max-width:100%;box-sizing:border-box}input{max-width:150px}
button{cursor:pointer;background:#14587c;border-color:#14587c;color:white;font-weight:600}
.scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{text-align:left;border-bottom:1px solid #dee5eb;padding:10px;min-width:8em;vertical-align:top;overflow-wrap:anywhere}
th{background:#eef4f7}small{color:#455f74}strong{color:#116354}code{overflow-wrap:anywhere}
:focus-visible{outline:3px solid #bf680c;outline-offset:2px}@media(max-width:640px){main{padding:12px}section{padding:12px}label{width:100%}}`;
function routes(plan){
  const rows=plan.rows.filter(row=>row.reason!=='denied');
  return column(['Rota e esforço','Situação','Catálogo e acesso','Capacidade e fonte','Preço ou quota','Coorte comparável','Confiança','Pontuação'],rows.map(row=>{
    const meta=row.catalogEvidence;
    const stats=row.stats;
    const selected=row.key===plan.selected?.key;
    const grant=stats?.hold??stats?.reason;
    const verified=stats?.interval95;
    const capSource=meta?.efforts?.length?meta.efforts.join(', '):'esforços desconhecidos';
    const reasonText=row.reason?reason(row.reason):selected?'Selecionado':'Elegível';
    const reasons=Object.entries(stats?.coverage??{}).map(([key,n])=>key+' '+n).join(', ');
    const opportunity=stats?.follow;
    const improvement=opportunity?' · depois '+opportunity.samples+' Cards · variação '+percent(opportunity.change):'';
    const cap=meta?[meta.source,meta.reviewSource,meta.capability,capSource,'janela '+(meta.window??'?'),
      'perfil até '+date(meta.profileExpires),'catálogo até '+date(meta.validUntil)].join(' · '):'Sem confirmação';
    const price=meta?.rateVersion?'Tabela '+meta.rateVersion+' · '+meta.rateSource+' · '+meta.units.map(r=>r.type+' '+r.amount+' '+meta.currency+' / '+r.per+' '+r.unit).join(', ')+' · '+date(meta.rateFrom)+' a '+
      (meta.rateUntil?date(meta.rateUntil):'vigência aberta')+' · estimativa '+money(row.estimate,row.currency):
      row.billing==='subscription'?'Assinatura · saldo '+(row.remainingQuota??'desconhecido'):'desconhecido';
    return [[row.key,row.provider,row.transport,row.model,meta?.model??'versão desconhecida',row.effort].join(' · '),
      reasonText,meta?[meta.status,meta.access,'última verificação '+date(meta.syncedAt)].join(' · '):'não consultado',cap,price,
      stats?[stats.samples+'/'+stats.minimum+' Cards',reason(grant),percent(stats.smoothed)+improvement,reasons].filter(Boolean).join(' · '):'sem evidência',
      verified?'IC 95% '+verified.map(percent).join(' a ')+' · peso '+percent(row.metrics?.confidence):'incerta',
      row.score?'Qualidade '+percent(row.metrics.quality)+' · economia '+percent(row.score.economy)+
        ' · penalidade '+row.score.penalty.toFixed(3)+' · total '+row.score.utility.toFixed(3):'excluído'];
  }));
}
function trajectory({total,report,timeline,truncated}){
  const sums=total.rows;
  const cost=sums.money;
  const count=total.registrations;
  const names={completed:'Conclusão',engineering:'Engenharia',tests:'Testes',approval:'Revisão independente',
    business:'Negócio',regression:'Regressão',accepted:'Aceite',intervened:'Intervenção',
    verified:'Qualidade verificada',verifiedRecovery:'Recuperação'};
  const quality=column(['Verificação','Cobertura','Taxa','IC 95%'],Object.entries(sums.indicators)
    .map(([key,fact])=>[names[key]??key,fact.samples+'/'+count,percent(fact.fraction),
      fact.interval95?.map(percent).join(' a ')??'sem amostra']));
  const units=column(['Consumo','Registrado','Medições','Ausências'],Object.entries(sums.tokens)
    .map(([key,item])=>[key,item.subtotal,item.measured,item.missing]));
  const phases=column(['Fase','Tempo acumulado (ms)','Tempo médio (ms)'],Object.entries(sums.phaseMs)
    .map(([key,item])=>[key,item.subtotal,item.mean?.toFixed(2)??'sem amostra']));
  const list=column(['Dimensão','Execuções','Testes','Qualidade verificada','Tempo','Tokens registrados','Observado ou calculado','Quota'],
    report.rows.map(item=>[item.key,item.executions,percent(item.indicators.tests.fraction),percent(item.indicators.verified.fraction),
      item.operatingTime.subtotal==null?'desconhecido':item.operatingTime.subtotal+' ms',item.tokens.total.subtotal,
      group(item.money.observedOrCalculated),group(item.quota,'unit')]));
  const traces=timeline.map(run=>{
    const name=[date(run.at),run.card+' v'+run.revision,run.agent,run.status,run.totalMs+' ms',
      run.quality.verified==null?'sem revisão':run.quality.verified?'verificado':'reprovado'].join(' · ');
    return detail(name,'<p>Execução '+escape(run.execution)+' · revisão '+escape(run.release.slice(0,12))+
      ' · '+escape(run.stop??run.origin??'sem origem')+' · '+escape(run.quality.quality)+' · '+escape(run.totalMs)+' ms'+'</p>'+column(['Escolha registrada','Motivo e política','Candidatos e nota ou recusa'],
      run.trace.map(point=>[point.key,point.lead+' · '+point.stage+' · '+point.mode+' '+point.selector,
        point.alternatives.map(row=>row.key+' '+(row.reason?reason(row.reason):(row.score?.toFixed(3)??'sem nota'))).join(' · ')]))+
      column(['Tentativa','Caminho','Resultado','Tokens','Custo','Checkpoint e validação'],
      run.attempts.map(a=>[a.attempt,[a.connection,a.model,a.version??'versão ausente',a.effort??'esforço desconhecido',
        a.transferred?'transferência':'',a.escalated?'escalonamento':''].filter(Boolean).join(' · '),
        a.outcome.failure??(a.outcome.accepted?'aprovado':'pendente'),a.usage.total,
        a.economic.best?money(a.economic.best.amount,a.economic.best.currency)+' · '+a.economic.best.source:'desconhecido',
        [a.checkpoint,a.handoff,a.validation].filter(Boolean).join(' · ')||'ausente'])));
  });
  return '<p>'+count+' execuções · estimado '+escape(group(cost.estimated))+' · calculado '+escape(group(cost.calculated))+
    ' · observado '+escape(group(cost.actual))+' · sem recibo '+cost.actual.missing+' · quota '+escape(group(sums.quota,'unit'))+
    ' · tentativas adicionais '+sums.retries+' · escalonamentos '+sums.escalations+' · transferências '+sums.transfers+'</p>'+list+detail('Cobertura e evidências independentes',quality+units+phases)+
    '<h3>Execuções e checkpoints</h3>'+traces.join('')+(truncated?'<p>Últimas 200. Reduza o período para consultar as demais.</p>':'');
}
function page({view,activity,sign,by,days,lab,writable}){
  const {plan,history,revision,changes}=view;
  const {policy,selected}=plan;
  const choices=Object.fromEntries(plan.rows.filter(row=>row.reason!=='denied').map(row=>[row.key,row.key+' · '+row.provider+' / '+row.model+' · '+row.effort]));
  const form=(action,body,extras={})=>{
    if(!writable)return '';
    const fixed={operation:action,expected:revision,...extras};
    const values={...fixed,check:sign(fixed)};
    return '<form method="post" action="'+workspacePath+'">'+Object.entries(values).map(([name,value])=>
      '<input type="hidden" name="'+name+'" value="'+escape(value)+'">').join('')+body+
      '<button type="submit">'+actions[action]+'</button></form>';
  };
  const settings=form('configure',select('Modo','mode',modes,policy.mode)+
    input('Economia 1 → qualidade 100','selector',policy.selector,1,100)+
    select('Modelo manual ou preferido','route',choices,policy.manual??policy.preferred??selected?.key)+
    select('Rota alternativa','fallback',{'1':'Permitida','0':'Bloqueada'},policy.fallback?'1':'0')+
    input('Tokens','tokens',policy.tokens,1,1e9)+input('Saída','output',policy.output,1,16384)+
    input('Teto em milionésimos de '+escape(policy.currency),'money',policy.money,0,1e12)+
    input('Tentativas','attempts',policy.attempts,1,13)+input('Repetições','retries',policy.retries,0,12)+
    input('Prazo em ms','elapsedMs',policy.elapsedMs,1,600000));
  const decisions=changes.map(change=>'<p>'+escape(change.key)+' · '+(change.action==='revert'?'Regressão. Reverter':'Atualizar a qualidade')+
    ' · '+escape(change.samples??change.follow?.samples)+' Cards · <code>'+escape(change.receipt.slice(0,16))+'</code></p>').join('');
  const versions=history.slice(-25).reverse().map(entry=>detail('v'+entry.seq+' · '+date(entry.at)+' · '+actions[entry.operation],
    '<p>Versão <code>'+escape(entry.hash)+'</code> · anterior <code>'+escape(entry.parent)+'</code></p>'+
    column(['Parâmetro','Valor'],Object.entries(entry.patch))+
    column(['Modelo','Decisão','Evidência','Variação'],(entry.evidence.changes??[]).map(item=>
      [item.key,item.action==='adjust'?'Atualização':'Reversão',item.receipt,percent(item.follow?.change)]))+
    column(['Modelo','Amostra','Proporção anterior','Depois','Variação'],Object.values(entry.grants).map(grant=>{
      const follow=plan.rows.find(row=>row.stats?.release===grant.activation)?.stats.follow;
      return [grant.key,grant.samples,percent(grant.before),percent(follow?.after),percent(follow?.change)];
    }))+(entry.hash!==revision?form('rollback','',{target:entry.hash}):''))).join('');
  return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>IA adaptativa · Workspace</title><style>'+layout+'</style><main><small>Workspace / Desenvolvimento'+
    (lab?' · DEV isolado · dados sintéticos':'')+'</small><h1>IA adaptativa</h1>'+
    '<p>Card '+escape(selected?view.card+' · '+selected.key+' · '+selected.provider:view.card+' · sem rota elegível')+
    ' · versão '+history.length+'</p><nav><a href="#politica">Política</a><a href="#rotas">Rotas</a>'+
    '<a href="#historico">Histórico</a><a href="#aprendizado">Aprendizado</a></nav>'+
    '<section id="politica"><h2>Política efetiva</h2><p>'+escape(modes[policy.mode])+' · peso '+policy.selector+
    ' · '+policy.tokens+' tokens · teto '+policy.money+' µ'+escape(policy.currency)+' · '+policy.attempts+' tentativas · '+
    (policy.fallback?'alternativa permitida':'alternativa bloqueada')+'</p>'+settings+
    detail('Origem e limites herdados',column(['Opção','Definição'],Object.entries(policy.sources))+
    column(['Nível','Restrição'],policy.locks.map(lock=>[lock.level,lock.mode])))+'</section>'+
    '<section id="rotas"><h2>Comparar rotas</h2><p>O Controle administra as conexões. A seleção combina qualidade, economia e penalidades depois dos limites de acesso, validação e orçamento.</p>'+routes(plan)+'</section>'+
    '<section id="historico"><h2>Histórico de uso e qualidade</h2><form method="get" action="'+workspacePath+'">'+
    select('Agrupar por','by',groups,by)+select('Período em dias','days',{1:'1',7:'7',30:'30',90:'90'},String(days))+
    '<button>Consultar</button></form>'+trajectory(activity)+'</section>'+
    '<section id="aprendizado"><h2>Aprendizado e versões</h2>'+decisions+
    ['adjust','revert'].filter(kind=>changes.some(item=>item.action===kind)).map(kind=>form(kind==='adjust'?'approve':'revert','',
      {proposal:view.fingerprint})).join('')+versions+
    (history.length?form('rollback','',{target:'0'.repeat(64)}):'<p>Política original em uso.</p>')+'</section></main></html>';
}

function unique(data){
  const result=Object.fromEntries(data);
  ensure([...data].length===Object.keys(result).length,'duplicate-field');
  return result;
}
function decode(input){
  const params=unique(new URLSearchParams(input));
  const {operation,expected,check,proposal,target,...fields}=params;
  const fixed={operation,expected};
  if(target)fixed.target=target;
  if(proposal)fixed.proposal=proposal;
  ensure(Object.hasOwn(actions,operation),'invalid-control');
  if(operation!=='configure'){
    ensure(!Object.keys(fields).length,'invalid-fields');
    return {fixed,check,command:fixed};
  }
  const {mode,route,fallback,...values}=fields;
  const keys=['selector','tokens','money','elapsedMs','output','attempts','retries'];
  ensure(Object.hasOwn(modes,mode)&&['0','1'].includes(fallback)&&Object.keys(values).length===keys.length&&
    keys.every(key=>/^(0|[1-9][0-9]{0,12})$/.test(values[key])),'invalid-fields');
  const patch={mode,fallback:fallback==='1',...Object.fromEntries(keys.map(name=>[name,Number(values[name])]))};
  if(mode==='manual')patch.manual=route;
  if(mode==='preferred')patch.preferred=route;
  return {fixed,check,command:{...fixed,patch}};
}

// Mount on the authenticated Workspace host. Session and Card resolution come
// from that host on each request. A connection grant never travels here.
export function workspacePolicyPanel({origin,authenticate,secret,clock=Date.now}){
  ensure(Buffer.isBuffer(secret)&&secret.length>=32&&new URL(origin).origin===origin,'panel-not-configured');
  return async(req,res)=>{
    const send=(status,text='')=>{
      res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
        'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'; form-action 'self'; base-uri 'none'",
        'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...(status===303?{Location:workspacePath}:{})});
      res.end(text);
    };
    try{
      if(req.headers.host!==new URL(origin).host)return send(403);
      const url=new URL(req.url,origin);
      if(url.origin!==origin||url.pathname!==workspacePath)return send(404);
      const session=await authenticate(req);
      if(!session?.canRead||session.product!=='workspace'||!session.sessionId)return send(403);
      const {job,cycle,canChange}=session;
      const sign=fixed=>createHmac('sha256',secret).update(digest([session.sessionId,digest(job),fixed])).digest('hex');
      if(req.method==='POST'){
        if(req.headers.origin!==origin||canChange!==true)return send(403);
        if(req.headers['content-type']!=='application/x-www-form-urlencoded')return send(415);
        let body='';
        for await(const chunk of req){
          if(body.length+chunk.length>4096)return send(413);
          body+=chunk;
        }
        const {fixed,check,command}=decode(body);
        if(!/^[a-f0-9]{64}$/.test(check??'')||!timingSafeEqual(Buffer.from(check),Buffer.from(sign(fixed))))return send(403);
        cycle.change(job,command);
        return send(303);
      }
      if(req.method!=='GET')return send(405);
      const {by='agent',days='7',...other}=unique(url.searchParams);
      ensure(!Object.keys(other).length&&Object.hasOwn(groups,by)&&['1','7','30','90'].includes(days),'invalid-filter');
      const to=clock();
      const view=cycle.inspect(job);
      const activity=cycle.activity(job,{from:to-Number(days)*86400000,to,by});
      return send(200,page({view:{...view,card:job.taskId},activity,sign,by,days:Number(days),
        writable:canChange===true,lab:activity.report.source==='laboratory'}));
    }catch(error){
      if(/forbidden|denied/.test(error.message))return send(403,'Acesso recusado.');
      if(/stale-policy|expired-recommendation/.test(error.message))return send(409,'Recarregue a política e confira a nova revisão.');
      return send(422,'Não foi possível aplicar esta operação. Confira os limites herdados e os campos.');
    }
  };
}
