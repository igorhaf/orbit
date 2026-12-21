export type SampleEvent = { component: string; status: string; duration_ms: number | null };
export type ComponentSample = { component: string; events: number; failures: number; knownDurations: number; averageDurationMs: number | null };
export type BudgetMetric = { attempts:number; planned:number; measured:number; partial:number; unknown:number; notUsed:number; blocked:number; estimatedInput:number|null; estimatedOutput:number|null; observedInput:number|null; observedOutput:number|null; observedCachedInput:number|null };
export type ReconciliationMetric={reconciliations:number;converged:number;knownInitial:number;knownRemaining:number;divergencesBefore:number|null;divergencesAfter:number|null;plannedBatches:number|null;verifiedBatches:number|null;blockedBatches:number|null;handoffs:number|null;dispatchedRuns:number|null};
export type WindowMetric = { product: string; component: string; bucket: string; events: number; failures: number; knownDurations: number; averageDurationMs: number | null; budget?: BudgetMetric; reconciliation?:ReconciliationMetric; operationCounters?:Record<string,{sum:number|null;known:number;max?:number|null;latest?:number|null;latestAt?:string}> };
export type ComponentWindow = { product: string; component: string; events: number; failures: number; knownDurations: number; averageDurationMs: number | null; series: { bucket: string; events: number }[] };

/** Combine exact persisted bucket counts without conflating product origins. */
export function componentWindow(metrics: readonly WindowMetric[]): ComponentWindow[] {
  const grouped = new Map<string, { product: string; component: string; events: number; failures: number; knownDurations: number; durationTotal: number; series: Map<string, number> }>();
  for (const metric of metrics) {
    const key = `${metric.product}:${metric.component}`;
    const row = grouped.get(key) || { product: metric.product, component: metric.component, events: 0, failures: 0, knownDurations: 0, durationTotal: 0, series: new Map<string, number>() };
    row.events += metric.events;
    row.failures += metric.failures;
    row.knownDurations += metric.knownDurations;
    row.durationTotal += (metric.averageDurationMs || 0) * metric.knownDurations;
    row.series.set(metric.bucket, (row.series.get(metric.bucket) || 0) + metric.events);
    grouped.set(key, row);
  }
  return [...grouped.values()].map(row => ({
    product: row.product, component: row.component, events: row.events, failures: row.failures,
    knownDurations: row.knownDurations, averageDurationMs: row.knownDurations ? Math.round(row.durationTotal / row.knownDurations) : null,
    series: [...row.series].sort(([a], [b]) => a.localeCompare(b)).map(([bucket, events]) => ({ bucket, events })),
  })).sort((a, b) => b.events - a.events || a.product.localeCompare(b.product) || a.component.localeCompare(b.component));
}

/** Sum distinct budget receipts by product, preserving absent measurements. */
export function budgetWindow(metrics: readonly WindowMetric[]): (BudgetMetric & {product:string})[] {
  const grouped = new Map<string,BudgetMetric & {product:string}>();
  const sum = (left:number|null, right:number|null) => left === null && right === null ? null : (left ?? 0) + (right ?? 0);
  for (const {product,budget} of metrics) {
    if (!budget) continue;
    const previous = grouped.get(product);
    if (!previous) { grouped.set(product,{product,...budget}); continue; }
    grouped.set(product,{product,
      attempts:previous.attempts+budget.attempts,planned:previous.planned+budget.planned,
      measured:previous.measured+budget.measured,partial:previous.partial+budget.partial,unknown:previous.unknown+budget.unknown,
      notUsed:previous.notUsed+budget.notUsed,blocked:previous.blocked+budget.blocked,
      estimatedInput:sum(previous.estimatedInput,budget.estimatedInput),estimatedOutput:sum(previous.estimatedOutput,budget.estimatedOutput),
      observedInput:sum(previous.observedInput,budget.observedInput),observedOutput:sum(previous.observedOutput,budget.observedOutput),
      observedCachedInput:sum(previous.observedCachedInput,budget.observedCachedInput),
    });
  }
  return [...grouped.values()].sort((a,b)=>a.product.localeCompare(b.product));
}

