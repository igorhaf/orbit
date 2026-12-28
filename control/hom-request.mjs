// Local operator outbox. These unsigned inputs never enter the signed proposal queue.
import {linkSync,lstatSync,mkdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {dirty,fingerprint,git,hash,requireState} from '../tools/orbit/generation-baseline.mjs';
import {layout,pendingSet,repositoryMatrix,verifyDispatchInputs,verifyInitialComposition} from './inventory.mjs';
import {checkPrivateDirectory,readPrivateJson} from './native-settings.mjs';
import {changeFiles,localRelease} from './connectivity.mjs';
import {nativeComponents} from '../tools/orbit/composition-manifest.mjs';
const maxBytes=2097152;
const keyId=key=>hash(key.export({type:'spki',format:'der'}));
export function homRequests({root,directory,keys,observation,checkCurrent,delivery}){
  const outbox=join(directory,'hom-requests');
  const authorities={approver:keyId(keys.approver),supervisor:keyId(keys.supervisor)};
  const schema='orbit.control/hom-request/1';
  const changesFor=matrix=>matrix.filter(r=>r.stage==='dev'&&matrix.some(other=>other.component===r.component&&
    other.stage==='hom'&&other.commit!==r.commit));
  const identity=matrix=>({schema,stage:keys.stage,
    ...(changesFor(matrix).some(r=>nativeComponents.includes(r.component))?{scope:'orbita'}:{}),supervisor:matrix[0].commit,matrix:fingerprint(matrix),
    observation,authorities});
  const filename=id=>id+'.json';
  function read(id){
    checkPrivateDirectory(directory);
    if(!lstatSync(outbox,{throwIfNoEntry:false}))return null;
    checkPrivateDirectory(outbox);
    if(!lstatSync(join(outbox,filename(id)),{throwIfNoEntry:false}))return null;
    const record=readPrivateJson(outbox,filename(id),maxBytes);
    requireState(record?.id===id&&record.approved===false&&record.activated===false&&
      record.digest===fingerprint(record.request),'invalid-hom-request');
    return record;
  }
  function status(matrix){
    const scope=identity(matrix),id=fingerprint(scope);
    const changed=changesFor(matrix).filter(r=>!scope.scope||nativeComponents.includes(r.component));
    const members=changed.map(r=>r.component);
    if(!changed.length)return null;
    if(dirty(root))return {id,members,count:changed.length,blocked:'supervisor'};
    const {composition}=layout(root);
    for(const row of changed){
      const component=composition.components.find(c=>c.id===row.component);
      for(const stage of ['dev','hom']){
        const checkout=join(root,component[stage+'Checkout']);
        if(dirty(checkout))return {id,members,count:changed.length,blocked:stage,component:row.component};
      }
    }
    const stored=read(id);
    const report=scope.scope&&delivery?.compatibility(matrix,'hom');
    const verified=Boolean(report&&(!stored||report.plan===fingerprint(stored.request.plan)));
    return {id,members,scope:scope.scope,count:changed.length,prepared:Boolean(stored),verified};
  }
  function build(id,manager){
    checkCurrent();
    const matrix=repositoryMatrix(root),scope=identity(matrix);
    requireState(id===fingerprint(scope)&&!dirty(root)&&!pendingSet(root),'hom-request-drift');
    if(keys.stage==='prod'){
      verifyInitialComposition(root);
      verifyDispatchInputs(root,matrix);
    }
    const set=manager.planSet('hom',scope.scope);
    requireState(set.steps.length&&set.matrix===scope.matrix,'no-hom-changes');
    const {storage,composition}=layout(root);
    const changes=set.steps.map(({component,source,destination})=>{
      const repo=join(storage,component+'.git');
      const files=changeFiles(git,repo,destination.commit,source.commit);
      const target=composition.components.find(c=>c.id===component);
      for(const [checkout,ref] of [[target.devCheckout,source],[target.homCheckout,destination]]){
        const path=join(root,checkout);
        requireState(git(path,'rev-parse','--git-common-dir')===repo&&git(path,'rev-parse','HEAD')===ref.commit&&
          git(path,'branch','--show-current')===ref.branch&&!dirty(path),'hom-checkout-drift');
      }
      return {component,files,diff:fingerprint(files),connectivity:localRelease(files)?'review-local-scope':'requires-acm-or-no-change'};
    });
    checkCurrent();
    requireState(!pendingSet(root)&&isDeepStrictEqual(matrix,repositoryMatrix(root)),'hom-request-drift');
    const request={...scope,plan:set.steps.length===1?set.steps[0]:set,changes};
    return {id,request,digest:fingerprint(request),approved:false,activated:false};
  }
  function get(id,manager,create=false){
    const record=build(id,manager);
    const prior=read(id);
    if(!prior&&create){
      const text=JSON.stringify(record,null,2)+'\n';
      requireState(Buffer.byteLength(text)<=maxBytes,'hom-request-too-large');
      if(!lstatSync(outbox,{throwIfNoEntry:false}))mkdirSync(outbox,{mode:0o700});
      checkPrivateDirectory(outbox);
      const tmp=join(outbox,'.'+randomUUID());
      writeFileSync(tmp,text,{flag:'wx',mode:0o600,flush:true});
      try{linkSync(tmp,join(outbox,filename(id)));}
      catch(error){if(error.code!=='EEXIST')throw error;}
      finally{unlinkSync(tmp);}
    }
    requireState(isDeepStrictEqual(prior??read(id),record),'hom-request-missing-or-changed');
    return record;
  }
  return {status,get};
}
