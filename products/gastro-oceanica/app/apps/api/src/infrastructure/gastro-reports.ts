import type { Db } from '../db';
import type { Period, ReportStore } from '../ports/gastro-reports';
export class ReportRepository implements ReportStore {
  constructor(private readonly db: Db) {}
  async active(workspaceId: string) {
    return Boolean(await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND archived_at IS NULL', [workspaceId]));
  }
  patients(workspaceId: string, maximumPatients: number) {
    return this.db.query<{ id: string }>(
      `
      SELECT id FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='patient'
      ORDER BY id LIMIT $2`,
      [workspaceId, maximumPatients + 1],
    );
  }
  indicated(workspaceId: string, period: Period, maximumPatients: number) {
    return this.db.query<{ id: string; registered_on: string }>(
      `
      SELECT id,to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD') AS registered_on
      FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='patient'
        AND created_at >= $2::timestamptz AND created_at < $3::timestamptz
      ORDER BY created_at DESC,id
      LIMIT $4`,
      [workspaceId, period.start, period.until, maximumPatients + 1],
    );
  }
  coverage(workspaceId: string, patientIds: string[]) {
    return this.db.query<{ id: string; patient_id: string }>(
      `
        SELECT id,payload->>'patient_id' AS patient_id
        FROM extension_records
        WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='patient_coverage' AND state='active'
          AND payload->>'patient_id'=ANY($2::text[])
        ORDER BY updated_at DESC,id
        LIMIT 2001`,
      [workspaceId, patientIds],
    );
  }
  agenda(workspaceId: string, range: Period, selectedProfessional: string | null, maximumScanned: number) {
    return this.db.query<{ id: string; state: string; appointment_at: string }>(
      `
      SELECT id, state,
        CASE WHEN pg_input_is_valid(payload->>'starts_at', 'timestamp with time zone')
          THEN (payload->>'starts_at')::timestamptz ELSE NULL END::text AS appointment_at
      FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='appointment'
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at', 'timestamp with time zone')
          THEN (payload->>'starts_at')::timestamptz ELSE NULL END >= $2::timestamptz
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at', 'timestamp with time zone')
          THEN (payload->>'starts_at')::timestamptz ELSE NULL END < $3::timestamptz
        AND ($4::uuid IS NULL OR payload->>'professional_id'=$4::text)
      LIMIT $5`,
      [workspaceId, range.start, range.until, selectedProfessional, maximumScanned + 1],
    );
  }
  professionals(workspaceId: string) {
    return this.db.query<{ id: string }>(
      `
      SELECT id FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='professional' AND state='active'
      ORDER BY title, id LIMIT 501`,
      [workspaceId],
    );
  }
  appointments(workspaceId: string, period: Period, appointmentState: string, maximumScanned: number) {
    return this.db.query<{ id: string; appointment_at: string }>(
      `
      SELECT id,
        CASE WHEN pg_input_is_valid(payload->>'starts_at', 'timestamp with time zone')
          THEN (payload->>'starts_at')::timestamptz ELSE NULL END::text AS appointment_at
      FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='appointment' AND state=$4
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at', 'timestamp with time zone')
          THEN (payload->>'starts_at')::timestamptz ELSE NULL END >= $2::timestamptz
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at', 'timestamp with time zone')
          THEN (payload->>'starts_at')::timestamptz ELSE NULL END < $3::timestamptz
      LIMIT $5`,
      [workspaceId, period.start, period.until, appointmentState, maximumScanned + 1],
    );
  }
}