const failedStates = new Set(['failed', 'error', 'denied', 'rejected', 'blocked']);

/** Event counts and durations describe the bounded response, never total throughput. */
export function componentSample(events: readonly SampleEvent[]): ComponentSample[] {
  const grouped = new Map<string, { events: number; failures: number; durationTotal: number; knownDurations: number }>();
  for (const event of events) {
    const row = grouped.get(event.component) || { events: 0, failures: 0, durationTotal: 0, knownDurations: 0 };
    row.events++;
    if (failedStates.has(event.status)) row.failures++;
    if (typeof event.duration_ms === 'number' && Number.isFinite(event.duration_ms) && event.duration_ms >= 0) {
      row.durationTotal += event.duration_ms;
      row.knownDurations++;
    }
    grouped.set(event.component, row);
  }
  return [...grouped].map(([component, row]) => ({
    component, events: row.events, failures: row.failures, knownDurations: row.knownDurations,
    averageDurationMs: row.knownDurations ? Math.round(row.durationTotal / row.knownDurations) : null,
  })).sort((a, b) => b.events - a.events || a.component.localeCompare(b.component));
}

/** Persisted DSR counts, retaining unknown counts rather than coercing them to zero. */
export function reconciliationWindow(metrics:readonly WindowMetric[]):ReconciliationMetric|null {
  const rows=metrics.flatMap(row=>row.component==='dsr'&&row.reconciliation?[row.reconciliation]:[]);
  if(!rows.length)return null;
  const sum=(key:'divergencesBefore'|'divergencesAfter'|'plannedBatches'|'verifiedBatches'|'blockedBatches'|'handoffs'|'dispatchedRuns')=>{const known=rows.flatMap(row=>row[key]===null?[]:[row[key]]);return known.length?known.reduce((total,value)=>total+value,0):null};
  return {reconciliations:rows.reduce((n,row)=>n+row.reconciliations,0),converged:rows.reduce((n,row)=>n+row.converged,0),knownInitial:rows.reduce((n,row)=>n+row.knownInitial,0),knownRemaining:rows.reduce((n,row)=>n+row.knownRemaining,0),divergencesBefore:sum('divergencesBefore'),divergencesAfter:sum('divergencesAfter'),plannedBatches:sum('plannedBatches'),verifiedBatches:sum('verifiedBatches'),blockedBatches:sum('blockedBatches'),handoffs:sum('handoffs'),dispatchedRuns:sum('dispatchedRuns')};
}

/** Each total is additive across persisted observations, with a separate count of known measurements. */
export function architectureOperationWindow(metrics:readonly WindowMetric[]){
 const groups=new Map<string,{product:string;component:string;values:Record<string,{sum:number|null;known:number;max?:number|null;latest?:number|null;latestAt?:string}>}>();
 for(const metric of metrics){
  if(!metric.operationCounters)continue;
  const key=`${metric.product}:${metric.component}`,group=groups.get(key)??{product:metric.product,component:metric.component,values:{}};
  for(const [name,counter] of Object.entries(metric.operationCounters)){
   const prior=group.values[name];
   const maximum=counter.max==null?prior?.max:prior?.max==null?counter.max:Math.max(prior.max,counter.max);
   const latest=counter.latestAt&&(!prior?.latestAt||Date.parse(counter.latestAt)>=Date.parse(prior.latestAt))?counter:prior;
   group.values[name]={sum:prior?.sum==null&&counter.sum===null?null:(prior?.sum??0)+(counter.sum??0),known:(prior?.known??0)+counter.known,...(maximum!==undefined?{max:maximum}:{}),...(latest?.latestAt?{latest:latest.latest??null,latestAt:latest.latestAt}:{})};
  }
  groups.set(key,group);
 }
 return [...groups.values()].sort((a,b)=>a.component.localeCompare(b.component)||a.product.localeCompare(b.product));
}
export function indexHashReuse(values: Record<string,{ sum:number|null; known:number }>) {
 const hashed=values.hashedIndexChunks,reused=values.reusedIndexChunkHashes;
 if(!hashed||!reused||hashed.known<=0||hashed.known!==reused.known||hashed.sum===null||reused.sum===null)return null;
 const total=hashed.sum+reused.sum;
 return total>0?{percent:100*reused.sum/total,observations:hashed.known}:null;
}

