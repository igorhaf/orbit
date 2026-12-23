import type { Db } from '../db';
import { resolveVaultReference } from '../credential-store';
import type { VoiceStore, Configuration, VoiceResponse } from '../ports/voice-store';

export class PostgresVoiceStore implements VoiceStore {
  constructor(private readonly db: Db) {}
  resolveSkill(reference: string, owner: string) {
    return resolveVaultReference(this.db, reference, owner);
  }
  configuration() {
    return this.db.one<{ owner_id: string; configuration: Configuration }>(
      'SELECT owner_id,configuration FROM alexa_orbit_configuration WHERE id=1',
    );
  }
  saveConfiguration(owner: string, value: Configuration) {
    return this.db.one<{ owner_id: string }>(
      'INSERT INTO alexa_orbit_configuration(id,owner_id,configuration) VALUES(1,$1,$2::jsonb) ON CONFLICT(id) DO UPDATE SET configuration=excluded.configuration,updated_at=now() WHERE alexa_orbit_configuration.owner_id=excluded.owner_id RETURNING owner_id',
      [owner, JSON.stringify(value)],
    );
  }
  destination(columnId: string, boardId: string, owner: string) {
    return this.db.one<Record<string, unknown>>(
      'SELECT l.id FROM lists l JOIN boards b ON b.id=l.board_id JOIN board_members m ON m.board_id=b.id WHERE l.id=$1 AND l.board_id=$2 AND m.user_id=$3 AND l.archived_at IS NULL AND b.closed_at IS NULL',
      [columnId, boardId, owner],
    );
  }
  calendar(id: string, owner: string) {
    return this.db.one<{
      provider_id: string;
      time_zone: string | null;
      capabilities: { create?: boolean };
      connection_enabled: boolean | null;
    }>(
      'SELECT s.provider_id,s.time_zone,s.capabilities,c.enabled AS connection_enabled FROM calendar_sources s LEFT JOIN integration_connections c ON c.id=s.connection_id WHERE s.id=$1 AND s.owner_id=$2',
      [id, owner],
    );
  }
  countJobs(owner: string) {
    return this.db.one<{ n: string }>(
      "SELECT count(*) AS n FROM alexa_orbit_requests WHERE owner_id=$1 AND state='processing'",
      [owner],
    );
  }
  boards(owner: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT b.id,b.title FROM boards b JOIN board_members m ON m.board_id=b.id WHERE m.user_id=$1 AND b.closed_at IS NULL ORDER BY b.title',
      [owner],
    );
  }
  columns(owner: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT l.id,l.board_id,l.title FROM lists l JOIN boards b ON b.id=l.board_id JOIN board_members m ON m.board_id=b.id WHERE m.user_id=$1 AND b.closed_at IS NULL AND l.archived_at IS NULL ORDER BY l.position',
      [owner],
    );
  }
  claimRequest(skill: string, request: string, owner: string, hash: string) {
    return this.db.one<Record<string, unknown>>(
      "INSERT INTO alexa_orbit_requests(skill_id,request_id,owner_id,request_hash,state) VALUES($1,$2,$3,$4,'processing') ON CONFLICT DO NOTHING RETURNING request_id",
      [skill, request, owner, hash],
    );
  }
  getRequest(skill: string, request: string) {
    return this.db.one<{ owner_id: string; request_hash: string; response: VoiceResponse | null }>(
      'SELECT owner_id,request_hash,response FROM alexa_orbit_requests WHERE skill_id=$1 AND request_id=$2',
      [skill, request],
    );
  }
  completeRequest(skill: string, request: string, state: string, value: VoiceResponse) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE alexa_orbit_requests SET state=$3,response=$4::jsonb WHERE skill_id=$1 AND request_id=$2',
      [skill, request, state, JSON.stringify(value)],
    );
  }
  recentJobs(owner: string) {
    return this.db.query<{ id: string; state: string; created_at: Date; encrypted_result: string | null }>(
      'SELECT id,state,created_at,encrypted_result FROM alexa_orbit_ai_jobs WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 10',
      [owner],
    );
  }
  preferences(owner: string) {
    return this.db.one<{ ai_default_model: string | null; ai_default_effort: string | null }>(
      'SELECT ai_default_model,ai_default_effort FROM users WHERE id=$1',
      [owner],
    );
  }
  countPending(owner: string) {
    return this.db.one<{ n: string }>(
      "SELECT count(*) AS n FROM alexa_orbit_ai_jobs WHERE owner_id=$1 AND state IN ('queued','interpreting','executing')",
      [owner],
    );
  }
  previousJob(id: string, owner: string, skill: string, speaker: string) {
    return this.db.one<{ state: string; encrypted_input: string; encrypted_result: string | null }>(
      'SELECT state,encrypted_input,encrypted_result FROM alexa_orbit_ai_jobs WHERE id=$1 AND owner_id=$2 AND skill_id=$3 AND speaker_hash=$4',
      [id, owner, skill, speaker],
    );
  }
  queue(id: string, owner: string, skill: string, request: string, speaker: string, ciphertext: string) {
    return this.db.query<Record<string, unknown>>(
      "INSERT INTO alexa_orbit_ai_jobs(id,owner_id,skill_id,request_id,speaker_hash,encrypted_input,state) VALUES($1,$2,$3,$4,$5,$6,'queued') ON CONFLICT(skill_id,request_id) DO NOTHING",
      [id, owner, skill, request, speaker, ciphertext],
    );
  }
  pollJob(id: string, owner: string, skill: string, speaker: string) {
    return this.db.one<{ id: string; state: string; encrypted_result: string | null; updated_at: Date }>(
      'SELECT id,state,encrypted_result,updated_at FROM alexa_orbit_ai_jobs WHERE id=$1 AND owner_id=$2 AND skill_id=$3 AND speaker_hash=$4',
      [id, owner, skill, speaker],
    );
  }
  latestJob(owner: string, skill: string, speaker: string) {
    return this.db.one<{ id: string; state: string; encrypted_result: string | null; updated_at: Date }>(
      'SELECT id,state,encrypted_result,updated_at FROM alexa_orbit_ai_jobs WHERE owner_id=$1 AND skill_id=$2 AND speaker_hash=$3 ORDER BY created_at DESC LIMIT 1',
      [owner, skill, speaker],
    );
  }
  claimJob(id: string | null) {
    return this.db.one<{ id: string; owner_id: string; skill_id: string; encrypted_input: string; created_at: Date }>(
      "UPDATE alexa_orbit_ai_jobs SET state='interpreting',updated_at=now() WHERE id=(SELECT id FROM alexa_orbit_ai_jobs WHERE state='queued' AND ($1::uuid IS NULL OR id=$1) ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) AND state='queued' RETURNING id,owner_id,skill_id,encrypted_input,created_at",
      [id],
    );
  }
  projects(boardIds: string[], owner: string) {
    return this.db.query<{ ai_default_project_id: string | null }>(
      'SELECT DISTINCT b.ai_default_project_id FROM boards b JOIN board_members m ON m.board_id=b.id WHERE b.id=ANY($1::uuid[]) AND m.user_id=$2',
      [boardIds, owner],
    );
  }
  executing(id: string) {
    return this.db.query<Record<string, unknown>>(
      "UPDATE alexa_orbit_ai_jobs SET state='executing',updated_at=now() WHERE id=$1",
      [id],
    );
  }
  finishJob(id: string, state: string, ciphertext: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE alexa_orbit_ai_jobs SET state=$2,encrypted_result=$3,updated_at=now() WHERE id=$1',
      [id, state, ciphertext],
    );
  }
}
