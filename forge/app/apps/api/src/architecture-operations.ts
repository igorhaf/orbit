import {isValidationSummary,validationCounterNames} from './domain/validation-summary';
import {linkedObservationJoin,linkedObservationColumns} from './architecture-run-link';
import {HttpException} from '@nestjs/common';
import type {Db} from './db';
import type {AccessService} from './access/access';

const psrCounters=['runtimes','projections','projectionDivergences','ownershipPending','ownershipReviewed','workingTreeChanges','liveCatalogs','activePlugins','observedSources'] as const;
const runtimeHealthCounters=['healthyRuntimes','observedDatabases','alignedMigrationLedgers','verifiedCoreIdentities','distinctDatabases','alignedRegistryEntries'] as const;
const pluginLifecycleCounters=['lifecycleCatalogs','eligiblePlugins','installedPlugins','alignedPluginLifecycles','divergentPluginLifecycles'] as const;
const daCounters=['changedFiles','impactedFiles','affectedRuntimes','affectedPluginReferences','recommendedChecks','unknownFiles'] as const;
const structuralCounters=['changedSymbols','contractChanges','implementationChanges','structuralUnavailable','changedMigrations','projectedFiles','unitTests','integrationTests','browserTests','toolingTests'] as const;
const behaviorCounters=['classifiedBehaviorChanges','unclassifiedBehaviorChanges','conditionChanges','returnChanges','errorHandlingChanges','callChanges','assignmentChanges','asyncControlChanges'] as const;
const semanticCounters=['semanticResolvedSymbols','semanticEquivalentSymbols','semanticChangedSymbols','semanticReviewRequired','semanticGuardProofs','semanticPartitionCases','semanticEvaluatedCases','semanticReviewGroups','semanticAvoidedReviews','structuralPairsParsed','structuralPairsReused'] as const;
const relocationCounters=['semanticRelocationGroups','semanticRelocationReviewSites'] as const;
const semanticDetailCounters=['semanticSignatureOnlyReviews','semanticSignatureReviews','semanticScopedBodyProofs','semanticExactMemberRelocations','semanticNamedBodyRelocations','semanticMemberBodyRelocations','semanticBindingCandidatesObserved'] as const;
const reexportCounters=['semanticModuleNamedReexportSites', 'semanticModuleReexportCycleSites', 'semanticModuleReexportLimitedSites', 'semanticModuleChangedOriginAliases', 'semanticModuleReexportTargetsRead'] as const;
const moduleTargetCounters=['semanticModuleAliases','semanticModuleSites','semanticModuleResolvedSites','semanticModuleAmbiguousSites','semanticModuleUnavailableSites','semanticModuleLimitedSites','semanticModuleDirectExportSites','semanticModuleUnconfirmedExportSites','semanticModuleIdenticalAliases','semanticModuleChangedAliases','semanticModuleMixedAliases','semanticModuleUnresolvedAliases','semanticModuleSameSpecifierChangedAliases','semanticModulePhysicalTargetsRead','semanticModuleUniqueTargetContents','semanticModuleReusedTargetContents'] as const;
const pceImpactCounters=['pceDependencyEdges','pceKnowledgeConflicts'] as const;
const pluginInventoryCounters=['pluginAvailableCapabilities','pluginDependencyReferences','pluginBlocked','pluginVersionDivergences'] as const;
const validationCounters=validationCounterNames;
const contracts={
  validation:{core_validation_observed:validationCounters,verification_observed:validationCounters},
  pce:{dependency_cycles_observed:['pceCycleAnalyses','pceDependencyEdges','pceSourceCycles','pceBoundaryViolations']},
  psr:{snapshot_observed:psrCounters,runtime_health_observed:[...psrCounters,...runtimeHealthCounters],runtime_lifecycle_observed:[...psrCounters,...runtimeHealthCounters,...pluginLifecycleCounters]},
  kr:{record_reconciled:['createdRecords','updatedRecords','reusedRecords','reviewedSources','changedSources']},
  oke:{index_updated:['indexedDocuments','chunks','reusedDocuments','updatedDocuments','skippedDocuments'],knowledge_retrieved:['retrievedChunks','staleChunks','reviewedChunks','estimatedTokens']},
  da:{impact_analyzed:daCounters,structural_impact_analyzed:[...daCounters,...structuralCounters],behavioral_impact_analyzed:[...daCounters,...structuralCounters,...behaviorCounters],semantic_impact_analyzed:[...daCounters,...structuralCounters,...behaviorCounters,...semanticCounters]},
} as const;
const indexHashCounters=['hashedIndexChunks','reusedIndexChunkHashes'] as const;
const cliCpuCounters=['cliCpuUserMicros','cliCpuSystemMicros'] as const;
const cliIoCounters=['cliFilesystemInputs','cliFilesystemOutputs'] as const;
const cliRssCounter='cliPeakRssKiB';
const peakCounters=[cliRssCounter,'toolPeakRssKiB'];
const fields=['schemaVersion','eventId','durationMs','component','phase','status','runtimeId','referenceHash','counters'];
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const isCount=(value:unknown):value is number=>Number.isSafeInteger(value)&&Number(value)>=0&&Number(value)<=1_000_000_000;
export type ArchitectureObservation={schemaVersion:1;eventId:string;durationMs:number;component:keyof typeof contracts;phase:string;status:'recorded'|'partial'|'not_verified'|'blocked';runtimeId:string|null;referenceHash:string;counters:Record<string,number|null>};

