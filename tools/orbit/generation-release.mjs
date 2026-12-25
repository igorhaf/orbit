import {verifyTransition} from './global-reconciliation.mjs';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {verifyProof,verifyVersionManifest,git,createVersionManifest,formalTagName,formalVersionTagMessage,
  requireState,fingerprint,hash,head,dirty,sourceComposition} from './generation-baseline.mjs';
import {persist,readState,identity,withEnvironmentLocks,journal} from './generation-store.mjs';

// Only the stable supervisor can supply these ports. No shell command, SQL or
// destination comes from a promotion request. A laboratory grant is single-use.
export function composeCandidate({root,origin,result,artifact,settings,compatibility,demand}){
  const composition=sourceComposition(root);
  const {commit,tree,gate,files,version}=result;
  requireState(!dirty(root) && composition.revision===commit && composition.tree===tree &&
    !composition.differences.length && composition.registry && composition.scaffold,'invalid-composition');
  requireState(origin.status==='resolved' && demand.baseline===origin.baseline &&
    git(root,'rev-list','--parents','-n','1',commit)===commit+' '+origin.baseline &&
    fingerprint(git(root,'diff','--name-only','--no-renames',origin.baseline,commit).split('\n').sort())===fingerprint([...files].sort()),
    'unexpected-tree-or-parent');
  requireState(gate.ok && gate.scope==='candidate' && gate.decision==='approved' && gate.stagedTree===tree &&
    gate.candidate.head===origin.baseline && result.checks.length && result.checks.every(check=>check.evidenceHash),
    'missing-integration-evidence');
  requireState(result.migration.hash===hash('ALTER TABLE probe ADD COLUMN IF NOT EXISTS generation text;\n') &&
    files.includes(result.migration.path) && result.migration.hash===hash(readFileSync(join(root,result.migration.path))),
    'unreviewed-migration');
  return createVersionManifest({component:'laboratory',repositoryId:demand.repositoryId,version,commit,
    branch:'feature/see-'+demand.executionId,tag:formalTagName('laboratory',version),
    operation:'candidate-only',environment:'laboratory',origin:origin.manifest,composition,
    migration:result.migration,card:demand.cardId,revision:demand.revision,execution:demand.executionId,files,context:result.context,
    gate:fingerprint(gate),checks:result.checks,consumers:result.consumers,artifact:hash(artifact),
    configuration:fingerprint(settings),compatibility});
}

export function publishCandidate(repo,home,manifest,artifact){
  const {commit,branch,tag,component,version}=manifest.payload;
  requireState(verifyVersionManifest(manifest) && component==='laboratory' && tag===formalTagName(component,version) &&
    manifest.payload.artifact===hash(artifact) && git(repo,'rev-parse','refs/heads/'+branch)===commit,'publication-drift');
  const file=join(home,'artifacts',manifest.payload.artifact+'.json');
  persist(file,JSON.parse(artifact),{immutable:true});
  requireState(hash(readFileSync(file))===manifest.payload.artifact,'unsealed-artifact');
  persist(join(home,'versions',manifest.manifestSha256+'.json'),manifest,{immutable:true});
  const message=formalVersionTagMessage(manifest);
  if(!git(repo,'tag','--list',tag))git(repo,'tag','-a',tag,commit,'-m',message);
  requireState(git(repo,'rev-parse',tag+'^{commit}')===commit &&
    git(repo,'tag','-l',tag,'--format=%(contents)')===message,'version-already-bound');
  return file;
}

export function admission(manifest,target,previous,attempt,homolog=null){
  requireState(['homolog','replica'].includes(target),'global-gate-required');
  return {operation:'laboratory-transition',attempt:identity(attempt),target,predecessor:previous,
    manifest:manifest.manifestSha256,artifact:manifest.payload.artifact,homolog};
}