export const architectureCounterLabels:Record<string,string>={
 semanticModuleNamedReexportSites:'Reexportações nomeadas confirmadas',
 semanticModuleReexportCycleSites:'Ciclos de reexportação',
 semanticModuleReexportLimitedSites:'Reexportações limitadas',
 semanticModuleChangedOriginAliases:'Aliases com origem alterada',
 semanticModuleReexportTargetsRead:'Arquivos adicionais lidos por reexportação',

 pcrCapturedReferences:'Referências registradas nos manifestos',pcrAvailableReferences:'Referências disponíveis na captura',pcrUnavailableReferences:'Referências ausentes, indisponíveis ou não verificadas',pcrSourceQueries:'Consultas a fontes pelo Bridge',pcrReferenceReads:'Leituras de fontes com resposta emitida',pcrChangedReferences:'Referências divergentes na revalidação',
 pcrCatalogQueries:'Consultas ao catálogo de fontes',pcrCatalogFailures:'Falhas no catálogo de fontes',pcrCatalogVisibleSources:'Fontes visíveis nas consultas ao catálogo',pcrCatalogDeclaredReferences:'Referências declaradas nas consultas ao catálogo',ceResolutionAttempts:'Tentativas de resolução de contexto',ceResolutionFailures:'Falhas de resolução de contexto',ceResolutionSuccesses:'Resoluções de contexto concluídas',
 ceResolvedContexts:'Resoluções de contexto persistidas',ceRevalidations:'Verificações de contexto',ceIncompatibleContexts:'Contextos divergentes na verificação',ceUnavailableContexts:'Contextos indisponíveis na verificação',ceAdditionalRetrievals:'Recuperações adicionais preparadas',ceAdditionalRetrievalFailures:'Recuperações adicionais sem sucesso',
 cvmBaseRevisions:'Revisões base registradas',cvmBaseChanges:'Alterações da revisão base',cvmFacetRevisions:'Revisões de facetas registradas',cvmFacetChanges:'Alterações de revisão de facetas',cvmSuccessionPredecessors:'Predecessores em sucessões',cvmSuccessionSuccessors:'Sucessores registrados',cvmDemandConflicts:'Divergências da fonte da demanda',
 pceImpactAnalyses:'Análises de impacto observadas',pceAffectedFiles:'Arquivos alcançados pela análise',pceAffectedPluginReferences:'Referências de plugins afetadas',pceRecommendedChecks:'Verificações recomendadas',pceUnknownFiles:'Arquivos sem classificação',pceContractChanges:'Contratos afetados',pceDependencyEdges:'Arestas observadas na análise',pceKnowledgeConflicts:'Registros de conhecimento desatualizados ou ausentes',pceCycleAnalyses:'Análises de ciclos',pceSourceCycles:'Ciclos no grafo de fontes',pceBoundaryViolations:'Violações de fronteira',
 providerInteractiveTurns:'Turnos interativos observados',providerInteractiveResourcesKnown:'Turnos com intervalo de recursos medido',providerInteractiveOverlaps:'Turnos com atividade sobreposta',providerInteractiveUnavailable:'Turnos sem amostra válida',providerInteractiveInterrupted:'Turnos sem fechamento confirmado',providerInteractiveCpuUserMs:'CPU do app-server em modo usuário (ms)',providerInteractiveCpuSystemMs:'CPU do app-server em modo sistema (ms)',providerInteractiveRssBoundaryMaxKiB:'Maior RSS nas duas amostras do app-server (KiB)',providerInteractiveReadKiB:'Leitura contabilizada no intervalo (KiB)',providerInteractiveWriteKiB:'Escrita contabilizada no intervalo (KiB)',
 providerProcesses:'Processos locais do provedor',providerProcessResourcesKnown:'Processos com recursos medidos',providerProcessCpuUserMs:'CPU local do provedor em modo usuário (ms)',providerProcessCpuSystemMs:'CPU local do provedor em modo sistema (ms)',providerProcessPeakRssKiB:'Maior pico de RSS local do provedor (KiB)',providerProcessFilesystemInputs:'Entradas de arquivos do provedor local',providerProcessFilesystemOutputs:'Saídas de arquivos do provedor local',
 pluginOperationsAttempted:'Tentativas de operação de plugin',pluginOperationsInvoked:'Ações invocadas',pluginOperationsSucceeded:'Ações concluídas',pluginOperationFailures:'Falhas de execução',pluginOperationBlocks:'Operações bloqueadas antes da ação',pluginOperationCancellations:'Operações canceladas',
 pluginCatalogsObserved:'Catálogos observados',pluginActive:'Plugins ativos',pluginEligible:'Plugins elegíveis',pluginInstalled:'Plugins instalados',pluginLifecycleDivergences:'Ambientes com divergência do ciclo de vida',pluginAvailableCapabilities:'Capacidades declaradas por plugins ativos',pluginDependencyReferences:'Dependências declaradas pelos plugins visíveis',pluginBlocked:'Plugins bloqueados',pluginVersionDivergences:'Divergências de versão entre fonte e catálogo ativo',
 browserSessionCaptured:'Sessões com estado cifrado armazenado',browserSessionClosed:'Janelas encerradas sem captura',browserSessionFailed:'Falhas ao abrir a sessão',sessionCheckValid:'Verificações com sessão válida',sessionCheckExpired:'Verificações com expiração reconhecida',sessionCheckUnknown:'Verificações inconclusivas',
 browserRequestsStarted:'Requisições iniciadas no navegador',browserRequestsFinished:'Requisições concluídas no navegador',browserRequestsFailed:'Requisições interrompidas ou falhas',browserRequestsSized:'Requisições com tamanhos observados',browserRequestBodyBytes:'Bytes enviados nos corpos medidos',browserResponseBodyBytes:'Bytes recebidos nos corpos medidos (codificados)',browserCpuSamples:'Amostras de processos Chromium',browserObservedCpuMicros:'CPU local Chromium observada (limite inferior, µs)',browserRssSamples:'Amostras completas de RSS',browserSampledPeakRssKiB:'Maior RSS agregado amostrado (KiB, inclui páginas compartilhadas)',
 browserPublished:'Publicações ou edições confirmadas',browserIntervention:'Operações aguardando intervenção',browserFailed:'Operações com falha',browserInconclusive:'Operações com resultado inconclusivo',
 collectorOverloadLosses:'Recibos descartados por capacidade',collectorInvalidReceipts:'Recibos inválidos',collectorShutdownLosses:'Recibos após encerramento',collectorUnconfirmedWrites:'Recibos com escrita não confirmada',
 providerDecodeCpuMicros:'CPU da thread ao decodificar JSON (µs)',providerHttpRequests:'Tentativas HTTP observadas',providerRetryAttempts:'Novas tentativas HTTP',providerRequestBodyBytes:'Corpos de requisição preparados (bytes)',providerResponseBodyBytes:'Corpos de resposta consumidos (bytes)',providerHttp2xx:'Respostas HTTP 2xx',providerHttp3xx:'Respostas HTTP 3xx',providerHttp4xx:'Respostas HTTP 4xx',providerHttp5xx:'Respostas HTTP 5xx',providerNoResponse:'Tentativas sem resposta HTTP',
 lexicalThreadCpuMicros:'CPU da thread na preparação e busca lexical inicial (µs)',lexicalCandidates:'Fontes autorizadas consideradas',lexicalCorpusBytes:'Corpus lexical (bytes UTF-8)',lexicalCacheHits:'Trechos reaproveitados do cache lexical',lexicalCacheMisses:'Trechos tokenizados',lexicalSelectedChunks:'Trechos selecionados na etapa lexical',semanticSelectionReplays:'Seleções semânticas capturadas reutilizadas',embeddingCacheHits:'Vetores de trechos recuperados do cache',embeddingCacheMisses:'Vetores de trechos ausentes no cache',embeddingRequests:'Requisições de embeddings tentadas',embeddingPassages:'Trechos vetorizados pelo provedor',embeddingQueries:'Consultas vetorizadas pelo provedor',
 compactionOriginalEstimatedBytes:'Volume original elegível (bytes estimados)',compactionDeliveredEstimatedBytes:'Volume compilado (bytes estimados)',compactionSavedEstimatedBytes:'Volume reduzido pelo compilador (bytes estimados)',compactionLexicalBlocks:'Blocos compactados lexicalmente',compactionSemanticBlocks:'Blocos compactados semanticamente',compactionSemanticAttempts:'Seleções semânticas registradas',compactionExcerptOriginalEstimatedBytes:'Volume original dos blocos compactados',compactionExcerptDeliveredEstimatedBytes:'Volume entregue dos blocos compactados',
 scopeResultDurationMs:'Duração da captura final de escopo (ms)',scopeResultHashedFiles:'Arquivos resumidos por hash na captura final',scopeResultHashedBytes:'Bytes lidos para hash na captura final',scopeResultRetainedFiles:'Arquivos com conteúdo retido na captura final',scopeResultRetainedBytes:'Bytes de conteúdo retido na captura final',
 hashedIndexChunks:'Trechos com hash recalculado',reusedIndexChunkHashes:'Trechos com hash reaproveitado',
 validationChecksPlanned:'Verificações planejadas',validationChecksExecuted:'Verificações executadas',validationChecksPassed:'Verificações aprovadas',validationChecksFailed:'Verificações com falha',validationChecksCached:'Verificações reaproveitadas',validationChecksBlocked:'Verificações impedidas',validationApprovals:'Validações aprovadas',validationFailures:'Validações com falha',validationImpediments:'Validações impedidas',validationUnknownAttempts:'Tentativas sem resultado classificável',
 cliCpuUserMicros:'CPU da CLI em modo usuário (µs)',cliCpuSystemMicros:'CPU da CLI em modo sistema (µs)',
 cliPeakRssKiB:'Maior pico de RSS do processo da CLI (KiB)',cliFilesystemInputs:'Entradas do sistema de arquivos da CLI',cliFilesystemOutputs:'Saídas do sistema de arquivos da CLI',
 toolCpuUserMs:'CPU dos comandos em modo usuário (ms)',toolCpuSystemMs:'CPU dos comandos em modo sistema (ms)',toolPeakRssKiB:'Maior pico de RSS por comando (KiB)',toolFilesystemInputs:'Operações de entrada do sistema de arquivos',toolFilesystemOutputs:'Operações de saída do sistema de arquivos',toolsExecuted:'Ferramentas executadas',toolFailures:'Falhas das ferramentas',toolInputBytes:'Bytes de entrada das ferramentas',toolResultBytes:'Bytes de resultado das ferramentas',toolFileBytesRead:'Bytes de arquivos lidos pela inspeção',toolSourceFiles:'Fontes do inventário de dependências',toolSourcesParsed:'Fontes analisadas no inventário',toolSourcesReused:'Análises de fontes reaproveitadas',toolKnowledgeSourceChecks:'Verificações de fontes no plano OKE',toolKnowledgeUniqueSources:'Observações únicas de fontes no plano OKE',toolSemanticReviewRequired:'Ocorrências para revisão pela ferramenta',toolSemanticReviewGroups:'Grupos de revisão pela ferramenta',toolSemanticAvoidedReviews:'Revisões duplicadas evitadas pela ferramenta',toolRelocationGroups:'Grupos candidatos a relocação pela ferramenta',toolRelocationReviewSites:'Ocorrências candidatas a relocação pela ferramenta',toolKnowledgeReusedSources:'Observações de fontes reaproveitadas no plano OKE',
 runtimes:'Ambientes observados',projections:'Projeções verificadas',projectionDivergences:'Divergências nas projeções',ownershipPending:'Propriedades pendentes',ownershipReviewed:'Propriedades revisadas',workingTreeChanges:'Alterações na árvore de trabalho',liveCatalogs:'Catálogos ativos consultados',activePlugins:'Plugins ativos observados',observedSources:'Fontes disponíveis',healthyRuntimes:'Ambientes com API e Web disponíveis',observedDatabases:'Bancos observados',alignedMigrationLedgers:'Históricos de migração alinhados',verifiedCoreIdentities:'Identidades Core verificadas',distinctDatabases:'Bancos distintos',alignedRegistryEntries:'Registros de ambientes alinhados',lifecycleCatalogs:'Catálogos de instalação consultados',eligiblePlugins:'Plugins elegíveis observados',installedPlugins:'Plugins instalados observados',alignedPluginLifecycles:'Ambientes com instalações alinhadas',divergentPluginLifecycles:'Ambientes com divergências de instalação',createdRecords:'Registros criados',updatedRecords:'Registros revisados',reusedRecords:'Registros reutilizados',reviewedSources:'Fontes revisadas',changedSources:'Fontes alteradas',indexedDocuments:'Documentos indexados',chunks:'Trechos no índice',reusedDocuments:'Documentos reaproveitados',updatedDocuments:'Documentos atualizados',skippedDocuments:'Documentos ignorados pelo índice',retrievedChunks:'Trechos recuperados',staleChunks:'Trechos desatualizados',reviewedChunks:'Trechos de registros revisados',estimatedTokens:'Tokens estimados da recuperação',changedFiles:'Arquivos analisados',impactedFiles:'Arquivos afetados',affectedRuntimes:'Ambientes afetados',affectedPluginReferences:'Referências de plugins afetadas',recommendedChecks:'Verificações recomendadas',unknownFiles:'Arquivos sem classificação',changedSymbols:'Símbolos alterados',contractChanges:'Contratos alterados ou sob revisão',implementationChanges:'Implementações alteradas',semanticResolvedSymbols:'Símbolos com prova determinística de retorno',semanticEquivalentSymbols:'Retornos equivalentes comprovados',semanticChangedSymbols:'Retornos com alteração comprovada',semanticReviewRequired:'Símbolos que exigem revisão semântica',semanticGuardProofs:'Expressões de guarda comparadas',semanticPartitionCases:'Células de domínio cobertas',semanticEvaluatedCases:'Células avaliadas de forma única',semanticReviewGroups:'Grupos de revisão semântica',semanticAvoidedReviews:'Revisões duplicadas evitadas',semanticRelocationGroups:'Grupos candidatos a relocação de código',semanticRelocationReviewSites:'Ocorrências de declarações candidatas a relocação',semanticSignatureOnlyReviews:'Assinaturas alteradas com corpo preservado',semanticSignatureReviews:'Revisões exigidas por alteração de assinatura',semanticScopedBodyProofs:'Provas de retorno limitadas ao corpo',semanticExactMemberRelocations:'Relocações candidatas de métodos e acessores idênticos',semanticNamedBodyRelocations:'Relocações candidatas por corpo idêntico',semanticMemberBodyRelocations:'Transferências candidatas entre classes',semanticBindingCandidatesObserved:'Relocações detalhadas com vínculos lexicais observados',semanticModuleAliases:'Aliases relativos em revisão',semanticModuleSites:'Ocorrências de vínculos de módulo',semanticModuleResolvedSites:'Destinos de fonte identificados',semanticModuleAmbiguousSites:'Destinos de fonte ambíguos',semanticModuleUnavailableSites:'Destinos de fonte indisponíveis',semanticModuleLimitedSites:'Vínculos fora do limite de análise',semanticModuleDirectExportSites:'Declarações de exportação observadas',semanticModuleUnconfirmedExportSites:'Exportações sem confirmação direta',semanticModuleIdenticalAliases:'Aliases com fontes de destino idênticas',semanticModuleChangedAliases:'Aliases com conteúdo de destino alterado',semanticModuleMixedAliases:'Aliases com conteúdo divergente entre projeções',semanticModuleUnresolvedAliases:'Aliases com destinos incompletos',semanticModuleSameSpecifierChangedAliases:'Aliases com especificador igual e conteúdo alterado',semanticModulePhysicalTargetsRead:'Arquivos de destino lidos',semanticModuleUniqueTargetContents:'Conteúdos de destino analisados',semanticModuleReusedTargetContents:'Análises de conteúdo de destino reaproveitadas',structuralPairsParsed:'Pares de fontes analisados',structuralPairsReused:'Pares de fontes reaproveitados',classifiedBehaviorChanges:'Símbolos com indício comportamental',unclassifiedBehaviorChanges:'Implementações sem indício específico',conditionChanges:'Condições alteradas',returnChanges:'Retornos alterados',errorHandlingChanges:'Tratamento de erro alterado',callChanges:'Chamadas alteradas',assignmentChanges:'Atribuições alteradas',asyncControlChanges:'Controle assíncrono alterado',structuralUnavailable:'Arquivos sem análise estrutural',changedMigrations:'Migrações alteradas',projectedFiles:'Projeções afetadas',unitTests:'Testes unitários afetados',integrationTests:'Testes de integração afetados',browserTests:'Testes de navegador afetados',toolingTests:'Testes de ferramentas afetados',filesObserved:'Arquivos em diffs capturados',completeCaptures:'Capturas completas',truncatedCaptures:'Capturas truncadas',
};

