import type {PoolClient} from 'pg';
import type {DatabasePort} from '../../database-port';
import type {CardDependencyKind,CardDependencyEdge} from '../card-dependency-graph';
import type {LinkRepository,ChainRow,LinkTransaction,CardRow,GraphRow,Material,HistoryRow,SetRow,LinkRow,ScopedCardRow,DirectLink,StoredEdge,ExecutionDependencyRow,SuccessionRow,SuccessionInput} from '../ports/card-links';

export class PostgresLinkRepository implements LinkRepository<PoolClient> {
  constructor(private db: DatabasePort) {}
  bind(client:PoolClient) { return new PostgresLinkTransaction(client); }
  async transaction<T>(work:(tx:LinkTransaction)=>Promise<T>):Promise<T>{
    const client=await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const result=await work(this.bind(client));
      await client.query('COMMIT');
      return result;
    } catch(error) {
      await client.query('ROLLBACK').catch(()=>undefined);
      throw error;
    } finally { client.release(); }
  }
  graph(cardId:string,cardRevision:number,workspaceId:string|null) { return this.db.query<GraphRow>(`WITH RECURSIVE root_card AS (
      SELECT c.id,l.board_id,c.card_revision,b.workspace_id,b.project_environment_id,COALESCE(s.revision,0) AS dependency_revision
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      LEFT JOIN card_dependency_sets s ON s.card_id=c.id
      WHERE c.id=$1 AND c.card_revision=$2 AND b.workspace_id IS NOT DISTINCT FROM $3::uuid
        AND c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL
        AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
    ), scoped AS NOT MATERIALIZED (
      SELECT c.id,l.board_id,c.card_revision,b.project_environment_id,COALESCE(s.revision,0) AS dependency_revision
      FROM root_card root JOIN boards b ON b.workspace_id IS NOT DISTINCT FROM root.workspace_id
      JOIN lists l ON l.board_id=b.id JOIN cards c ON c.list_id=l.id
      LEFT JOIN card_dependency_sets s ON s.card_id=c.id
      WHERE b.closed_at IS NULL AND l.archived_at IS NULL AND c.archived_at IS NULL
        AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
    ), reachable(id) AS (
      SELECT id FROM root_card
      UNION
      SELECT d.depends_on_card_id FROM reachable r JOIN card_dependencies d ON d.card_id=r.id
      JOIN scoped t ON t.id=d.depends_on_card_id JOIN root_card root ON t.project_environment_id IS NOT DISTINCT FROM root.project_environment_id
      WHERE d.kind <> 'informative'
    ), edges AS (
      SELECT jsonb_build_object('source',to_jsonb(s),'target',to_jsonb(t),'kind',d.kind,'captured_revision',d.captured_revision) AS edge
      FROM reachable r JOIN scoped s ON s.id=r.id JOIN card_dependencies d ON d.card_id=r.id
      JOIN scoped t ON t.id=d.depends_on_card_id ORDER BY s.id,t.id LIMIT 513
    )
    SELECT to_jsonb(root_card) AS root,NULL::jsonb AS edge FROM root_card
    UNION ALL SELECT NULL::jsonb,edge FROM edges`, [cardId, cardRevision, workspaceId]); }
  materials(materialIds:string[],actorId:string,projectId:string,workspaceId:string|null) { return this.db.query<Material>(`SELECT c.id,c.title,c.description,c.card_revision,l.board_id,b.project_environment_id,
      COALESCE(s.revision,0) AS dependency_revision,f.revision AS facet_revision,h.content_hash AS facet_hash,
      CASE WHEN h.content_hash IS NOT NULL THEN f.content END AS facet_content,
      run.observation AS last_run
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      LEFT JOIN card_dependency_sets s ON s.card_id=c.id
      LEFT JOIN card_facets f ON f.card_id=c.id AND f.facet='development'
      LEFT JOIN card_facet_revisions h ON h.card_id=f.card_id AND h.facet=f.facet AND h.revision=f.revision
        AND h.content=f.content AND h.origin=f.origin AND h.provenance=f.provenance
        AND h.content_hash=encode(sha256(convert_to(f.content::text,'UTF8')),'hex')
      LEFT JOIN LATERAL (
        SELECT jsonb_build_object('runId',r.id,'cardRevision',r.card_revision,'status',r.status,
          'finishedAt',r.finished_at,'manifestId',r.input->>'context_manifest_id',
          'resultHash',CASE WHEN r.output IS NOT NULL THEN encode(sha256(convert_to(r.output::text,'UTF8')),'hex') END) AS observation
        FROM card_runs r WHERE r.card_id=c.id AND r.user_id=$2 AND r.project_id=$3
          AND r.status IN ('success','failed','cancelled') ORDER BY r.finished_at DESC NULLS LAST,r.id LIMIT 1
      ) run ON true
      WHERE c.id=ANY($1::uuid[]) AND c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL
        AND b.workspace_id IS NOT DISTINCT FROM $4::uuid AND c.kind IN ('normal','template')
        AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`, [materialIds, actorId, projectId, workspaceId]); }
  card(cardId:string) { return this.db.one<CardRow>('SELECT id,card_revision FROM cards WHERE id=$1', [cardId]); }
  revision(cardId:string) { return this.db.one<SetRow>('SELECT revision FROM card_dependency_sets WHERE card_id=$1', [cardId]); }
  links(cardId:string) { return this.db.query<LinkRow>(`SELECT d.card_id,d.depends_on_card_id,d.kind,d.captured_revision,c.card_revision AS current_revision
      FROM card_dependencies d JOIN cards c ON c.id=d.depends_on_card_id WHERE d.card_id=$1 ORDER BY d.depends_on_card_id`, [cardId]); }
  scopedCards() { return this.db.query<ScopedCardRow>(`SELECT c.id,c.card_revision,l.board_id FROM cards c
      JOIN lists l ON l.id=c.list_id`); }
  edges() { return this.db.query<{ card_id: string; depends_on_card_id: string; kind: CardDependencyKind; captured_revision: number }>(
      'SELECT card_id,depends_on_card_id,kind,captured_revision FROM card_dependencies'); }
  history(cardId:string) { return this.db.query<HistoryRow>(`SELECT revision,card_revision,links,updated_by,created_at
      FROM card_dependency_history WHERE card_id=$1 ORDER BY revision DESC LIMIT 100`, [cardId]); }
  targets(cardId:string) { return this.db.query<{ depends_on_card_id: string }>('SELECT depends_on_card_id FROM card_dependencies WHERE card_id=$1', [cardId]); }
  successions(cardId:string) { return this.db.query<SuccessionRow>(`SELECT predecessor_id,successor_id,predecessor_revision,successor_revision,reason,created_at
      FROM card_successions WHERE predecessor_id=$1 OR successor_id=$1`, [cardId]); }
  title(otherId:string) { return this.db.one<{ title: string; card_revision: number }>('SELECT title,card_revision FROM cards WHERE id=$1', [otherId]); }
}