export function transitionManager({home,repo,approver,supervisor,adapter,admitted,verifyEvidence,reconciliation}){
  requireState(approver && supervisor && !approver.equals(supervisor),'independent-authorities-required');
  const pointer=target=>join(home,'deployed-'+identity(target)+'.json');
  const current=target=>readState(pointer(target));
  const lock=(target,fn)=>withEnvironmentLocks(home,['orbit-integration',target],fn);
  function inspect(subject,manifest,authorization){
    const body=manifest?.payload;
    requireState(body && typeof body==='object' && verifyVersionManifest(manifest) && body.environment==='laboratory' && body.operation==='candidate-only' &&
      body.component==='laboratory' && body.tag===formalTagName(body.component,body.version) &&
      body.commit===body.composition.revision && body.composition.tree===git(repo,'rev-parse',body.commit+'^{tree}') &&
      git(repo,'rev-parse',body.tag+'^{commit}')===body.commit &&
      git(repo,'tag','-l',body.tag,'--format=%(contents)')===formalVersionTagMessage(manifest) &&
      hash(readFileSync(join(home,'artifacts',body.artifact+'.json')))===body.artifact &&
      body.configuration===fingerprint(adapter.settings) && verifyEvidence(manifest)===true,'candidate-drift');
    requireState(verifyProof(authorization?.approval,approver,subject) &&
      verifyProof(authorization?.control,supervisor,subject) && admitted(subject)===true,'independent-approval-required');
    requireState(body.migration?.hash===hash(git(repo,'show',body.commit+':'+body.migration.path)+'\n') &&
      fingerprint(git(repo,'show',body.commit+':'+body.migration.path)+'\n')===adapter.settings.expansion,'migration-drift');
    requireState(body.compatibility==='expand' && adapter.canRestore===true,'data-convergence-required');
    let homolog;
    if(subject.target==='replica'){
      const evidence=journal(home).events.find(entry=>entry.digest===subject.homolog);
      homolog=evidence;
      requireState(evidence?.type==='healthy' && evidence.target==='homolog' && evidence.manifest===subject.manifest &&
        evidence.artifact===subject.artifact && current('homolog').receipt===evidence.verification &&
        ['commit','tag','artifact','configuration','manifest','composition','migrationDigest'].every(
          field=>current('homolog')[field]===evidence[field]),'homolog-required');
    }
    requireState(typeof reconciliation?.observe==='function','global-gate-required');
    const live=reconciliation.observe(manifest);
    verifyTransition(manifest,{stage:'laboratory',approver,supervisor},live,homolog);
  }
  async function compensate(log,intent,reason){
    const {target,attempt,prior:previous,manifest}=intent;
    requireState(intent.snapshot.verified && intent.prior.target===target,'unsafe-recovery-source');
    const witness=log.events.find(event=>event.digest===previous.receipt);
    requireState(witness && witness.target===target && witness.commit===previous.commit &&
      witness.artifact===previous.artifact && ['verified','seed'].includes(witness.type),'unconfirmed-recovery-source');
    const data=await adapter.reconcileData(intent);
    await adapter.switchTo(target,previous);
    const health=await adapter.health(target,previous);
    requireState(health.ok && data.compatible,'manual-reconciliation-required');
    persist(pointer(target),previous);
    return log.append('rolled-back',{attempt,target,manifest,reason,data,restored:previous.commit,health});
  }
  async function recover(target){
    return lock(target,async()=>{
      const log=journal(home);
      const last=log.events.findLast(event=>event.target===target);
      if(!last || ['healthy','rolled-back','seed'].includes(last.type))return {action:'nothing-pending'};
      const intent=log.events.find(event=>event.type==='intent' && event.attempt===last.attempt && event.target===target);
      requireState(intent,'missing-recovery-intent');
      return compensate(log,intent,'interrupted-transition');
    });
  }
  async function deploy({manifest,target,attempt,authorization,homolog=null}){
    requireState(['homolog','replica'].includes(target),'global-gate-required');
    return lock(target,async()=>{
      const log=journal(home),previous=current(target);
      requireState(authorization?.approval && authorization.control,'independent-approval-required');
      const last=log.events.findLast(event=>event.target===target);
      requireState(last && ['healthy','rolled-back','seed'].includes(last.type),'recovery-required');
      requireState(!log.events.some(event=>event.attempt===attempt),'attempt-already-recorded');
      const known=log.events.find(event=>event.digest===previous.receipt);
      requireState(known && ['seed','verified'].includes(known.type) && known.target===target &&
        ['commit','version','artifact','configuration','composition','tag'].every(field=>previous[field]===known[field]) &&
        (last.type==='rolled-back'?last.restored:last.commit)===previous.commit,'deployment-pointer-drift');
      const subject=admission(manifest,target,previous.commit,attempt,homolog);
      inspect(subject,manifest,authorization);
      const preflight=await adapter.health(target,previous);
      requireState(preflight.ok && git(repo,'rev-parse',manifest.payload.commit+'^')===previous.commit,
        'unhealthy-or-stale-predecessor');
      const snapshot=await adapter.backup(target,attempt);
      requireState(fingerprint(current(target))===fingerprint(previous),'preflight-drift');
      inspect(subject,manifest,authorization);
      requireState(snapshot.verified===true,'unverified-backup');
      const intent=log.append('intent',{...subject,prior:previous,snapshot,authorization});
      const {commit,version,tag,artifact,configuration,composition}=manifest.payload;
      const next={target,commit,version,tag,artifact,configuration,composition:composition.hash,manifest:subject.manifest,
        migrationDigest:manifest.payload.migration.hash};
      let phase='migration';
      try{
        const migration=await adapter.migrate(target,attempt);
        log.append('migrated',{attempt,target,migration});
        phase='cutover';
        inspect(subject,manifest,authorization);
        await adapter.switchTo(target,next);
        log.append('switched',{attempt,target,commit});
        phase='smoke';
        const health=await adapter.health(target,next);
        requireState(health.ok,'unhealthy-generation');
        inspect(subject,manifest,authorization);
        const deployed={...next,at:new Date().toISOString(),health,migration};
        const receipt=log.append('verified',{...deployed,attempt});
        persist(pointer(target),{...deployed,receipt:receipt.digest});
        return log.append('healthy',{...deployed,attempt,verification:receipt.digest});
      }catch(error){
        log.append('failed',{attempt,target,phase,manifest:subject.manifest,reason:error.code??error.message.slice(0,120)});
        await compensate(log,intent,phase);
        throw error;
      }
    });
  }
  return {deploy,recover,current};
}
