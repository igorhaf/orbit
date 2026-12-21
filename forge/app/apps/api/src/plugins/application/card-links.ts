import { hashContextText, hashContextValue } from '../../execution/context-manifest';
import type { ProjectKnowledgeCapture, ProjectKnowledgeProvider } from '../../execution/project-registry';
import { analyzeCardDependencies, type CardDependencyEdge } from '../card-dependency-graph';
import { graphLimit, uuid, parseInput, parseReplacement, wouldCycleSuccessions } from '../domain/card-links';
import type { Node, Edge, LinkTransaction, ExecutionSnapshot, LegacyExecutionSnapshot, LinkRepository, CardLinkHost, SuccessionRow } from '../ports/card-links';

export class CardDependencyCases<Client> {
  constructor(private store: LinkRepository<Client>, private host: CardLinkHost) {}
  executionSnapshotContributor() {
    return { id: 'card_dependencies', capture: (client: Client, cardId: string) => this.captureForExecution(client, cardId),
      verify: (cardId: string, snapshot: unknown) => this.verifyExecutionSnapshot(cardId, snapshot) };
  }

  /** Product-owned knowledge port. The same stored dependency kinds/revisions
   * used by the execution snapshot are observed through current board access. */
  knowledgeProvider(): ProjectKnowledgeProvider {
    return { id: 'cards-dependencies', capture: input => this.captureKnowledge(input) };
  }

