import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { safePath } from '../shared.mjs';
import { execute as inspectRun, assertRunId, verifyRunBinding, verifyEventLinks, inspectArchitectureRun } from '../architecture-run.mjs';
import { readRecordHistory } from '../knowledge-reconciliation.mjs';
import { loadWorkspaceConfig } from '../workspace-config.mjs';

function requireProof(condition, part) {
  if (!condition) throw new Error('Evidência integrada inconsistente em ' + part);
}

export function readIntegratedEvidence(root, flow) {
  const read = (path) => JSON.parse(readFileSync(safePath(root, path), 'utf8'));
  const { receipt, evidence } = flow.deterministicBranch;
  const proof = read(evidence);
  requireProof(
    flow.assistedBranch.evidence.includes(flow.assistedBranch.reviewEvidence) &&
      proof.runReceipt === receipt && flow.assistedBranch.evidence.includes(flow.realCodexEvidence),
    'referências',
  );
  const record = proof.postRunKnowledge;
  const item = readRecordHistory(root, record.runtime, 'integrated-run-result').find((row) => row.path === record.path);
  requireProof(
    item && item.record.digest === record.digest && item.record.revision === record.revision,
    'histórico KR',
  );
  return {
    receipt: read(receipt),
    proof,
    execution: item.record.delivery.execution,
    assisted: read(flow.realCodexEvidence),
    review: read(flow.assistedBranch.reviewEvidence),
  };
}

