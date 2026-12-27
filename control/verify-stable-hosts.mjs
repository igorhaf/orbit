// Import the supervisor modules without starting any listener or worker.
import {createHash} from 'node:crypto';
import {stable} from '../tools/orbit/host-sources.mjs';
import {supervisor} from '../tools/orbit/stable-sources.mjs';
import {classifyRuntimeOwnership,architectureReviews} from '../tools/orbit/architecture/runtime-ownership.mjs';
import {loadWorkspaceConfig} from '../tools/orbit/workspace-config.mjs';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {stagePlans} from './stage-layout.mjs';
import {parser} from '../tools/orbit/source-parser.mjs';
import './native-promotions.mjs';
import './prepare-stages.mjs';
import './verify-composition.mjs';
import './product-remotes.mjs';
import './scopes.mjs';
import '../tools/orbit/oke.mjs';
import '../tools/orbit/knowledge.mjs';
import '../tools/orbit/mpr-policy.mjs';

export function verifyHosts(){
  const config=loadWorkspaceConfig(supervisor);
  const composition=loadComposition(supervisor);
  const branches=composition.components.flatMap(c=>['dev','hom'].map(stage=>({component:c.id,stage,branch:c.branches[stage]})));
  const plans=stagePlans(composition,config.runtimes,branches,stable);
  classifyRuntimeOwnership(supervisor,config,[]);
  const reviews=[...architectureReviews(supervisor,config).values()].flat();
  const status=reviews.map(({path,copies,recordedAt,evidenceCurrent})=>[path,copies,recordedAt,evidenceCurrent]);
  const reviewDigest=createHash('sha256').update(JSON.stringify(status)).digest('hex');
  return {reviewDigest,stages:plans.map(p=>p.slot),compiler:parser(supervisor).version,
    reviews:reviews.length,currentEvidence:reviews.filter(r=>r.evidenceCurrent).length};
}
if(process.argv[1]===import.meta.filename)console.log(JSON.stringify(verifyHosts()));