/** Validate component-specific counters before persistence. No demand, query, source body or arbitrary text is accepted. */
export function validateArchitectureObservation(value:unknown):ArchitectureObservation{
  if(!object(value)||Object.keys(value).length!==fields.length||Object.keys(value).some(key=>!fields.includes(key))||value.schemaVersion!==1||typeof value.eventId!=='string'||!uuid.test(value.eventId)||!isCount(value.durationMs)||typeof value.component!=='string'||!Object.hasOwn(contracts,value.component)||typeof value.phase!=='string'||typeof value.status!=='string'||!['recorded','partial','not_verified','blocked'].includes(value.status)||value.runtimeId!==null&&(typeof value.runtimeId!=='string'||! /^[a-z][a-z0-9_-]{0,79}$/.test(value.runtimeId))||typeof value.referenceHash!=='string'||!/^[a-f0-9]{64}$/.test(value.referenceHash)||!object(value.counters))throw new HttpException('Observação arquitetural inválida.',400);
  const component=contracts[value.component as keyof typeof contracts] as Record<string,readonly string[]>;
  const names=Object.hasOwn(component,value.phase)?component[value.phase]:undefined;
  const counters=value.counters;
  const hasCliCpu=cliCpuCounters.some(name=>Object.hasOwn(counters,name));
  const hasCliIo=cliIoCounters.some(name=>Object.hasOwn(counters,name));
  const hasCliRss=Object.hasOwn(counters,cliRssCounter);
  const hasIndexHashes=indexHashCounters.some(name=>Object.hasOwn(counters,name));
  const hasPceImpact=value.component==='da'&&pceImpactCounters.some(name=>Object.hasOwn(counters,name));
  const hasRelocations=relocationCounters.some(name=>Object.hasOwn(counters,name));
  const hasSemanticDetails=semanticDetailCounters.some(name=>Object.hasOwn(counters,name));
  const hasReexports=reexportCounters.some(name=>Object.hasOwn(counters,name));
  const hasModuleTargets=moduleTargetCounters.some(name=>Object.hasOwn(counters,name));
  const hasPluginInventory=pluginInventoryCounters.some(name=>Object.hasOwn(counters,name));
  if(hasRelocations&&(value.component!=='da'||value.phase!=='semantic_impact_analyzed'))throw new HttpException('Contadores de relocações fora da fase de análise.',400);
  if(hasSemanticDetails&&(!hasRelocations||value.component!=='da'||value.phase!=='semantic_impact_analyzed'))throw new HttpException('Detalhes semânticos fora da fase de análise.',400);
  if((hasModuleTargets&&!hasSemanticDetails)||(hasReexports&&!hasModuleTargets))throw new HttpException('Resultados de vínculos fora da fase de análise.',400);
  if(hasPluginInventory&&value.component!=='psr')throw new HttpException('Contadores fora do componente de origem.',400);
  const measured=[
    ...(hasCliCpu?cliCpuCounters:[]),...(hasCliIo?cliIoCounters:[]),...(hasCliRss?[cliRssCounter]:[]),
    ...(hasIndexHashes?indexHashCounters:[]),...(hasRelocations?relocationCounters:[]),...(hasSemanticDetails?semanticDetailCounters:[]),...(hasModuleTargets?moduleTargetCounters:[]),...(hasReexports?reexportCounters:[]),
  ];
  const expected=names?[...names,...measured,...(hasPceImpact?pceImpactCounters:[]),...(hasPluginInventory?pluginInventoryCounters:[])]:undefined;
  if(!expected||Object.keys(counters).length!==expected.length||
    expected.some(name=>!Object.hasOwn(counters,name))||
    Object.values(counters).some(item=>item!==null&&!isCount(item))||
    measured.some(name=>!isCount(counters[name]))||hasCliRss&&counters[cliRssCounter]===0)
    throw new HttpException('Contadores arquiteturais inválidos.',400);
  const c=value.counters as Record<string,number|null>;
  if(value.component==='validation'){
    const summary=Object.fromEntries(validationCounters.map(name=>[name,c[name]]));
    if(!isValidationSummary(summary)||(value.phase==='core_validation_observed'&&summary.validationChecksCached!==0)||
      value.status!==(summary.validationApprovals===1?'recorded':'blocked'))
      throw new HttpException('Contadores de validação inconsistentes.',400);
  }
  if(hasIndexHashes){
    const {hashedIndexChunks,reusedIndexChunkHashes,chunks}=counters;
    if(value.component!=='oke'||value.phase!=='index_updated'||!isCount(chunks)
      ||!isCount(hashedIndexChunks)||!isCount(reusedIndexChunkHashes)
      ||hashedIndexChunks+reusedIndexChunkHashes!==chunks)
      throw new HttpException('Contadores de indexação inconsistentes.',400);
  }
  const within=(part:string,total:string)=>c[part]===null||c[total]===null||c[part]!<=c[total]!;
  if(['behavioral_impact_analyzed','semantic_impact_analyzed'].includes(value.phase)&&(!within('classifiedBehaviorChanges','implementationChanges')||!within('unclassifiedBehaviorChanges','implementationChanges')||behaviorCounters.slice(2).some(name=>!within(name,'classifiedBehaviorChanges'))||c.implementationChanges===null||c.classifiedBehaviorChanges===null||c.unclassifiedBehaviorChanges===null||c.classifiedBehaviorChanges+c.unclassifiedBehaviorChanges!==c.implementationChanges))throw new HttpException('Contadores comportamentais inconsistentes.',400);
  if(value.phase==='semantic_impact_analyzed'){
    if(semanticCounters.some(name=>c[name]===null)||c.implementationChanges===null||c.changedFiles===null||
      c.semanticResolvedSymbols!+c.semanticReviewRequired! !== c.implementationChanges+(hasSemanticDetails?c.semanticSignatureOnlyReviews!:0)||
      c.semanticEquivalentSymbols!+c.semanticChangedSymbols! !== c.semanticResolvedSymbols||
      c.semanticReviewGroups!+c.semanticAvoidedReviews! !== c.semanticReviewRequired||
      !within('semanticEvaluatedCases','semanticPartitionCases')||c.structuralPairsParsed!+c.structuralPairsReused!>c.changedFiles)
      throw new HttpException('Contadores semânticos inconsistentes.',400);
  }
  if(hasRelocations){
    const groups=c.semanticRelocationGroups!,sites=c.semanticRelocationReviewSites!;
    if(groups>c.semanticReviewGroups!||sites>c.semanticReviewRequired!||sites<2*groups||
      sites-groups>c.semanticAvoidedReviews!||(groups===0&&sites!==0))
      throw new HttpException('Contadores de relocações inconsistentes.',400);
  }
  if(hasSemanticDetails){
    const signatureOnly=c.semanticSignatureOnlyReviews!,signatures=c.semanticSignatureReviews!,bodyProofs=c.semanticScopedBodyProofs!;
    if(signatureOnly>signatures||signatures>c.semanticReviewRequired!||signatureOnly+bodyProofs>signatures||
      c.changedSymbols===null||c.implementationChanges!+signatureOnly>c.changedSymbols||
      c.semanticExactMemberRelocations!+c.semanticNamedBodyRelocations!+c.semanticMemberBodyRelocations!>c.semanticRelocationGroups!||
      c.semanticBindingCandidatesObserved!>Math.min(24,c.semanticRelocationGroups!))
      throw new HttpException('Detalhes semânticos inconsistentes.',400);
  }
  if(hasModuleTargets){
    const aliases=c.semanticModuleAliases!,sites=c.semanticModuleSites!,resolved=c.semanticModuleResolvedSites!;
    const forwarded=c.semanticModuleNamedReexportSites??0,extraReads=c.semanticModuleReexportTargetsRead??0;
    if(aliases===0&&sites!==0||sites<aliases||resolved>1024||
      resolved+c.semanticModuleAmbiguousSites!+c.semanticModuleUnavailableSites!+c.semanticModuleLimitedSites! !==sites||
      (c.semanticModuleReexportCycleSites??0)+(c.semanticModuleReexportLimitedSites??0)>c.semanticModuleUnconfirmedExportSites!||
      (c.semanticModuleChangedOriginAliases??0)>Math.min(forwarded,aliases-c.semanticModuleUnresolvedAliases!)||
      extraReads>Math.min(8*(forwarded+c.semanticModuleUnconfirmedExportSites!),c.semanticModulePhysicalTargetsRead!-(resolved?1:0))||
      c.semanticModuleDirectExportSites!+forwarded+c.semanticModuleUnconfirmedExportSites! !==resolved||
      c.semanticModuleIdenticalAliases!+c.semanticModuleChangedAliases!+c.semanticModuleMixedAliases!+c.semanticModuleUnresolvedAliases! !==aliases||
      c.semanticModuleSameSpecifierChangedAliases!>c.semanticModuleChangedAliases!||
      c.semanticModulePhysicalTargetsRead!>Math.min(256,resolved+extraReads)||c.semanticModuleUniqueTargetContents!+c.semanticModuleReusedTargetContents! !==c.semanticModulePhysicalTargetsRead||
      aliases>0&&c.semanticBindingCandidatesObserved===0)
      throw new HttpException('Contadores de vínculos de módulos inconsistentes.',400);
  }
  if (value.phase === 'runtime_lifecycle_observed') {
    const compared = c.alignedPluginLifecycles === null || c.divergentPluginLifecycles === null ? null : c.alignedPluginLifecycles + c.divergentPluginLifecycles;
    if (!within('lifecycleCatalogs','liveCatalogs') || !within('installedPlugins','eligiblePlugins') ||
      (c.eligiblePlugins === null) !== (c.installedPlugins === null) ||
      (c.alignedPluginLifecycles === null) !== (c.divergentPluginLifecycles === null) ||
      compared !== null && (c.lifecycleCatalogs === null || compared > c.lifecycleCatalogs))
      throw new HttpException('Contadores de ciclo de vida inconsistentes.',400);
  }
  if(value.component==='psr' &&(!within('projectionDivergences','projections')||!within('liveCatalogs','runtimes')||!within('observedSources','runtimes')||['runtime_health_observed','runtime_lifecycle_observed'].includes(value.phase)&&(runtimeHealthCounters.some(name=>!within(name,'runtimes'))||!within('alignedMigrationLedgers','observedDatabases')||!within('distinctDatabases','observedDatabases')||!within('verifiedCoreIdentities','liveCatalogs')))||['structural_impact_analyzed','behavioral_impact_analyzed','semantic_impact_analyzed'].includes(value.phase)&&(!within('contractChanges','changedSymbols')||!within('implementationChanges','changedSymbols')||!within('structuralUnavailable','changedFiles')||!within('changedMigrations','changedFiles')||!within('projectedFiles','impactedFiles'))||value.component==='kr'&&(!within('changedSources','reviewedSources')||[c.createdRecords,c.updatedRecords,c.reusedRecords].some(n=>n===null||n>1)||(c.createdRecords!+c.updatedRecords!+c.reusedRecords!)!==1)||value.phase==='index_updated'&&c.indexedDocuments!==null&&c.reusedDocuments!==null&&c.updatedDocuments!==null&&c.reusedDocuments+c.updatedDocuments!==c.indexedDocuments||value.phase==='knowledge_retrieved'&&(!within('staleChunks','retrievedChunks')||!within('reviewedChunks','retrievedChunks')))throw new HttpException('Contadores arquiteturais inconsistentes.',400);
  return value as ArchitectureObservation;
}

