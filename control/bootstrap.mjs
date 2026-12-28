// Collect public, pinned inputs for the independent release issuers. Nothing
// written by this command is a certificate or a runnable promotion request.
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {userInfo} from 'node:os';
import {isDeepStrictEqual} from 'node:util';
import {checkedBackup} from './rehearse-recovery.mjs';
import {repositoryMatrix,verifyDispatchInputs} from './inventory.mjs';
import {planSet} from './promotion-set.mjs';
import {promotionPlan} from './repositories.mjs';
import {readSettings} from './native-settings.mjs';
import {delegation} from './handover.mjs';
import {inspectControlBase} from './stable-release.mjs';
import {changeFiles,localRelease} from './connectivity.mjs';
import {fingerprint,requireState,hash,git} from '../tools/orbit/generation-baseline.mjs';

const root=resolve(import.meta.dirname,'..');
const config=join(userInfo().homedir,'.config/orbit/control-git');
const keyId=key=>hash(key.export({type:'spki',format:'der'}));

export async function requestBootstrap(directory,pin){
  const {index,checked}=checkedBackup(directory,pin);
  for(const file of Object.keys(index.files))checked(file);
  const {keys}=readSettings(config);
  const matrix=repositoryMatrix(root);
  requireState(isDeepStrictEqual(index.matrix,matrix),'outdated-recovery');
  verifyDispatchInputs(root,matrix);
  const hom=planSet(root,'hom',(id,to)=>promotionPlan(root,id,to));
  requireState(isDeepStrictEqual(hom,JSON.parse(readFileSync(checked('hom-plan.json')))),'outdated-plan');
  const dev=matrix.filter(row=>row.stage==='dev').map(({component,commit,tree})=>{
    const previous=matrix.find(row=>row.component===component&&row.stage==='prod').commit;
    const files=changeFiles(git,join(root,'products/dev',component),previous,commit);
    return {component,commit,tree,previous,changes:files.length,diff:fingerprint(files),
      connectivity:localRelease(files)?'review-local-scope':'requires-acm-or-no-change'};
  });
  const current=await inspectControlBase();
  const latest=readSettings(config).keys;
  requireState(keys.approver.equals(latest.approver)&&keys.supervisor.equals(latest.supervisor)&&
    isDeepStrictEqual(matrix,repositoryMatrix(root)),'bootstrap-drift');
  verifyDispatchInputs(root,matrix);
  return {schema:'orbit.control-bootstrap-request/1',stage:'prod',approved:false,activated:false,
    requestedHandover:current.localOwner?null:delegation,backup:pin,planHash:fingerprint(hom),
    ...(current.localOwner?{authority:'local-owner',observation:current.localOwner.observation}:{}),
    authorities:{approver:keyId(keys.approver),supervisor:keyId(keys.supervisor)},
    mode:current.mode,registry:current.registry,targets:current.targets,hosts:current.hosts,channels:current.channels,
    stable:current.release.status,handoverVerified:Boolean(current.release.handover),
    requiredReleaseFields:current.localOwner?[]:['artifact','version','tag','contract','migrations','scaffold','health'],
    dev};
}

if(process.argv[1]===import.meta.filename){
  requireState(process.argv.length===5&&process.argv[2]==='--request','expected-request-backup-and-sha256');
  console.log(JSON.stringify(await requestBootstrap(resolve(process.argv[3]),process.argv[4]),null,2));
}