export type ConnectionMetric={product:string;edge:string;bucket:string;operations:number;knownBytes:number;bytes:number|null;knownItems:number;items:number|null};
export const connectionLabels:Record<string,{bytes:string;items:string}>={
 'ce>cc':{bytes:'Contexto elegível renderizado (UTF-8)',items:'Fontes de entrada'},
 'cc>manifest':{bytes:'Volume indisponível',items:'Recibos de manifesto'},
 'cc>orchestrator':{bytes:'Contexto compilado validado pelo adaptador (UTF-8)',items:'Recibos de entrega'},
 'orchestrator>codex':{bytes:'Envelope validado na fronteira do adaptador Codex (UTF-8)',items:'Recibos de entrega'},
 'manifest>bridge':{bytes:'Volume indisponível',items:'Manifestos vinculados'},
 'bridge>mcp':{bytes:'Respostas fornecidas ao adaptador MCP (UTF-8)',items:'Respostas'},
 'lexical>ce':{bytes:'Trechos selecionados renderizados (UTF-8)',items:'Trechos selecionados'},
 'graph>ce':{bytes:'Trechos selecionados renderizados (UTF-8)',items:'Trechos selecionados'},
 'hybrid>cc':{bytes:'Trechos recuperados renderizados (UTF-8)',items:'Trechos selecionados'},
};
export function connectionWindow(metrics:readonly ConnectionMetric[]){
 const grouped=new Map<string,ConnectionMetric&{series:ConnectionMetric[]}>();
 for(const metric of metrics){
  const key=metric.product+':'+metric.edge, prior=grouped.get(key);
  if(!prior){grouped.set(key,{...metric,series:[metric]});continue;}
  prior.operations+=metric.operations;prior.knownBytes+=metric.knownBytes;prior.knownItems+=metric.knownItems;
  if(metric.bytes!==null)prior.bytes=(prior.bytes??0)+metric.bytes;
  if(metric.items!==null)prior.items=(prior.items??0)+metric.items;
  prior.series.push(metric);
 }
 return [...grouped.values()].map(row=>({...row,series:row.series.sort((a,b)=>a.bucket.localeCompare(b.bucket))}));
}

/** Average rate across the requested observation window, including quiet hours. */
export function connectionRatePerHour(value:number|null,hours:number|undefined):number|null{
 if(value===null||hours===undefined||!Number.isFinite(hours)||hours<=0)return null;
 return value/hours;
}

type CpuSample={observedAt:string;cpuUserMicros:number;cpuSystemMicros:number;uptimeSeconds:number};
/** CPU percentage across logical cores, only for continuous process samples. */
export function runtimeCpuPercent(previous:CpuSample|null|undefined,current:CpuSample|null|undefined):number|null{
 if(!previous||!current)return null;
 const elapsed=Date.parse(current.observedAt)-Date.parse(previous.observedAt);
 const uptime=(current.uptimeSeconds-previous.uptimeSeconds)*1000;
 const user=current.cpuUserMicros-previous.cpuUserMicros,system=current.cpuSystemMicros-previous.cpuSystemMicros;
 if(!Number.isFinite(elapsed)||elapsed<=0||uptime<0||Math.abs(uptime-elapsed)>2000||user<0||system<0)return null;
 return (user+system)/(elapsed*1000)*100;
}