/** Authenticated local operations, serialized and idempotent by receipt ID. */
export async function recordArchitectureObservation(db:Db,access:Pick<AccessService,'accountByEmail'|'require'>,payload:Record<string,unknown>){
  if(Object.keys(payload).some(key=>!['operation','actorEmail','observation'].includes(key))||typeof payload.actorEmail!=='string')throw new HttpException('Solicitação arquitetural inválida.',400);
  const observation=validateArchitectureObservation(payload.observation),actor=await access.accountByEmail(payload.actorEmail);
  await access.require(actor.id,'environments.manage');
  const client=await db.pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['architecture-observation:'+observation.eventId]);
    const prior=(await client.query(`SELECT actor_id=$1::uuid AND details=$2::jsonb AS identical FROM delivery_audit WHERE event='architecture.observation' AND details->>'eventId'=$3 LIMIT 1`,[actor.id,JSON.stringify(observation),observation.eventId])).rows[0];
    if(prior&&!prior.identical)throw new HttpException('Identificador de observação arquitetural já utilizado.',409);
    if(!prior)await client.query("INSERT INTO delivery_audit(actor_id,event,details) VALUES($1,'architecture.observation',$2::jsonb)",[actor.id,JSON.stringify(observation)]);
    await client.query('COMMIT');
    return {status:'recorded',eventId:observation.eventId,replayed:!!prior};
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

