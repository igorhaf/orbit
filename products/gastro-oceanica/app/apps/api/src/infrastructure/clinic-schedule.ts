import type { Db } from '../db';
import type { Schedule } from '../domain/clinic-schedule';
import type { ClinicSchedulePort } from '../ports/clinic-schedule';
const busyStates = ['scheduled', 'confirmed', 'waiting'];
export class ClinicScheduleRepository implements ClinicSchedulePort {
  constructor(private db: Db) {}
  async workspace(workspaceId: string) {
    return Boolean(await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND archived_at IS NULL', [workspaceId]));
  }
  patient(workspaceId: string, patientId: string) {
    return this.db.one<{ id: string }>(
      `
      SELECT id FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='patient' AND state='active' AND id=$2 LIMIT 1`,
      [workspaceId, patientId],
    );
  }
  professionals(workspaceId: string, professionalId: string) {
    return this.db.query<{ id: string; payload: Record<string, unknown> }>(
      `
      SELECT id,payload FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='professional' AND state='active' AND id=$2 LIMIT 2`,
      [workspaceId, professionalId],
    );
  }
  schedules(workspaceId: string, professionalId: string) {
    return this.db.query<{ payload: Schedule }>(
      `
      SELECT payload FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='professional_schedule' AND state='active'
        AND payload->>'professional_id'=$2 LIMIT 2`,
      [workspaceId, professionalId],
    );
  }
  service(workspaceId: string, selectedService: string) {
    return this.db.one<{ payload: Record<string, unknown> }>(
      `
        SELECT payload FROM extension_records
        WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='service_catalog' AND state='active' AND id=$2 LIMIT 1`,
      [workspaceId, selectedService],
    );
  }
  invalidBusy(workspaceId: string, professionalId: string) {
    return this.db.one<{ id: string }>(
      `
      SELECT id FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='appointment' AND state=ANY($2::text[])
        AND payload->>'professional_id'=$3
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at','timestamp with time zone')
          AND pg_input_is_valid(payload->>'ends_at','timestamp with time zone')
          THEN (payload->>'ends_at')::timestamptz <= (payload->>'starts_at')::timestamptz ELSE true END
      UNION ALL
      SELECT id FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='schedule_block' AND state='active'
        AND payload->>'professional_id'=$3
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at','timestamp with time zone')
          AND pg_input_is_valid(payload->>'ends_at','timestamp with time zone')
          THEN (payload->>'ends_at')::timestamptz <= (payload->>'starts_at')::timestamptz ELSE true END
      LIMIT 1`,
      [workspaceId, busyStates, professionalId],
    );
  }
  busy(workspaceId: string, professionalId: string, now: Date, until: Date) {
    return this.db.query<{ starts_at: string; ends_at: string }>(
      `
      SELECT payload->>'starts_at' AS starts_at,payload->>'ends_at' AS ends_at
      FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='appointment' AND state=ANY($2::text[])
        AND payload->>'professional_id'=$3
        AND CASE WHEN pg_input_is_valid(payload->>'ends_at','timestamp with time zone') THEN (payload->>'ends_at')::timestamptz > $4::timestamptz ELSE false END
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at','timestamp with time zone') THEN (payload->>'starts_at')::timestamptz < $5::timestamptz ELSE false END
      UNION ALL
      SELECT payload->>'starts_at' AS starts_at,payload->>'ends_at' AS ends_at
      FROM extension_records
      WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='schedule_block' AND state='active'
        AND payload->>'professional_id'=$3
        AND CASE WHEN pg_input_is_valid(payload->>'ends_at','timestamp with time zone') THEN (payload->>'ends_at')::timestamptz > $4::timestamptz ELSE false END
        AND CASE WHEN pg_input_is_valid(payload->>'starts_at','timestamp with time zone') THEN (payload->>'starts_at')::timestamptz < $5::timestamptz ELSE false END
      LIMIT 5001`,
      [workspaceId, busyStates, professionalId, now.toISOString(), until.toISOString()],
    );
  }
}
