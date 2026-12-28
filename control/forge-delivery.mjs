// Read the Forge outbox without copying proposals into the operator queue.
// Evidence is informational. Only the ordinary promotion manager authorizes a write.
import {join} from 'node:path';
import {lstatSync} from 'node:fs';
import {nativeComponents} from '../tools/orbit/composition-manifest.mjs';
import {fingerprint,requireState} from '../tools/orbit/generation-baseline.mjs';
import {readPrivateJson} from './native-settings.mjs';
import {setSchema} from './promotion-set.mjs';

export function forgeDelivery(directory){
  const read=name=>{
    if(!lstatSync(join(directory,name),{throwIfNoEntry:false}))return;
    return readPrivateJson(directory,name,2097152);
  };
  function compatibility(matrix,to){
    const report=read('compatibility-'+to+'.json');
    if(!report||report.matrix!==fingerprint(matrix))return;
    const from=to==='hom'?'dev':'hom';
    const expected=matrix.filter(row=>row.stage===(nativeComponents.includes(row.component)?from:to));
    requireState(report.scope==='orbita'&&report.stage===from&&report.target===to&&
      report.supervisor===matrix[0].commit&&report.verification==='passed'&&report.activated===false&&
      report.selected.length===expected.length&&expected.every(row=>report.selected.some(s=>
        s.id===row.component&&s.commit===row.commit&&s.tree===row.tree)),'wrong-forge-composition');
    return report;
  }
  function pending(existing){
    const rows=[...existing];
    for(const to of ['hom','prod']){
      if(rows.length>=10)break;
      const proposal=read('promotion-'+to+'.json');
      if(!proposal)continue;
      const intent=proposal.intent,plan=intent?.plan;
      if(Number.isSafeInteger(intent?.expires)&&intent.expires<=Date.now())continue;
      requireState(plan?.to===to&&plan.from===(to==='hom'?'dev':'hom')&&
        (plan.schema===setSchema?plan.scope==='orbita'&&plan.steps.every(s=>nativeComponents.includes(s.component)):
          plan.schema==='orbit.product-promotion/1'&&nativeComponents.includes(plan.component)),'invalid-forge-delivery');
      const prior=rows.find(r=>fingerprint(r.intent)===fingerprint(intent));
      if(prior)requireState(fingerprint(prior)===fingerprint(proposal),'conflicting-forge-delivery');
      else rows.push(proposal);
    }
    return rows;
  }
  return {compatibility,pending};
}
