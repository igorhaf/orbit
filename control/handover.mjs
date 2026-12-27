// The incumbent and Control sign the same stable observation. Delegating
// operations never approves a release or grants access to an AI provider.
import {fingerprint,requireState} from '../tools/orbit/generation-baseline.mjs';
import {readPrivateJson} from './native-settings.mjs';

export const delegation='orbit.control/git-and-traffic/1';

export function handoverFromObservation(proof,manifest){
  const {observation}=proof;
  const body=observation.body;
  if(body.supervisor?.handover!==delegation)return null;
  return {schema:delegation,registry:body.registry,manifest,sequence:body.sequence,
    commit:body.supervisor.commit,observation:fingerprint(observation),record:fingerprint(proof)};
}

// Only called with the result of inspectStableRelease, which verifies both
// signatures, six Git sources, tags, artifacts and eight live listeners.
export function authorizeBootstrap(snapshot,revision,directory,now=Date.now()){
  const {release,registry}=snapshot,grant=release.handover;
  requireState(release.status==='resolved'&&release.checkedAt<=now&&now<release.expires&&
    release.baseline===revision&&grant?.schema===delegation&&grant.commit===revision&&
    grant.registry===registry&&grant.manifest===release.manifest&&grant.sequence===release.sequence,
    'control-handover-required');
  const check=observed=>{
    // Withdrawal or replacement invalidates this instance. Each operation
    // still needs its own independently signed live witness and GRG.
    const record=readPrivateJson(directory,'stable-release.json',1048576);
    requireState(fingerprint(record)===grant.record,'control-handover-withdrawn');
    if(observed)requireState(observed.control?.handover===grant.observation&&
      observed.manifest===grant.manifest&&observed.sequence===grant.sequence,'control-baseline-drift');
  };
  check();
  return check;
}