  async captureKnowledge(input: Parameters<ProjectKnowledgeProvider['capture']>[0]): Promise<ProjectKnowledgeCapture> {
    const { cardId, cardRevision, actorId, workspaceId, projectId, limit } = input;
    if (limit < 1) return { sources: [], relations: [] };
    await this.host.cardBoard(cardId, actorId);
    // Metadata only during traversal. Domain material is read after access and
    // reachable paths have been checked. Informative targets are leaves.
    const rows = await this.store.graph(cardId,cardRevision,workspaceId);
    const root = rows.find(row => row.root)?.root;
    if (!root) return this.host.fail('Demanda de conhecimento mudou ou está indisponível.', 409);
    const edges = rows.flatMap(row => row.edge ? [row.edge] : []).sort((a,b) => a.source.id.localeCompare(b.source.id) || a.target.id.localeCompare(b.target.id));
    if (edges.length > 512) return this.host.fail('O grafo de conhecimento excede os limites de análise.', 413);
    if (!edges.length) return { sources: [], relations: [] };

    const boards = [...new Set([root.board_id, ...edges.flatMap(edge => [edge.source.board_id, edge.target.board_id])])];
    const allowed = new Set<string>();
    for (let start = 0; start < boards.length; start += 8) {
      const batch = await Promise.all(boards.slice(start, start + 8).map(async board =>
        await this.host.boardPermission(board, actorId, 'boards.read') ? board : null));
      for (const board of batch) if (board) allowed.add(board);
    }
    if (!allowed.has(root.board_id)) return this.host.fail('Demanda de conhecimento indisponível.', 404);
    const bySource = new Map<string, Edge[]>();
    for (const edge of edges) {
      if (!allowed.has(edge.source.board_id) || !allowed.has(edge.target.board_id)) continue;
      const outgoing = bySource.get(edge.source.id) ?? [];
      outgoing.push(edge);
      bySource.set(edge.source.id, outgoing);
    }
    // Traverse again after authorization, so an unreadable intermediate card
    // cannot reveal another card or a relationship through it.
    const nodes = new Map<string, Node>([[root.id, root]]);
    const reachable = new Set<string>([root.id]), queue = [root.id], visibleEdges: Edge[] = [];
    const visibleBySource = new Map<string, Edge[]>();
    for (let index = 0; index < queue.length; index++) {
      const outgoing = bySource.get(queue[index]) ?? [];
      visibleBySource.set(queue[index], outgoing);
      for (const edge of outgoing) {
        visibleEdges.push(edge);
        nodes.set(edge.target.id, edge.target);
        if (edge.kind !== 'informative' && edge.target.project_environment_id === root.project_environment_id && !reachable.has(edge.target.id)) {
          reachable.add(edge.target.id);
          queue.push(edge.target.id);
        }
      }
    }
    if (!visibleEdges.length) return { sources: [], relations: [] };
    const selected = [...nodes.values()].slice(0, limit);
    const ids = new Set(selected.map(node => node.id));
    const graph = visibleEdges.map(edge => [edge.source.id, edge.target.id, edge.kind, edge.captured_revision, edge.target.card_revision]);
    const graphHash = hashContextValue(graph);
    const materialIds = selected.filter(node => node.project_environment_id === root.project_environment_id).map(node => node.id);
    const material = await this.store.materials(materialIds,actorId,projectId,workspaceId);
    const byId = new Map(material.map(row => [row.id, row]));
    const sourceId = (id: string) => 'demand-dependency:' + id;
    const fieldNames = ['description','functional_guidance','objective','expected_result','acceptance_criteria','components','dependencies'];
    const observedSource = (node: Node, text: string, type: string, developmentRevision: number | null, developmentHash: string | null): ProjectKnowledgeCapture['sources'][number] => {
      if (Buffer.byteLength(text) > 65536) return this.host.fail('Conhecimento da demanda excede o limite de documento.', 413);
      const contentHash = hashContextText(text);
      return { text, source: { id: sourceId(node.id), type, resourceId: node.id,
        version: 'revision:' + node.card_revision + ':' + contentHash, contentHash,
        availability: 'available', required: false, selectionReason: 'demand_dependency_candidate',
        dependencies: [], trust: 'observation' }, provenance: { cardRevision: node.card_revision, dependencyRevision: node.dependency_revision,
        developmentRevision, developmentHash, graphHash, projectEnvironmentId: node.project_environment_id } };
    };
    const externalReferences = [...nodes.values()].filter(node => node.project_environment_id !== root.project_environment_id)
      .map(node => [node.id, node.project_environment_id, node.card_revision]);
    const sources: ProjectKnowledgeCapture['sources'] = selected.map(node => {
      // An explicitly linked product can be represented by its authorized
      // identity and captured revision. Only the current product supplies bodies.
      if (node.project_environment_id !== root.project_environment_id) {
        const text = '# Referência de dependência entre produtos\n' + JSON.stringify({
          cardId: node.id, projectEnvironmentId: node.project_environment_id, cardRevision: node.card_revision,
        });
        return observedSource(node, text, 'demand_dependency_reference', null, null);
      }
      const row = byId.get(node.id);
      if (!row || row.board_id !== node.board_id || row.project_environment_id !== node.project_environment_id || row.card_revision !== node.card_revision || row.dependency_revision !== node.dependency_revision)
        return this.host.fail('Dependências da demanda mudaram durante a recuperação.', 409);
      const outgoing = visibleBySource.get(node.id) ?? [];
      const details = row.facet_content ? Object.fromEntries(fieldNames.filter(field => Object.hasOwn(row.facet_content!, field)).map(field => [field, row.facet_content![field]])) : null;
      const body = this.host.safeBody({ title: row.title, description: row.description, development: details });
      const bounded = Buffer.from(body).subarray(0, 8000).toString('utf8');
      const observation = {
        cardId: row.id, cardRevision: row.card_revision, dependencyRevision: row.dependency_revision,
        developmentRevision: row.facet_hash ? Number(row.facet_revision) : null, developmentHash: row.facet_hash,
        lastOwnExecution: row.last_run, materialHash: hashContextText(body), materialTruncated: bounded !== body,
        dependencies: node.id === root.id ? [] : outgoing.map(edge => [edge.target.id, edge.kind, edge.captured_revision, edge.target.card_revision]),
        ...(node.id === root.id ? { graphHash, visibleCardCount: nodes.size, omittedVisibleCards: nodes.size - selected.length, graph, externalReferences } : {}),
      };
      // A compact edge ledger retains the full authorized closure even when the
      // candidate budget limits expansion to a subset of card bodies.
      const text = '# Demanda e dependências\n' + bounded + '\n' + this.host.redact(JSON.stringify(observation));
      return observedSource(node, text, 'demand_dependency', observation.developmentRevision, observation.developmentHash);
    });
    // Domain relations may contain contextual cycles. Only actual material prerequisites
    // belong in ContextSource.dependencies, whose compiler contract is acyclic.
    const relations: ProjectKnowledgeCapture['relations'] = visibleEdges.filter(edge => ids.has(edge.source.id) && ids.has(edge.target.id))
      .map(edge => ({ from: sourceId(edge.source.id), to: sourceId(edge.target.id), kind: edge.kind === 'informative' ? 'relates_to' : 'depends_on', origin: 'source_dependency' }));
    return { sources, relations };
  }