const since="now()-($6::int * interval '1 hour')";
const validOperation=`event='architecture.observation' AND details->>'eventId' ~ '^[a-f0-9-]{36}$' AND ((details->>'component'='validation' AND details->>'phase' IN ('core_validation_observed','verification_observed')) OR (details->>'component'='psr' AND details->>'phase' IN ('snapshot_observed','runtime_health_observed','runtime_lifecycle_observed')) OR (details->>'component'='kr' AND details->>'phase'='record_reconciled') OR (details->>'component'='oke' AND details->>'phase' IN ('index_updated','knowledge_retrieved')) OR (details->>'component'='da' AND details->>'phase' IN ('impact_analyzed','structural_impact_analyzed','behavioral_impact_analyzed','semantic_impact_analyzed'))) AND details->>'status' IN ('recorded','partial','not_verified','blocked')`;
const capturedDiff=`output #>> '{fileScopeEvidence,status}'='available' AND output->>'fileScopeEvidenceHash' ~ '^[a-f0-9]{64}$' AND jsonb_typeof(output #> '{fileScopeEvidence,files}')='array' AND finished_at IS NOT NULL`;
/** DA derives its Card/run observation from the persisted Forge remote execution receipt. */
export function architectureOperationEventsSql(){return `SELECT ('forge_architecture:'||(details->>'eventId'))::text,details->>'component',details->>'phase',details->>'status',${linkedObservationColumns},NULL::text,NULL::text,NULL::text,created_at,CASE WHEN details->>'durationMs' ~ '^[0-9]{1,10}$' THEN CASE WHEN (details->>'durationMs')::numeric<=1000000000 THEN (details->>'durationMs')::int END END,NULL::int,NULL::int,NULL::uuid,'forge'::text
  FROM delivery_audit ${linkedObservationJoin} WHERE ${validOperation} AND created_at>=${since}
  UNION ALL
  SELECT ('workspace_diff:'||source_run_id)::text,'da','diff_captured',CASE WHEN output #>> '{fileScopeEvidence,truncated}'='true' THEN 'partial' ELSE 'recorded' END,source_card_id,source_run_id,source_project_id,card_revision,input->>'agent',input->>'model',NULL::text,finished_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
  FROM workspace_codex_runs WHERE ${capturedDiff} AND finished_at>=${since}`;}
