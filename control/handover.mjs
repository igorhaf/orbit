// The incumbent and Control sign the same stable observation. Delegating
// operations never approves a release or grants access to an AI provider.
import {fingerprint,requireState} from '../tools/orbit/generation-baseline.mjs';
import {readPrivateJson} from './native-settings.mjs';

export const delegation='orbit.control/git-and-traffic/1';

// The local owner selects the control plane only. The listener snapshot
// identifies the starting installation, never a certified binary or release.
export function localAuthority(snapshot,revision){
  const {registry,hosts,channels,targets}=snapshot;
  requireState(channels===8&&targets.length===6&&targets[0].id==='supervisor'&&
    targets[0].commit===revision&&[registry,hosts].every(value=>/^[a-f0-9]{64}$/.test(value)),
    'invalid-local-observation');
  const scope={schema:'orbit.control/local-owner/1',commit:revision,registry,hosts};
  return {...scope,observation:fingerprint(scope)};
}

export function authorizeLocalOwner(grant,directory){
  const check=observed=>{
    requireState(readPrivateJson(directory,'settings.json',8192).authority==='local-owner',
      'control-handover-withdrawn');
    if(observed)requireState(observed.control?.handover===grant.observation&&
      observed.control.commit===grant.commit&&observed.baseline===grant.commit&&
      /^[a-f0-9]{64}$/.test(observed.manifest)&&Number.isSafeInteger(observed.sequence)&&observed.sequence>=1,
      'control-baseline-drift');
  };
  check();
  return check;
}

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