  private async executionState(tx: LinkTransaction, cardId: string): Promise<{ snapshot: ExecutionSnapshot; staleBlocking: boolean }> {
    const set = await tx.revision(cardId);
    const links = await tx.direct(cardId);
    const encoded = links.map(row => [row.depends_on_card_id, row.kind, row.captured_revision]);
    const revision = set?.revision ?? 0;
    if (revision === 0 && encoded.length) return this.host.fail('Histórico das dependências do cartão inconsistente.', 409);
    if (revision > 0) {
      const recorded = (await tx.recorded(cardId, revision))?.map(link => [link.cardId, link.kind, link.capturedRevision]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
      if (!recorded || JSON.stringify(recorded) !== JSON.stringify(encoded)) return this.host.fail('Histórico das dependências do cartão inconsistente.', 409);
    }
    // The recursive UNION visits each Card once, even if contextual edges form a cycle.
    // Informative links never extend the execution dependency closure.
    const closure = links.some(row => row.kind !== 'informative') ? await tx.closure(cardId) : [];
    if (closure.length > 250_000) return this.host.fail('O grafo excede os limites de análise.', 413);
    const transitive = closure.map(row => [row.card_id, row.depends_on_card_id, row.kind, row.captured_revision, row.current_revision]);
    return { snapshot: { schemaVersion: 2, revision, dependencyCount: encoded.length,
      contentHash: hashContextText(JSON.stringify(encoded)),
      transitiveCount: transitive.length, transitiveHash: hashContextText(JSON.stringify(transitive)) },
      staleBlocking: links.some(row => row.kind !== 'informative' && row.captured_revision !== row.current_revision) ||
        closure.some(row => row.captured_revision !== row.current_revision) };
  }

  async captureForExecution(client: Client, cardId: string): Promise<ExecutionSnapshot> {
    const tx = this.store.bind(client);
    await tx.lockDependencies();
    const state = await this.executionState(tx, cardId);
    if (state.staleBlocking) return this.host.fail('Dependências do cartão mudaram; reconcilie antes da execução.', 409);
    return state.snapshot;
  }

  async verifyExecutionSnapshot(cardId: string, value: unknown) {
    const snapshot = value as ExecutionSnapshot | LegacyExecutionSnapshot | null;
    if (!snapshot || ![1, 2].includes(snapshot.schemaVersion) || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 ||
      !Number.isSafeInteger(snapshot.dependencyCount) || snapshot.dependencyCount < 0 || !/^[0-9a-f]{64}$/.test(snapshot.contentHash) ||
      (snapshot.schemaVersion === 2 && (!Number.isSafeInteger(snapshot.transitiveCount) || snapshot.transitiveCount < 0 ||
        !/^[0-9a-f]{64}$/.test(snapshot.transitiveHash))))
      return this.host.fail('Snapshot de dependências inválido.', 409);
    return this.store.transaction(async tx => {
      await tx.lockDependencies();
      const current = await this.executionState(tx, cardId);
      if (current.staleBlocking || current.snapshot.revision !== snapshot.revision ||
          current.snapshot.dependencyCount !== snapshot.dependencyCount || current.snapshot.contentHash !== snapshot.contentHash ||
          (snapshot.schemaVersion === 2 && (current.snapshot.transitiveCount !== snapshot.transitiveCount ||
            current.snapshot.transitiveHash !== snapshot.transitiveHash)))
        return this.host.fail('Dependências do cartão mudaram; reconcilie antes da execução.', 409);
    });
  }

  async list(cardId: string, actor: string) {
    await this.host.cardBoard(cardId, actor, { allowArchivedHistory: true });
    const source = await this.store.card(cardId);
    if (!source) return this.host.fail('Cartão não encontrado.', 404);
    const set = await this.store.revision(cardId);
    const rows = await this.store.links(cardId);
    const dependencies = [];
    for (const row of rows) {
      try { await this.host.cardBoard(row.depends_on_card_id, actor, { allowArchivedHistory: true }); }
      catch (error) { if (this.host.hidden(error)) continue; throw error; }
      dependencies.push({ cardId: row.depends_on_card_id, kind: row.kind, capturedRevision: row.captured_revision,
        currentRevision: row.current_revision, stale: row.captured_revision !== row.current_revision });
    }
    return { cardId, cardRevision: source.card_revision, dependencyRevision: set?.revision ?? 0, dependencies };
  }

  async impact(cardId: string, actor: string) {
    await this.host.cardBoard(cardId, actor, { allowArchivedHistory: true });
    const cards = await this.store.scopedCards();
    const readableBoards = new Map<string, boolean>();
    const boards = [...new Set(cards.map(item => item.board_id))];
    for (let index = 0; index < boards.length; index += 8) {
      const batch = await Promise.all(boards.slice(index, index + 8).map(async board =>
        [board, await this.host.boardPermission(board, actor, 'boards.read')] as const));
      for (const [board, readable] of batch) readableBoards.set(board, readable);
    }
    const visibleCards = cards.filter(item => readableBoards.get(item.board_id));
    const visibleIds = new Set(visibleCards.map(item => item.id));
    if (!visibleIds.has(cardId)) return this.host.fail('Cartão não encontrado.', 404);
    const stored = await this.store.edges();
    let analysis: ReturnType<typeof analyzeCardDependencies>;
    try { analysis = analyzeCardDependencies(visibleCards.map(item => ({ id: item.id, revision: item.card_revision })),
      stored.filter(item => visibleIds.has(item.card_id) && visibleIds.has(item.depends_on_card_id)).map(item => ({
        cardId: item.card_id, dependsOnCardId: item.depends_on_card_id, kind: item.kind,
        capturedRevision: item.captured_revision })), [cardId]); }
    catch (error) { return graphLimit(error, this.host.fail); }
    const affectedIds = new Set(analysis.affected.map(item => item.cardId));
    const issues = analysis.issues.filter(issue => issue.cardId === cardId || affectedIds.has(issue.cardId));
    return { cardId, affected: analysis.affected, issueCount: issues.length, issues: issues.slice(0, 100),
      issuesTruncated: issues.length > 100 };
  }

  async history(cardId: string, actor: string) {
    await this.host.cardBoard(cardId, actor, { allowArchivedHistory: true });
    const rows = await this.store.history(cardId);
    const targetIds = [...new Set(rows.flatMap(row => row.links.map(link => link.cardId)))];
    const visible = new Set<string>();
    for (let index = 0; index < targetIds.length; index += 8) {
      const batch = await Promise.all(targetIds.slice(index, index + 8).map(async id => {
        try { await this.host.cardBoard(id, actor, { allowArchivedHistory: true }); return id; }
        catch (error) { if (this.host.hidden(error)) return null; throw error; }
      }));
      for (const id of batch) if (id) visible.add(id);
    }
    return { cardId, history: rows.map(row => ({ revision: row.revision, cardRevision: row.card_revision,
      updatedBy: row.updated_by, createdAt: row.created_at,
      dependencies: row.links.filter(link => visible.has(link.cardId)),
      redactedCount: row.links.filter(link => !visible.has(link.cardId)).length })) };
  }

  async replace(cardId: string, actor: string, body: unknown) {
    const input = parseReplacement(body, this.host.fail);
    cardId = cardId.toLowerCase();
    const board = await this.host.cardBoard(cardId, actor);
    if (!await this.host.boardPermission(board, actor, 'boards.write')) return this.host.fail('Sem permissão para editar o cartão.', 403);
    if (input.dependencies.some(item => item.cardId === cardId)) return this.host.fail('Um cartão não pode depender de si mesmo.');
    const existing = await this.store.targets(cardId);
    for (const targetId of new Set([...existing.map(row => row.depends_on_card_id), ...input.dependencies.map(item => item.cardId)])) {
      try { await this.host.cardBoard(targetId, actor, { allowArchivedHistory: true }); }
      catch (error) {
        if (this.host.hidden(error)) return this.host.fail('Há vínculos inacessíveis; atualize as permissões antes de editar.', 409);
        throw error;
      }
    }
    const changed = await this.store.transaction(async tx => {
      const source = await tx.lockCard(cardId);
      await tx.lockDependencies();
      if (!source || source.card_revision !== input.expectedCardRevision) return this.host.fail('O cartão mudou; atualize antes de editar vínculos.', 409);
      const set = await tx.revision(cardId, true);
      const dependencyRevision = set?.revision ?? 0;
      if (dependencyRevision !== input.expectedDependencyRevision) return this.host.fail('Os vínculos mudaram; atualize antes de editar.', 409);
      const targets = input.dependencies.length ? await tx.current(input.dependencies.map(item => item.cardId)) : [];
      const current = new Map(targets.map(item => [item.id, item.card_revision]));
      if (current.size !== input.dependencies.length) return this.host.fail('Cartão relacionado não encontrado.', 409);
      const replacements: CardDependencyEdge[] = input.dependencies.map(item => ({ cardId, dependsOnCardId: item.cardId,
        kind: item.kind, capturedRevision: current.get(item.cardId) }));
      const previous = new Map((await tx.previous(cardId)).map(item => [item.depends_on_card_id, item]));
      const modified = previous.size !== replacements.length || replacements.some(edge => {
        const old = previous.get(edge.dependsOnCardId);
        return old?.kind !== edge.kind || old.captured_revision !== edge.capturedRevision;
      });
      if (modified) {
        const cards = await tx.cards();
        const stored = await tx.edges();
        const edges: CardDependencyEdge[] = [...stored.filter(item => item.card_id !== cardId).map(item => ({
          cardId: item.card_id, dependsOnCardId: item.depends_on_card_id, kind: item.kind, capturedRevision: item.captured_revision,
        })), ...replacements];
        let analysis: ReturnType<typeof analyzeCardDependencies>;
        try { analysis = analyzeCardDependencies(cards.map(item => ({ id: item.id, revision: item.card_revision })), edges); }
        catch (error) { return graphLimit(error, this.host.fail); }
        if (analysis.issues.some(issue => issue.code !== 'stale-reference')) return this.host.fail('Os vínculos formam um grafo inválido ou um ciclo de execução.', 409);
        await tx.replace(cardId, actor, source.card_revision, dependencyRevision + 1, replacements);
      }
      return modified;
    });
    if (changed) {
      this.host.boardChanged(board, 'card-dependencies-updated');
      await this.host.audit(actor, 'card.dependencies.updated', cardId);
    }
    return this.list(cardId, actor);
  }
}

export class CardSuccessionCases<Client> {
  constructor(private store: LinkRepository<Client>, private host: CardLinkHost) {}
  async detail(cardId: string, actor: string) {
    await this.host.cardBoard(cardId, actor, { allowArchivedHistory: true });
    const card = await this.store.card(cardId);
    if (!card) return this.host.fail('Cartão não encontrado.', 404);
    const rows = await this.store.successions(cardId);
    const describe = async (row: SuccessionRow, otherId: string, otherRevision: number) => {
      let boardId: string;
      try { boardId = await this.host.cardBoard(otherId, actor, { allowArchivedHistory: true }); }
      catch (error) {
        if (this.host.hidden(error)) return { visible: false };
        throw error;
      }
      const target = await this.store.title(otherId);
      if (!target) return { visible: false };
      return { visible: true, cardId: otherId, boardId, title: target.title, capturedRevision: otherRevision,
        currentRevision: target.card_revision, reason: row.reason, createdAt: row.created_at };
    };
    const predecessor = rows.find(row => row.successor_id === cardId);
    const successor = rows.find(row => row.predecessor_id === cardId);
    return { cardId, cardRevision: card.card_revision,
      predecessor: predecessor ? await describe(predecessor, predecessor.predecessor_id, predecessor.predecessor_revision) : null,
      successor: successor ? await describe(successor, successor.successor_id, successor.successor_revision) : null };
  }