/** PCE impact and plugin lifecycle observations share the already persisted DA/PSR
 * receipt. Component-specific counters are projected from that same evidence. */
export function architectureComponentReceiptsSql(){
  const direct=`event='architecture.observation' AND details->>'eventId' ~ '^[a-f0-9-]{36}$' AND details->>'component'='pce' AND details->>'phase'='dependency_cycles_observed' AND details->>'status' IN ('recorded','partial','not_verified','blocked')`;
  const duration=`CASE WHEN details->>'durationMs' ~ '^[0-9]{1,10}$' THEN CASE WHEN (details->>'durationMs')::numeric<=1000000000 THEN (details->>'durationMs')::int END END`;
  return `SELECT ('forge_pce:'||(details->>'eventId'))::text,'pce',CASE WHEN details->>'component'='pce' THEN 'dependency_cycles_observed' ELSE 'impact_review_observed' END,details->>'status',${linkedObservationColumns},NULL::text,NULL::text,NULL::text,created_at,${duration},NULL::int,NULL::int,NULL::uuid,'forge'::text,
      CASE WHEN details->>'component'='pce' THEN details->'counters' ELSE jsonb_build_object('pceImpactAnalyses',1,'pceAffectedFiles',details #> '{counters,impactedFiles}','pceAffectedPluginReferences',details #> '{counters,affectedPluginReferences}','pceRecommendedChecks',details #> '{counters,recommendedChecks}','pceUnknownFiles',details #> '{counters,unknownFiles}','pceContractChanges',details #> '{counters,contractChanges}','pceDependencyEdges',details #> '{counters,pceDependencyEdges}','pceKnowledgeConflicts',details #> '{counters,pceKnowledgeConflicts}') END
    FROM delivery_audit ${linkedObservationJoin} WHERE created_at>=${since} AND ($3::text IS NULL OR $3='pce') AND ((${validOperation} AND details->>'component'='da') OR (${direct}))
    UNION ALL
    SELECT ('forge_plugin_architecture:'||(details->>'eventId'))::text,'plugin_architecture','plugin_catalog_observed',details->>'status',${linkedObservationColumns},NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'forge'::text,
      jsonb_build_object('pluginCatalogsObserved',details #> '{counters,liveCatalogs}','pluginActive',details #> '{counters,activePlugins}','pluginEligible',details #> '{counters,eligiblePlugins}','pluginInstalled',details #> '{counters,installedPlugins}','pluginLifecycleDivergences',details #> '{counters,divergentPluginLifecycles}','pluginAvailableCapabilities',details #> '{counters,pluginAvailableCapabilities}','pluginDependencyReferences',details #> '{counters,pluginDependencyReferences}','pluginBlocked',details #> '{counters,pluginBlocked}','pluginVersionDivergences',details #> '{counters,pluginVersionDivergences}')
    FROM delivery_audit ${linkedObservationJoin} WHERE created_at>=${since} AND ($3::text IS NULL OR $3='plugin_architecture') AND ${validOperation} AND details->>'component'='psr' AND details #>> '{counters,liveCatalogs}' ~ '^[1-9][0-9]{0,8}$'`;
}
// These counters describe measured application-level reads and reused analyses.
// Only successful receipts of the corresponding tool can supply them.
const toolMeasurement=(path:string)=>`CASE WHEN jsonb_typeof(o.item #> '{value,data,${path}}')='number' AND o.item #>> '{value,data,${path}}' ~ '^[0-9]{1,9}$' THEN (o.item #>> '{value,data,${path}}')::int END`;
const fileBytes=toolMeasurement('bytes');
const toolFiles=toolMeasurement('scan,files'),toolParsed=toolMeasurement('scan,parsed'),toolReused=toolMeasurement('scan,reused');
const sourceChecks=toolMeasurement('observations,sourceChecks'),uniqueSources=toolMeasurement('observations,uniqueSourceObservations'),reusedSources=toolMeasurement('observations,reusedSourceObservations');
const reviewRequired=toolMeasurement('semanticReview,reviewRequired'),reviewGroups=toolMeasurement('semanticReview,groups'),avoidedReviews=toolMeasurement('semanticReview,avoidedReviews');
const relocatedGroups=toolMeasurement('semanticReview,relocationGroups'),relocatedSites=toolMeasurement('semanticReview,relocationReviewSites');
const toolReviewCounters=`CASE WHEN ${reviewRequired}=${reviewGroups}+${avoidedReviews} THEN
  jsonb_build_object('toolSemanticReviewRequired',${reviewRequired},'toolSemanticReviewGroups',${reviewGroups},'toolSemanticAvoidedReviews',${avoidedReviews}) ||
  CASE WHEN ${relocatedGroups}<=${reviewGroups} AND ${relocatedSites}<=${reviewRequired} AND ${relocatedSites}>=2*${relocatedGroups}
    AND ${relocatedSites}-${relocatedGroups}<=${avoidedReviews} AND (${relocatedGroups}>0 OR ${relocatedSites}=0)
    THEN jsonb_build_object('toolRelocationGroups',${relocatedGroups},'toolRelocationReviewSites',${relocatedSites}) ELSE '{}'::jsonb END
  ELSE '{}'::jsonb END`;
