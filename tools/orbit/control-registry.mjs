import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

export function checkIntegrity(){
  const folder=join(import.meta.dirname,'control');
  const receipt=JSON.parse(readFileSync(join(folder,'candidate.json'),'utf8'));
  const digest=createHash('sha256').update(readFileSync(join(folder,'orbit-control.patch'))).digest('hex');
  if(receipt.repository!=='orbit-control'||receipt.authority!==false||receipt.stage!=='dev'||
    receipt.branch!=='control-dev'||receipt.preview!=='control-homolog'||receipt.stable!=='control'||
    !receipt.files || receipt.sha256!==digest)throw Error('Invalid CONTROL DEV source receipt');
  return receipt;
}

export function controlContract(){
  const {repository,branch,preview,stable,sha256}=checkIntegrity();
  return {repository,kind:'native',commercial:false,status:'dev-candidate',owner:'G11',
    evidence:'tools/orbit/control/candidate.json',sourceHash:sha256,operationalAuthority:false,
    authority:'workspace-until-approved-handover',runtimeIndependent:true,
    stages:[branch,preview,stable].map((ref,index)=>({branch:ref,previewOnly:index<2,
      mounted:false,operationalAuthority:false,observed:null}))};
}