export function verifyIntegratedEvidence(flow, { receipt: r, proof: e, execution, assisted: a, review }) {
  const id = assertRunId(flow.deterministicBranch.runId);
  const binding = verifyRunBinding(r.binding, id);
  const same = (value) => isDeepStrictEqual(value, binding);
  requireProof(
    flow.deterministicBranch.status === 'VALIDADO' &&
      same(e.binding) &&
      same(execution) &&
      same(e.postRunKnowledge.execution) &&
      r.runId === id &&
      r.cardId === binding.cardId &&
      r.cardRevision === binding.cardRevision &&
      r.developmentFacetRevision === binding.developmentFacetRevision &&
      binding.executor === 'plugin' &&
      binding.action === 'execute',
    'identidade da demanda',
  );
  requireProof(
    r.context.id === binding.contextManifestId &&
      r.context.integrityHash === binding.contextManifestHash &&
      r.context.knowledgeRetrieval.included_chunks > 0 &&
      r.context.compilation.metrics.includedBlocks > 0 &&
      r.context.git.status === 'observed' &&
      /^[a-f0-9]{40}$/.test(r.context.git.base_commit),
    'manifesto',
  );
  requireProof(
    r.result.status === 'success' &&
      r.result.verificationMatches === true &&
      r.result.outputMatches === true &&
      r.decision.executor === binding.executor &&
      r.decision.model.status === 'not_applicable',
    'execução determinística',
  );
  const view = e.browser,
    events = view.chronologicalEvents;
  const tool = events.find((x) => x.component === 'tools' && x.phase === 'deterministic_filesystem_read');
  requireProof(
    Date.parse(tool?.observed_at) >= Date.parse(binding.createdAt) &&
      Date.parse(tool?.observed_at) <= Date.parse(binding.finishedAt) + 1,
    'janela da ferramenta',
  );
  requireProof(
    view.runId === id &&
      view.cardId === binding.cardId &&
      view.status === 'available' &&
      events.length === view.eventCount &&
      new Set(events.map((x) => x.id)).size === events.length &&
      view.browser.integratedRunConsole === true &&
      view.browser.eventsDisplayed === true &&
      view.browser.reviewedKnowledgeDisplayed === true,
    'Workspace',
  );
  for (const [component, key] of [
    ['context-compiler', r.context.id],
    ['lexical', r.context.id],
    ['arp', id],
    ['orchestrator', id],
    ['independent_validation', id],
    ['tools', null],
  ]) {
    requireProof(
      events.some(
        (x) =>
          x.component === component &&
          (!key || x.id.endsWith(':' + key)) &&
          (!['orchestrator', 'independent_validation'].includes(component) || x.status === 'success'),
      ),
      component,
    );
  }
  const seen = new Set();
  function correlate(receipt, component, links, relation) {
    const eventId = assertRunId(receipt.eventId);
    const link = links.find((x) => x.eventId === eventId);
    const observed = events.find((x) => x.id.endsWith(':' + eventId));
    requireProof(
      !seen.has(eventId) &&
        receipt.status === 'recorded' &&
        receipt.observation.eventId === eventId &&
        (receipt.observation.component ?? 'dsr') === component &&
        link?.relation === relation &&
        observed?.component === component &&
        observed.phase === (receipt.observation.phase ?? 'converged') &&
        Math.abs(Date.parse(observed.observed_at) - Date.parse(link.observedAt)) <= 1,
      component + ' / OAM',
    );
    seen.add(eventId);
  }
  const before = [
    [r.psrReceipt, 'psr'],
    [r.dsrReceipt, 'dsr'],
    [r.okeReceipt, 'oke'],
  ];
  verifyEventLinks(
    binding,
    before.map(([item]) => item.eventId),
    r.preRunLinks,
  );
  for (const [item, component] of before) correlate(item, component, r.preRunLinks, 'before');
  for (const [item, component] of [
    [e.postRunKnowledge, 'kr'],
    [e.postRunIndex, 'oke'],
    [e.postRunQuery, 'oke'],
    [e.postRunDsr, 'dsr'],
  ]) {
    const link = item.runLink ?? item.link,
      receipt = item.telemetry ?? item.receipt;
    requireProof(link.status === 'linked' && same(link.binding), 'vínculo ' + component);
    verifyEventLinks(binding, [receipt.eventId], link.links);
    correlate(receipt, component, link.links, 'after');
  }
  requireProof(
    e.postRunQuery.reviewedRecordRetrieved === true &&
      e.postRunDsr.state === 'DESIRED_CHECKS_ALIGNED' &&
      e.postRunDsr.outstanding === 0,
    'conciliação',
  );
  // This independent observation cannot supply missing stages of the first run.
  const bridge = a.context.bridge;
  requireProof(
    a.sourceReceipt.digest === a.forgeReceipt.dispatch_digest &&
      a.sourceReceipt.status === 'success' &&
      a.forgeReceipt.status === 'success' &&
      a.sourceReceipt.card_revision === a.card.revision,
    'despacho assistido',
  );
  requireProof(
    assertRunId(a.runId) !== id &&
      a.result.executor === 'codex' &&
      a.result.status === 'success' &&
      a.result.acceptanceVerified === true &&
      a.integrity.dispatchMatches === true &&
      a.integrity.manifestMatches === true &&
      a.forgeReceipt.context_manifest_hash === a.context.integrityHash &&
      a.forgeReceipt.card_revision === a.card.revision &&
      bridge.transport_status === 'mcp_stdio_peer_bound' &&
      bridge.history.every((x) => x.manifestId === a.context.id) &&
      bridge.history.some((x) => x.event.phase === 'response_emitted' && x.event.chargedBytes > 0),
    'Codex MCP',
  );
  const { inspection, observation } = review;
  const reviewBinding = verifyRunBinding(inspection.binding, assertRunId(observation.id));
  const audit = inspection.assisted;
  const { run, events: bridgeEvents } = observation;
  const count = (phase, status) => bridgeEvents
    .filter(e => e.capability === 'context.describe' && e.phase === phase && e.status === status)
    .reduce((n, e) => n + e.total, 0);
  requireProof(
    inspection.ok === true && reviewBinding.executor === 'codex' && reviewBinding.action === 'review-code' &&
      ![id, a.runId].includes(reviewBinding.runId) && run.status === 'success' &&
      run.scope_status === 'available' && run.files === 0 && reviewBinding.fileScopeEvidenceHash !== null &&
      run.usage_status === 'observed' && run.observed.input + run.observed.output === run.observed.total &&
      audit.agentRecorded === true && audit.modelReceiptMatched === true &&
      audit.budgetRecorded === true && audit.mcpConfigured === true &&
      audit.authorizedResponses > 0 && audit.authorizedResponses === count('response_emitted','ok') &&
      audit.authorizedResponses === count('authorized','authorized') &&
      audit.unverifiedDeliveries === count('delivery_unverified','unverified'),
    'revisão assistida',
  );
  return {
    reviewRunId: reviewBinding.runId,
    deterministicRunId: id,
    linkedEvents: seen.size,
    workspaceEvents: events.length,
    assistedRunId: a.runId,
    assistedStatus: flow.assistedBranch.status,
    liveBindingsVerified: false,
  };
}

export async function verifyLiveBindings(root, data) {
  const context = { root, config: loadWorkspaceConfig(root) },
    actor = { actorBootstrap: true };
  const { receipt, assisted: a } = data;
  const first = await inspectArchitectureRun(context, receipt.runId, actor);
  requireProof(isDeepStrictEqual(first, receipt.binding), 'Forge determinístico');
  const second = await inspectArchitectureRun(context, a.runId, actor);
  const expected = {
    cardId: a.card.id,
    cardRevision: a.card.revision,
    developmentFacetRevision: a.card.developmentFacetRevision,
    contextManifestId: a.context.id,
    contextManifestHash: a.context.integrityHash,
    dispatchDigest: a.forgeReceipt.dispatch_digest,
    fileScopeEvidenceHash: a.result.fileScopeEvidenceHash,
    executor: a.result.executor,
    action: a.result.action,
  };
  requireProof(
    Object.entries(expected).every(([k, v]) => v === second[k]),
    'Forge assistido',
  );
  const review = data.review.inspection;
  const live = await inspectRun('architecture-run',
    ['inspect', '--run-id', review.binding.runId, '--actor-bootstrap', '--assisted'], context);
  requireProof(isDeepStrictEqual(live, review), 'recibos da revisão assistida');
  return true;
}