const toolMeasurementCounters=`CASE WHEN o.item #>> '{value,status}'='completed' THEN CASE o.item #>> '{value,tool}'
  WHEN 'inspect-file' THEN jsonb_build_object('toolFileBytesRead',CASE WHEN ${fileBytes}<=10000000 THEN ${fileBytes} END)
  WHEN 'dependency-inventory' THEN CASE WHEN ${toolFiles}=${toolParsed}+${toolReused} THEN jsonb_build_object('toolSourceFiles',${toolFiles},'toolSourcesParsed',${toolParsed},'toolSourcesReused',${toolReused}) ELSE '{}'::jsonb END
  WHEN 'knowledge-review-plan' THEN CASE WHEN ${sourceChecks}=${uniqueSources}+${reusedSources} THEN jsonb_build_object('toolKnowledgeSourceChecks',${sourceChecks},'toolKnowledgeUniqueSources',${uniqueSources},'toolKnowledgeReusedSources',${reusedSources}) ELSE '{}'::jsonb END
  WHEN 'validation-plan' THEN ${toolReviewCounters}
  WHEN 'validation-run' THEN ${toolReviewCounters}
  ELSE '{}'::jsonb END ELSE '{}'::jsonb END`;
const resourceFieldNames={userCpuMs:'toolCpuUserMs',systemCpuMs:'toolCpuSystemMs',peakRssKiB:'toolPeakRssKiB',filesystemInputs:'toolFilesystemInputs',filesystemOutputs:'toolFilesystemOutputs'};
const resourceField=(field:string)=>`CASE WHEN jsonb_typeof(o.item #> '{value,resources,${field}}')='number' AND o.item #>> '{value,resources,${field}}' ~ '^[0-9]{1,10}$' THEN CASE WHEN (o.item #>> '{value,resources,${field}}')::numeric<=1000000000 THEN (o.item #>> '{value,resources,${field}}')::bigint END END`;
const resourceFields=Object.keys(resourceFieldNames);
// Historical receipts and cancelled commands without a completed wait have no measurement.
const toolResourceCounters=`CASE WHEN o.item #>> '{value,tool}'<>'inspect-file' AND o.item #>> '{value,exitCode}' ~ '^[0-9]{1,3}$' AND o.item #>> '{value,resources,source}'='linux-command-rusage'
 AND CASE WHEN jsonb_typeof(o.item #> '{value,resources}')='object' THEN ((o.item #> '{value,resources}')-ARRAY['source',${resourceFields.map(key=>`'${key}'`).join(',')}])='{}'::jsonb ELSE false END
 AND CASE WHEN o.item #>> '{value,exitCode}' ~ '^[0-9]{1,3}$' AND jsonb_typeof(o.item #> '{value,exitCode}')='number' THEN (o.item #>> '{value,exitCode}')::int<=255 ELSE false END
 AND ${resourceFields.map(field=>`(${resourceField(field)}) IS NOT NULL`).join(' AND ')}
 AND (${resourceField('userCpuMs')})%10=0 AND (${resourceField('systemCpuMs')})%10=0 AND (${resourceField('peakRssKiB')})>0
 THEN jsonb_build_object(${Object.entries(resourceFieldNames).map(([field,name])=>`'${name}',${resourceField(field)}`).join(',')}) ELSE '{}'::jsonb END`;
const validationCount=(name:string)=>`CASE WHEN jsonb_typeof(o.item #> '{value,validation,${name}}')='number'
  AND o.item #>> '{value,validation,${name}}' ~ '^([0-9]{1,9}|1000000000)$' THEN (o.item #>> '{value,validation,${name}}')::bigint END`;
const validationFields=validationCounters.map(name=>`'${name}'`).join(',');
const validationValue=(name:typeof validationCounters[number])=>`v."${name}"`;
const planned=validationValue('validationChecksPlanned'),executed=validationValue('validationChecksExecuted'),passed=validationValue('validationChecksPassed'),failed=validationValue('validationChecksFailed'),cached=validationValue('validationChecksCached'),blocked=validationValue('validationChecksBlocked'),approved=validationValue('validationApprovals'),failures=validationValue('validationFailures'),impediments=validationValue('validationImpediments');
const validToolValidation=`CASE WHEN jsonb_typeof(o.item #> '{value,validation}')='object'
  THEN ((o.item #> '{value,validation}')-ARRAY[${validationFields}])='{}'::jsonb ELSE false END
  AND ${validationCounters.map(name=>`${validationValue(name)} IS NOT NULL`).join(' AND ')}
  AND ${planned}=${passed}+${failed}+${cached}+${blocked} AND ${executed}=${passed}+${failed}
  AND ${approved}+${failures}+${impediments}=1 AND ${failures}=(${failed}>0)::int
  AND (${approved}=0 OR ${planned}>0 AND ${blocked}=0 AND ${failed}=0 AND o.item #>> '{value,exitCode}'='0')`;
// Historical completed receipts retained at most 50 checks. Use the actual list only when it is complete.
const legacyChecks=`CASE WHEN o.item #>> '{value,tool}'='validation-run' AND o.item #> '{value,validation}' IS NULL
  AND jsonb_typeof(o.item #> '{value,data,checks}')='array' THEN CASE WHEN jsonb_array_length(o.item #> '{value,data,checks}')<=50
  THEN o.item #> '{value,data,checks}' ELSE '[]'::jsonb END ELSE '[]'::jsonb END`;