class PostgresLinkTransaction implements LinkTransaction {
  constructor(private client:PoolClient) {}
  async lockDependencies(){ await this.client.query("SELECT pg_advisory_xact_lock(hashtext('orbit-card-dependencies'))"); }
  async lockSuccessions(){ await this.client.query("SELECT pg_advisory_xact_lock(hashtext('orbit-card-succession'))"); }
  async lockPair(ids:string[]){
    return (await this.client.query<CardRow>('SELECT id,card_revision FROM cards WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[ids])).rows;
  }
  async lineage(predecessor:string,successor:string){
    // The unique endpoints make this a chain. UNION terminates even on a pre-existing cycle.
    return (await this.client.query<ChainRow>(`WITH RECURSIVE chain AS (
      SELECT predecessor_id,successor_id FROM card_successions WHERE predecessor_id=$2
      UNION
      SELECT s.predecessor_id,s.successor_id FROM card_successions s JOIN chain c ON s.predecessor_id=c.successor_id
    )
    SELECT predecessor_id,successor_id,reason FROM card_successions WHERE predecessor_id=$1 OR successor_id=$2
    UNION ALL SELECT predecessor_id,successor_id,NULL FROM (SELECT * FROM chain WHERE predecessor_id<>$1 LIMIT 100001) bounded`,[predecessor,successor])).rows;
  }
  async append(predecessorId:string,input:SuccessionInput,actor:string){
    await this.client.query(`INSERT INTO card_successions(predecessor_id,successor_id,predecessor_revision,successor_revision,reason,created_by)
          VALUES($1,$2,$3,$4,$5,$6)`, [predecessorId, input.successorCardId,
          input.expectedPredecessorRevision, input.expectedSuccessorRevision, input.reason, actor]);
  }
  async lockCard(id:string){return (await this.client.query<CardRow>('SELECT id,card_revision FROM cards WHERE id=$1 FOR UPDATE',[id])).rows[0];}
  async revision(id:string,lock=false){
    return (await this.client.query<SetRow>('SELECT revision FROM card_dependency_sets WHERE card_id=$1'+(lock?' FOR UPDATE':''),[id])).rows[0];
  }
  async direct(cardId:string){
    return (await this.client.query<Omit<LinkRow,'card_id'>>(
      `SELECT d.depends_on_card_id,d.kind,d.captured_revision,c.card_revision AS current_revision
       FROM card_dependencies d JOIN cards c ON c.id=d.depends_on_card_id WHERE d.card_id=$1 ORDER BY d.depends_on_card_id`, [cardId])).rows;
  }
  async recorded(id:string,revision:number){
    return (await this.client.query<Pick<HistoryRow,'links'>>('SELECT links FROM card_dependency_history WHERE card_id=$1 AND revision=$2',[id,revision])).rows[0]?.links;
  }
  async closure(cardId:string){
    return (await this.client.query<ExecutionDependencyRow>(`WITH RECURSIVE reachable(card_id) AS (
      SELECT $1::uuid
      UNION
      SELECT d.depends_on_card_id FROM reachable r JOIN card_dependencies d ON d.card_id=r.card_id
      WHERE d.kind <> 'informative'
    )
    SELECT d.card_id,d.depends_on_card_id,d.kind,d.captured_revision,c.card_revision AS current_revision
    FROM reachable r JOIN card_dependencies d ON d.card_id=r.card_id
    JOIN cards c ON c.id=d.depends_on_card_id WHERE d.kind <> 'informative'
    ORDER BY d.card_id,d.depends_on_card_id LIMIT 250001`, [cardId])).rows;
  }
  async current(ids:string[]){return (await this.client.query<CardRow>('SELECT id,card_revision FROM cards WHERE id=ANY($1::uuid[])',[ids])).rows;}
  async previous(id:string){return (await this.client.query<DirectLink>('SELECT depends_on_card_id,kind,captured_revision FROM card_dependencies WHERE card_id=$1',[id])).rows;}
  async cards(){return (await this.client.query<CardRow>('SELECT id,card_revision FROM cards')).rows;}
  async edges(){return (await this.client.query<StoredEdge>('SELECT card_id,depends_on_card_id,kind,captured_revision FROM card_dependencies')).rows;}
  async replace(id:string,actor:string,cardRevision:number,revision:number,edges:CardDependencyEdge[]){
    const links=JSON.stringify(edges.map(edge=>({cardId:edge.dependsOnCardId,kind:edge.kind,capturedRevision:edge.capturedRevision})));
    await this.client.query('INSERT INTO card_dependency_sets(card_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
    await this.client.query('DELETE FROM card_dependencies WHERE card_id=$1',[id]);
    if(edges.length)await this.client.query(`INSERT INTO card_dependencies(card_id,depends_on_card_id,kind,captured_revision)
      SELECT $1::uuid,"cardId",kind,"capturedRevision" FROM jsonb_to_recordset($2::jsonb)
        AS link("cardId" uuid,kind text,"capturedRevision" integer)`,[id,links]);
    await this.client.query('UPDATE card_dependency_sets SET revision=$2,updated_by=$3,updated_at=now() WHERE card_id=$1',[id,revision,actor]);
    await this.client.query(`INSERT INTO card_dependency_history(card_id,revision,card_revision,links,updated_by)
      VALUES($1,$2,$3,$4::jsonb,$5)`,[id,revision,cardRevision,links,actor]);
  }
}