  async link(predecessorId: string, actor: string, body: unknown) {
    const input = parseInput(body, this.host.fail);
    predecessorId = predecessorId.toLowerCase();
    if (!uuid.test(predecessorId) || predecessorId === input.successorCardId) return this.host.fail('Um cartão não pode suceder a si mesmo.');
    const predecessorBoard = await this.host.cardBoard(predecessorId, actor, { allowArchivedHistory: true });
    const successorBoard = await this.host.cardBoard(input.successorCardId, actor);
    if (!await this.host.boardPermission(predecessorBoard, actor, 'boards.write') ||
      !await this.host.boardPermission(successorBoard, actor, 'boards.write')) return this.host.fail('Sem permissão para vincular estes cartões.', 403);
    const changed = await this.store.transaction(async tx => {
      await tx.lockSuccessions();
      const cards = await tx.lockPair([predecessorId, input.successorCardId]);
      const revisions = new Map(cards.map(row => [row.id, row.card_revision]));
      if (revisions.get(predecessorId) !== input.expectedPredecessorRevision ||
        revisions.get(input.successorCardId) !== input.expectedSuccessorRevision)
        return this.host.fail('A revisão de um dos cartões mudou; atualize antes de criar a sucessão.', 409);
      const rows = await tx.lineage(predecessorId, input.successorCardId);
      const existing = rows.find(row => row.predecessor_id === predecessorId);
      if (existing?.successor_id === input.successorCardId && existing.reason === input.reason) {
        return false;
      } else {
        if (existing || rows.some(row => row.successor_id === input.successorCardId))
          return this.host.fail('Um dos cartões já possui uma sucessão incompatível.', 409);
        if (wouldCycleSuccessions(rows, predecessorId, input.successorCardId)) return this.host.fail('A sucessão criaria um ciclo.', 409);
        await tx.append(predecessorId, input, actor);
        return true;
      }
    });
    if (changed) {
      for (const board of new Set([predecessorBoard, successorBoard])) this.host.boardChanged(board, 'card-succession-created');
      await this.host.audit(actor, 'card.succession.created', predecessorId);
    }
    return this.detail(predecessorId, actor);
  }
}