const legacyCheckCount=toolMeasurement('checkCount');
const legacyValidation=`o.item #> '{value,validation}' IS NULL AND o.item #>> '{value,status}'='completed'
  AND o.item #>> '{value,exitCode}'='0' AND o.item #> '{value,data,ok}'='true'::jsonb
  AND o.item #>> '{value,data,verificationStatus}'='passed'
  AND CASE WHEN jsonb_typeof(o.item #> '{value,data,checks}')='array' THEN jsonb_array_length(o.item #> '{value,data,checks}')=legacy.total ELSE false END
  AND ${legacyCheckCount}=legacy.total AND legacy.total=legacy.passed+legacy.cached`;
const validationEvidence=`CASE WHEN o.item #>> '{value,tool}'='validation-run' THEN CASE
  WHEN ${validToolValidation} THEN (o.item #> '{value,validation}')||jsonb_build_object('validationUnknownAttempts',0)
  WHEN ${legacyValidation} THEN jsonb_build_object('validationChecksPlanned',legacy.total,'validationChecksExecuted',legacy.passed,
    'validationChecksPassed',legacy.passed,'validationChecksFailed',0,'validationChecksCached',legacy.cached,'validationChecksBlocked',0,
    'validationApprovals',(legacy.total>0)::int,'validationFailures',0,'validationImpediments',(legacy.total=0)::int,'validationUnknownAttempts',0)
  ELSE jsonb_build_object('validationUnknownAttempts',1) END ELSE '{}'::jsonb END`;
const toolMeasurementNames=['toolFileBytesRead','toolSourceFiles','toolSourcesParsed','toolSourcesReused','toolKnowledgeSourceChecks','toolKnowledgeUniqueSources','toolKnowledgeReusedSources','toolSemanticReviewRequired','toolSemanticReviewGroups','toolSemanticAvoidedReviews','toolRelocationGroups','toolRelocationReviewSites',...Object.values(resourceFieldNames)];
/** Derive bounded tool telemetry from persisted outputs, without exposing result bodies. */
export const localToolReceiptsCte=`local_tool_receipts AS MATERIALIZED (
  SELECT (r.product||'_local_tool:'||r.run_id||':'||o.ordinality)::text AS id,r.product,r.run_id,r.card_id,r.project_id,r.card_revision,r.agent,r.finished_at,
    o.item #>> '{value,tool}' AS tool,o.item #>> '{value,status}' AS status,(o.item #>> '{value,durationMs}')::int AS duration_ms,
    CASE WHEN o.item #>> '{value,exitCode}' ~ '^[0-9]{1,3}$' THEN (o.item #>> '{value,exitCode}')::int END AS exit_code,
    (o.item #>> '{value,inputBytes}')::int AS input_bytes,(o.item #>> '{value,resultBytes}')::int AS result_bytes,(${toolMeasurementCounters})||(${toolResourceCounters}) AS measurements,${validationEvidence} AS validation_counters
  FROM (
    SELECT 'forge'::text AS product,id AS run_id,card_id,project_id,card_revision,agent,finished_at,output FROM card_runs WHERE finished_at>=${since}
    UNION ALL
    SELECT 'workspace'::text,source_run_id,source_card_id,source_project_id,card_revision,input->>'agent',finished_at,output FROM workspace_codex_runs WHERE finished_at>=${since}
  ) r CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.output->'outputs')='array' THEN r.output->'outputs' ELSE '[]'::jsonb END) WITH ORDINALITY o(item,ordinality)
  CROSS JOIN LATERAL (SELECT ${validationCounters.map(name=>`${validationCount(name)} AS "${name}"`).join(',')}) v
  CROSS JOIN LATERAL (SELECT count(*)::int AS total,count(*) FILTER(WHERE value->>'status'='passed')::int AS passed,
    count(*) FILTER(WHERE value->>'status'='cached')::int AS cached FROM jsonb_array_elements(${legacyChecks}) value) legacy
  WHERE o.item->>'type'='local-tool' AND o.item #>> '{value,schemaVersion}'='1' AND o.item #>> '{value,status}' IN ('completed','failed')
    AND o.item #>> '{value,tool}' IN ('inspect-file','git-status','git-diff-summary','dependency-inventory','coverage-plan','knowledge-review-plan','efficiency','validation-plan','validation-run','template-plan')
    AND o.item #>> '{value,durationMs}' ~ '^[0-9]{1,9}$' AND o.item #>> '{value,inputBytes}' ~ '^[0-9]{1,5}$' AND o.item #>> '{value,resultBytes}' ~ '^[0-9]{1,5}$'
)`;
export const localToolEventsSql=`SELECT id,'tools','local_tool_'||tool,CASE WHEN status='completed' THEN 'success' ELSE 'failed' END,card_id,run_id,project_id,card_revision,agent,NULL::text,NULL::text,finished_at,duration_ms,NULL::int,exit_code,NULL::uuid,product FROM local_tool_receipts`;
export const localValidationEventsSql=`SELECT id||':validation','validation',CASE WHEN validation_counters ? 'validationApprovals' THEN 'tool_validation_observed' ELSE 'tool_validation_unclassified' END,
  CASE WHEN validation_counters->>'validationApprovals'='1' THEN 'recorded' WHEN validation_counters ? 'validationApprovals' OR status='failed' THEN 'blocked' ELSE 'not_verified' END,
  card_id,run_id,project_id,card_revision,agent,NULL::text,NULL::text,finished_at,duration_ms,NULL::int,exit_code,NULL::uuid,product
  FROM local_tool_receipts WHERE tool='validation-run'`;
