import type { DatabasePort } from '../database-port';
import type { LayoutStore, StoredLayout, ImpactWrite, ImpactRow } from '../ports/card-layouts';
import { readCardFacets, writeCardFacet } from '../plugins/card-facet-store';
export class PostgresLayoutStore implements LayoutStore {
  constructor(protected readonly db: DatabasePort) {}
  facets(card: string) {
    return readCardFacets(this.db, card);
  }
  setFacet(card: string, user: string, facet: string, body: Record<string, unknown>) {
    return writeCardFacet(this.db, card, user, facet, body);
  }
  vault(card: string) {
    return this.db.one('SELECT card_id FROM vault_items WHERE card_id=$1', [card]);
  }
  layout(card: string) {
    return this.db.one<StoredLayout>('SELECT plugin_ids,data,card_type_id FROM card_plugin_layouts WHERE card_id=$1', [
      card,
    ]);
  }
  active(card: string) {
    return this.db.one(
      "SELECT 1 FROM card_ai_runs WHERE card_id=$1 AND status IN('queued','running','waiting_answer') UNION ALL SELECT 1 FROM card_runs WHERE card_id=$1 AND status IN('queued','running') UNION ALL SELECT 1 FROM card_ai_comment_jobs WHERE card_id=$1 AND status IN('queued','running') LIMIT 1",
      [card],
    );
  }
  update(card: string, plugin: string, body: Record<string, unknown>) {
    return this.db.query(
      "UPDATE card_plugin_layouts SET data=jsonb_set(data,ARRAY[$2]::text[],COALESCE(data->$2,'{}'::jsonb)||$3::jsonb,true),updated_at=now() WHERE card_id=$1",
      [card, plugin, JSON.stringify(body)],
    );
  }
  type(card: string) {
    return this.db.one<{ card_type_id: string | null }>(
      'SELECT card_type_id FROM card_plugin_layouts WHERE card_id=$1',
      [card],
    );
  }
  select(card: string, ids: string[]) {
    return this.db.query(
      'INSERT INTO card_plugin_layouts(card_id,plugin_ids) VALUES($1,$2) ON CONFLICT(card_id) DO UPDATE SET plugin_ids=$2,updated_at=now()',
      [card, ids],
    );
  }
  history(card: string) {
    return this.db.query(
      'SELECT revision,snapshot,content_hash,created_at FROM card_change_impact_revisions WHERE card_id=$1 ORDER BY revision DESC LIMIT 30',
      [card],
    );
  }
  layouts(ids: unknown[]) {
    return this.db.query<StoredLayout & { card_id: string }>(
      'SELECT card_id,plugin_ids,card_type_id,data FROM card_plugin_layouts WHERE card_id=ANY($1::uuid[])',
      [ids],
    );
  }
  current(card: string) {
    return this.db.one(
      'SELECT impact_revision,component_ids,core_affected,core_version,plugin_ids,plugin_versions,classification_source,rationale,confidence,updated_at FROM card_change_impacts WHERE card_id=$1',
      [card],
    );
  }
  impacts(ids: unknown[]) {
    return this.db.query<ImpactRow>(
      'SELECT card_id,impact_revision,component_ids,core_affected,core_version,plugin_ids,plugin_versions,classification_source,rationale,confidence FROM card_change_impacts WHERE card_id=ANY($1::uuid[])',
      [ids],
    );
  }
  async write(v: ImpactWrite) {
    return (
      (
        await this.db.query(
          `INSERT INTO card_change_impacts(card_id,component_ids,core_affected,core_version,plugin_ids,plugin_versions,classification_source,rationale,confidence,updated_by) VALUES($1,$2,$3,$4,$5,$6::jsonb,'manual',$7,NULL,$8) ON CONFLICT(card_id) DO UPDATE SET component_ids=EXCLUDED.component_ids,core_affected=EXCLUDED.core_affected,core_version=EXCLUDED.core_version,plugin_ids=EXCLUDED.plugin_ids,plugin_versions=EXCLUDED.plugin_versions,classification_source='manual',rationale=EXCLUDED.rationale,confidence=NULL,updated_by=EXCLUDED.updated_by WHERE card_change_impacts.impact_revision=$9 RETURNING impact_revision`,
          [
            v.card,
            v.components,
            v.core,
            v.version,
            v.plugins,
            JSON.stringify(v.versions),
            v.rationale,
            v.user,
            v.expected,
          ],
        )
      ).length > 0
    );
  }
  async suggest(v: ImpactWrite) {
    return (
      (
        await this.db.query(
          `INSERT INTO card_change_impacts(card_id,component_ids,core_affected,core_version,plugin_ids,plugin_versions,classification_source,rationale,confidence,updated_by) VALUES($1,$2,$3,$4,$5,$6::jsonb,'ai',$7,NULL,$8) ON CONFLICT(card_id) DO UPDATE SET component_ids=EXCLUDED.component_ids,core_affected=EXCLUDED.core_affected,core_version=EXCLUDED.core_version,plugin_ids=EXCLUDED.plugin_ids,plugin_versions=EXCLUDED.plugin_versions,rationale=EXCLUDED.rationale,updated_by=EXCLUDED.updated_by WHERE card_change_impacts.classification_source='ai' RETURNING card_id`,
          [v.card, v.components, v.core, v.version, v.plugins, JSON.stringify(v.versions), v.rationale, v.user],
        )
      ).length > 0
    );
  }
}
