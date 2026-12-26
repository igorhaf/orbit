import {performanceLaboratory,independent} from './epr-laboratory.mjs';

const group=process.argv[2]??'layer';
if(!['layer','agent','project','card','execution'].includes(group)||process.argv.length>3){
  throw Error('Uso: node tools/orbit/epr-console.mjs [layer|agent|project|card|execution]');
}
const cleanup=[];
try{
  const lab=await performanceLaboratory({after:fn=>cleanup.push(fn)},{learning:{enabled:true}});
  lab.layers[0].mode='manual';
  lab.layers[0].manual='paid';
  lab.pin('other','pinned-v1');
  const start=Date.now()-1;
  const results=[];
  for(let n=0;n<9;n++){
    const {job,detail}=await lab.observe();
    if(n<8)lab.assess(job,{...independent(n<6),business:n<5});
    results.push(detail);
  }
  const first=results[0].run.attempts[0];
  lab.registry.settle('operator','other',first.decision,{actual:{amount:.03,currency:'USD',receipt:'fixture-1'}});
  const id=results[0].run.work.execution;
  lab.epr.reconcile(id,lab.epr.read(id).revision);
  const calls=lab.calls.length;
  const job=lab.next();
  const row=lab.router.preview(job).selected;
  const study=lab.epr.cohortFor(job,lab.policy(),row);
  const summary=lab.epr.report({from:start,to:Date.now(),by:group});
  const unknown=value=>value??'desconhecido';
  const percent=value=>value==null?'desconhecido':(100*value).toFixed(1)+'%';
  const amount=metric=>metric.groups.map(group=>group.subtotal.toFixed(3)+' '+group.currency).join(' + ')||'desconhecido';
  console.log('EPR · DEV · laboratório sintético · medição local de duração · contadores ACM simulados');
  console.log('Fonte '+summary.source+' · '+first.model.provider+' · '+first.model.version+
    ' · esforço solicitado '+first.model.requestedEffort+' · janela '+summary.from+'–'+summary.to);
  for(const entry of summary.rows){
    console.log(group+' '+entry.key+' · '+entry.executions+' execução(ões) · '+entry.attempts+' tentativa(s) · '+
      unknown(entry.operatingTime.total)+' ms · '+unknown(entry.tokens.total.total)+' tokens');
    console.log('  Estimado '+amount(entry.money.estimated)+' · calculado '+amount(entry.money.calculated)+
      ' · observado parcial '+amount(entry.money.actual)+' · sem recibo '+entry.money.actual.missing+
      ' · observado ou calculado '+amount(entry.money.observedOrCalculated));
    console.log('  Engenharia '+percent(entry.indicators.engineering.fraction)+' · testes '+percent(entry.indicators.tests.fraction)+
      ' · negócio '+percent(entry.indicators.business.fraction)+' · aceite humano '+percent(entry.indicators.accepted.fraction));
  }
  const sample=study.quality;
  console.log('Coorte '+study.cohort+' · '+sample.samples+'/'+study.minimum+' Cards · verificados '+sample.successes+
    ' · taxa '+percent(sample.fraction)+' · suavizada '+percent(sample.smoothed)+' · IC 95% '+sample.interval95.map(percent).join(' a '));
  console.log('Exclusões '+JSON.stringify(study.issues)+' · alterações de qualidade '+percent(row.fit)+' → '+percent(row.metrics.quality)+
    ' · chamadas adicionais '+(lab.calls.length-calls));
}finally{
  for(const close of cleanup.reverse())await close();
}