const scopeCounters={durationMs:'scopeResultDurationMs',hashedFiles:'scopeResultHashedFiles',hashedBytes:'scopeResultHashedBytes',retainedFiles:'scopeResultRetainedFiles',retainedBytes:'scopeResultRetainedBytes'};
const scopeCounterSql=Object.entries(scopeCounters).map(([key,name])=>`'${name}',r.output #> '{fileScopeEvidence,measurements,result,${key}}'`).join(',');
const counterNames=[...new Set(Object.values(contracts).flatMap(phases=>Object.values(phases).flat())),...indexHashCounters,...relocationCounters,...semanticDetailCounters,...moduleTargetCounters,...reexportCounters,...cliCpuCounters,...cliIoCounters,cliRssCounter,'filesObserved','completeCaptures','truncatedCaptures','toolsExecuted','toolInputBytes','toolResultBytes','toolFailures','validationUnknownAttempts',...toolMeasurementNames,...Object.values(scopeCounters)];
const counterSqlNames=counterNames.map(name=>`'${name}'`).join(',');
const peakSqlNames=peakCounters.map(name=>`'${name}'`).join(',');
export type OperationCounters=Record<string,{sum:number|null;known:number;max?:number|null;latest:number|null;latestAt:string}>;
/** Aggregate exact recorded counters per component and bucket; absent measurements remain null. */
export const operationWindowCtes=`operation_receipts AS (
  SELECT f.product,f.component,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,f.observed_at) AS bucket,f.observed_at,f.id,a.details->'counters' AS counters
  FROM filtered f JOIN delivery_audit a ON f.id=('forge_architecture:'||(a.details->>'eventId'))::text WHERE a.event='architecture.observation'
  UNION ALL
  SELECT f.product,f.component,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,f.observed_at),f.observed_at,f.id,jsonb_build_object('filesObserved',jsonb_array_length(r.output #> '{fileScopeEvidence,files}'),'completeCaptures',CASE WHEN r.output #>> '{fileScopeEvidence,truncated}'='false' THEN 1 WHEN r.output #>> '{fileScopeEvidence,truncated}'='true' THEN 0 END,'truncatedCaptures',CASE WHEN r.output #>> '{fileScopeEvidence,truncated}'='true' THEN 1 WHEN r.output #>> '{fileScopeEvidence,truncated}'='false' THEN 0 END,${scopeCounterSql})
  FROM filtered f JOIN workspace_codex_runs r ON f.id=('workspace_diff:'||r.source_run_id)::text WHERE f.component='da' AND f.phase='diff_captured' AND jsonb_typeof(r.output #> '{fileScopeEvidence,files}')='array'
  UNION ALL
  SELECT f.product,f.component,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,f.observed_at),f.observed_at,f.id,jsonb_build_object('toolsExecuted',1,'toolFailures',CASE WHEN r.status='failed' THEN 1 ELSE 0 END,'toolInputBytes',r.input_bytes,'toolResultBytes',r.result_bytes)||r.measurements
  FROM filtered f JOIN local_tool_receipts r ON r.id=f.id WHERE f.component='tools'
  UNION ALL
  SELECT f.product,f.component,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,f.observed_at),f.observed_at,f.id,r.validation_counters||r.measurements
  FROM filtered f JOIN local_tool_receipts r ON r.id||':validation'=f.id WHERE f.component='validation' AND r.tool='validation-run'
), operation_counter_values AS (
  SELECT product,component,bucket,observed_at,id,entry.key,CASE WHEN entry.value::text ~ '^[0-9]{1,10}$' THEN CASE WHEN (entry.value::text)::numeric<=1000000000 THEN (entry.value::text)::bigint END END AS value
  FROM operation_receipts CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(counters)='object' THEN counters ELSE '{}'::jsonb END) entry WHERE entry.key IN (${counterSqlNames})
), operation_counter_sums AS (
  SELECT product,component,bucket,key,jsonb_build_object('sum',CASE WHEN key NOT IN (${peakSqlNames}) THEN sum(value) END,'known',count(value)::int,'latest',(array_agg(value ORDER BY observed_at DESC,id DESC))[1],'latestAt',max(observed_at))||CASE WHEN key IN (${peakSqlNames}) THEN jsonb_build_object('max',max(value)) ELSE '{}'::jsonb END AS metric FROM operation_counter_values GROUP BY product,component,bucket,key
), operation_buckets AS (
  SELECT product,component,bucket,jsonb_object_agg(key,metric) AS counters FROM operation_counter_sums GROUP BY product,component,bucket
)`;
