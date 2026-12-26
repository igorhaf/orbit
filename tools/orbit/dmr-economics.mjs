import {modelId} from './acm-adapters.mjs';

export function requireFact(condition){
  if(!condition)throw Error('Invalid DMR observation');
}
const count=value=>Number.isSafeInteger(value)&&value>=0;
const currency=value=>typeof value==='string'&&/^[A-Z]{3}$/.test(value);
const money=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
const types=new Set(['input','output','cacheRead','cacheWrite','tool','batchInput','batchOutput','other']);
const units=new Set(['token','request','call','second','hour','item','byte','character','image']);

export function rateTable({currency:code,lines}){
  requireFact(currency(code)&&Array.isArray(lines)&&lines.length>0&&lines.length<=128);
  const keys=new Set();
  return {currency:code,lines:lines.map(({type,unit,per,amount,name=type})=>{
    requireFact(types.has(type)&&units.has(unit)&&modelId(name)&&!keys.has(name)&&
      count(per)&&per>0&&money(amount));
    keys.add(name);
    return {name,type,unit,per,amount};
  })};
}

// Meters are disjoint billing bins. Never add a cached token twice or infer
// unit prices from plan limits. Require every billed amount, even for a free tier.
export function priceUsage(table,usage,phase){
  const unknown={kind:'unknown',amount:null,currency:table?.currency??null};
  if(!table||!Array.isArray(usage)||!usage.length||usage.length>128)return unknown;
  let total=0;
  const seen=new Set();
  for(const meter of usage){
    const rate=table.lines.find(row=>row.name===meter?.name);
    if(!rate||rate.unit!==meter.unit||seen.has(rate.name)||!count(meter.quantity))return unknown;
    total+=meter.quantity/rate.per*rate.amount;
    seen.add(rate.name);
  }
  return Number.isFinite(total)?{kind:phase,amount:total,currency:table.currency}:unknown;
}

export function settlement(snapshot,{actual,quota,usage}){
  const result={calculated:priceUsage(snapshot.table,usage,'calculated'),actual:null,quota:null};
  if(actual!=null){
    requireFact(currency(actual.currency)&&money(actual.amount)&&modelId(actual.receipt));
    result.actual={kind:'observed',amount:actual.amount,currency:actual.currency,receipt:actual.receipt};
  }
  if(quota!=null){
    requireFact(snapshot.billing==='subscription'&&count(quota.used)&&modelId(quota.unit)&&
      (quota.limit==null||count(quota.limit))&&modelId(quota.receipt));
    result.quota={kind:'quota',unit:quota.unit,used:quota.used,limit:quota.limit??null,receipt:quota.receipt};
  }
  return result;
}
