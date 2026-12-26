import {parseArgs} from 'node:util';
import {routingLaboratory,task} from './mpr-laboratory.mjs';

const reasons={
  'no-ai':'IA desativada', 'provider-only':'fora do provedor permitido', 'manual-only':'fora da escolha manual',
  'effort-unavailable':'esforço indisponível','unknown-cost':'custo desconhecido','capability-unavailable':'capacidade indisponível',
  'paid-denied':'gasto sem autorização','transfer-denied':'transferência não autorizada',
  'circuit-open':'circuito aberto','context-limit':'limite de contexto','time-limit':'limite de tempo',
  'token-budget':'orçamento de tokens','retry-limit':'tentativas esgotadas','mandatory-context':'evidência obrigatória não cabe',
  'rate-limited':'limite temporário','output-limit':'reserva de saída insuficiente','quality-floor':'qualidade abaixo do mínimo',
  'not-allowed':'rota sem autorização','quota-exhausted':'quota esgotada','money-limit':'limite monetário',
  'access-unconfirmed':'acesso a confirmar','data-denied':'classe de dados recusada','already-tried':'tentativa já realizada',
  'input-limit':'limite de entrada','denied':'sem permissão','validation-failed':'verificação insuficiente'
};
const decimal=n=>Number.isFinite(n)?n.toFixed(4):'desconhecido';
const explain=reason=>reasons[reason]??reason;
export function renderPlan(plan){
  const lines=['Preferência '+plan.policy.selector+' · '+plan.policy.mode+' · origem '+plan.policy.sources.selector+
    ' · '+plan.version,'Orçamento · '+plan.spent.tokens+' de '+plan.policy.tokens+
    ' tokens · '+plan.spent.attempts+' de '+plan.policy.attempts+' tentativas · validação reservada '+plan.policy.validationTokens];
  for(const row of plan.rows){
    const binding=[row.key,row.provider,row.connection,row.billing,row.model,row.effort].join(' / ');
    if(row.reason){lines.push('Recusado · '+binding+' · '+explain(row.reason));continue;}
    const charge=row.micros===null?'quota '+row.quota+' de '+row.remainingQuota+' · custo monetário desconhecido':
      row.currency+' '+decimal(row.estimate)+' · teto '+row.micros+' micro-unidades';
    lines.push((plan.selected===row?'Escolhido':'Elegível')+' · '+binding+' · '+charge,
      '  qualidade '+decimal(row.metrics.quality)+' · economia '+decimal(row.score.economy)+
      ' · penalidade '+decimal(row.score.penalty)+' · total '+decimal(row.score.utility)+
      ' · amostra '+row.metrics.attempts+(row.metrics.uncertain?' (incerta)':'')+
      ' · contexto '+row.inputTokens+' · saída '+row.maxOutputTokens);
  }
  if(!plan.selected)lines.push('Inferência pendente. O trabalho determinístico continua disponível.');
  return lines.join('\n');
}

export function renderTrail(events){
  return events.flatMap(event=>{
    if(event.kind==='dispatch')return [renderPlan(event.data)];
    if(event.kind==='outcome')return ['Resultado · '+explain(event.data.code)+
      ' · tokens '+event.data.chargedTokens+' ('+event.data.accounting+') · tempo '+event.data.elapsedMs+' ms'];
    if(event.kind==='bound'&&event.data.proof.handoff){
      const proof=event.data.proof.handoff;
      return ['Retomada · '+proof.previous+' → '+proof.recipient+' · efeitos confirmados '+proof.effectCount,
        'Contexto entregue (SHA-256) · '+proof.context,'Recibo de passagem · '+proof.hash];
    }
    if(event.kind==='pause')return ['Em espera · '+explain(event.data.reason)];
    return [];
  }).join('\n');
}

if(process.argv[1]===import.meta.filename){
  const {values}=parseArgs({options:{mode:{type:'string',default:'auto'},selector:{type:'string',default:'50'},
    choice:{type:'string'},scenario:{type:'string',default:'normal'},json:{type:'boolean'}}});
  if(!['normal','no-access','effort','unknown-price','quota','budget'].includes(values.scenario)||
     !/^(?:[1-9][0-9]?|100)$/.test(values.selector))throw Error('Cenário ou seletor inválido');
  const cleanup=[];
  try{
    const lab=await routingLaboratory({after:fn=>cleanup.push(fn)});
    const policy=lab.layers[0];
    policy.mode=values.mode;
    policy.selector=Number(values.selector);
    if(values.mode==='manual')policy.manual=values.choice;
    if(values.mode==='preferred')policy.preferred=values.choice;
    if(values.scenario==='no-access')policy.allow=[];
    if(values.scenario==='quota')for(const offer of lab.bindings)offer.quota=0;
    if(values.scenario==='effort')for(const offer of lab.bindings)offer.effort='unconfirmed';
    if(values.scenario==='budget')policy.tokens=policy.validationTokens;
    if(values.scenario==='unknown-price')lab.state.reviews.get('other')({
      table:{currency:'USD',lines:[{type:'input',unit:'token',per:1000,amount:1}]}});
    const plan=lab.router.preview(task);
    console.log(values.json?JSON.stringify({simulated:true,plan},null,2):
      'Órbita · Simulação DEV local · metadados e tarifas sintéticos\n'+renderPlan(plan));
  }finally{for(const cleanupTask of cleanup.reverse())cleanupTask();}
}
