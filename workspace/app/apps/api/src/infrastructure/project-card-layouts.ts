import { PostgresLayoutStore } from './card-layouts';
import type { ImpactRow, ImpactWrite } from '../ports/card-layouts';
export class ProjectLayoutStore extends PostgresLayoutStore {
  environment(card: string) {
    return this.db.one<{ environment: string | null }>(
      'SELECT pe.name AS environment FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN project_environments pe ON pe.id=b.project_environment_id WHERE c.id=$1',
      [card],
    );
  }
  actor(user: string) {
    return this.db.one<{ email: string }>('SELECT email FROM users WHERE id=$1', [user]);
  }
  current(card: string) {
    return this.db.one(
      'SELECT impact_revision,component_ids,core_affected,core_version,plugin_ids,plugin_versions,plugin_metadata,classification_source,rationale,confidence,provenance,review_required,updated_at FROM card_change_impacts WHERE card_id=$1',
      [card],
    );
  }
  impacts(ids: unknown[]) {
    return this.db.query<ImpactRow>(
      'SELECT card_id,impact_revision,component_ids,core_affected,core_version,plugin_ids,plugin_versions,plugin_metadata,classification_source,rationale,confidence,provenance,review_required FROM card_change_impacts WHERE card_id=ANY($1::uuid[])',
      [ids],
    );
  }
  async write(v: ImpactWrite) {
    return (
      (
        await this.db.query(
          `INSERT INTO card_change_impacts(card_id,component_ids,core_affected,core_version,plugin_ids,plugin_versions,plugin_metadata,classification_source,rationale,confidence,updated_by,provenance,review_required) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,'manual',$8,NULL,$9,'{}'::jsonb,false) ON CONFLICT(card_id) DO UPDATE SET component_ids=EXCLUDED.component_ids,core_affected=EXCLUDED.core_affected,core_version=EXCLUDED.core_version,plugin_ids=EXCLUDED.plugin_ids,plugin_versions=EXCLUDED.plugin_versions,plugin_metadata=EXCLUDED.plugin_metadata,classification_source='manual',rationale=EXCLUDED.rationale,confidence=NULL,updated_by=EXCLUDED.updated_by,provenance='{}'::jsonb,review_required=false WHERE card_change_impacts.impact_revision=$10 RETURNING impact_revision`,
          [
            v.card,
            v.components,
            v.core,
            v.version,
            v.plugins,
            JSON.stringify(v.versions),
            JSON.stringify(v.metadata),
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
          `INSERT INTO card_change_impacts(card_id,component_ids,core_affected,core_version,plugin_ids,plugin_versions,plugin_metadata,classification_source,rationale,confidence,updated_by) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,'ai',$8,NULL,$9) ON CONFLICT(card_id) DO UPDATE SET component_ids=EXCLUDED.component_ids,core_affected=EXCLUDED.core_affected,core_version=EXCLUDED.core_version,plugin_ids=EXCLUDED.plugin_ids,plugin_versions=EXCLUDED.plugin_versions,plugin_metadata=EXCLUDED.plugin_metadata,rationale=EXCLUDED.rationale,updated_by=EXCLUDED.updated_by WHERE card_change_impacts.classification_source='ai' RETURNING card_id`,
          [
            v.card,
            v.components,
            v.core,
            v.version,
            v.plugins,
            JSON.stringify(v.versions),
            JSON.stringify(v.metadata),
            v.rationale,
            v.user,
          ],
        )
      ).length > 0
    );
  }
}
