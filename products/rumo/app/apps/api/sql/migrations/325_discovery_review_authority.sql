-- Versioned governance, evidence assessments and explicit publication for Discovery Review.
-- Existing candidate versions and decision history remain immutable.
ALTER TABLE discovery_editorial_policy_events
 DROP CONSTRAINT discovery_editorial_policy_events_action_check,
 ADD CONSTRAINT discovery_editorial_policy_events_action_check
 CHECK(action IN ('content_validated','approved','activated','revoked'));

CREATE OR REPLACE FUNCTION orbit_editorial_policy_event_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n bigint; last_action text; p jsonb; candidate jsonb; discovery uuid;
BEGIN
 SELECT discovery_id INTO STRICT discovery FROM discovery_editorial_policy_versions
 WHERE source_id=NEW.source_id AND policy_id=NEW.policy_id AND version=NEW.version;
 -- All authority mutations and reviews share the discovery lock, followed by the version row.
 PERFORM pg_advisory_xact_lock(hashtextextended('discovery-review:'||discovery::text,0));
 SELECT record INTO STRICT candidate FROM discovery_editorial_policy_versions
 WHERE source_id=NEW.source_id AND policy_id=NEW.policy_id AND version=NEW.version FOR UPDATE;
 p=candidate->'policy';
 SELECT revision,action INTO n,last_action FROM discovery_editorial_policy_events
 WHERE source_id=NEW.source_id AND policy_id=NEW.policy_id AND version=NEW.version ORDER BY revision DESC LIMIT 1;
 IF NEW.revision<>COALESCE(n,0)+1 OR last_action='revoked'
 OR (NEW.action='content_validated' AND last_action IS NOT NULL)
 OR (NEW.action='approved' AND last_action IS DISTINCT FROM 'content_validated')
 OR (NEW.action='activated' AND last_action IS DISTINCT FROM 'approved')
 THEN RAISE EXCEPTION 'editorial policy governance conflict' USING ERRCODE='23514'; END IF;
 IF NEW.action='content_validated' THEN
  IF NOT(p ?& ARRAY['schemaVersion','minimumReviewRevision','requiredEvidenceCompatibility','allowIneligibleApproval'])
   OR p-ARRAY['schemaVersion','minimumReviewRevision','requiredEvidenceCompatibility','allowIneligibleApproval']<>'{}'::jsonb
   OR p->>'schemaVersion' IS DISTINCT FROM '1' OR jsonb_typeof(p->'minimumReviewRevision') IS DISTINCT FROM 'number'
   OR COALESCE(p->>'minimumReviewRevision','')!~'^[1-9][0-9]*$' OR (p->>'minimumReviewRevision')::numeric>9007199254740991
   OR jsonb_typeof(p->'allowIneligibleApproval') IS DISTINCT FROM 'boolean'
   OR jsonb_typeof(p->'requiredEvidenceCompatibility') IS DISTINCT FROM 'array' OR jsonb_array_length(p->'requiredEvidenceCompatibility')=0
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(p->'requiredEvidenceCompatibility') x WHERE jsonb_typeof(x)<>'string' OR x#>>'{}' NOT IN ('unassessed','compatible','partially_compatible','incompatible','unavailable'))
  THEN RAISE EXCEPTION 'editorial policy content invalid' USING ERRCODE='23514'; END IF;
 END IF;
 IF NEW.action='activated' AND (
   clock_timestamp() < (candidate->>'validFrom')::timestamptz OR clock_timestamp() >= (candidate->>'validUntil')::timestamptz
   OR EXISTS(
     SELECT 1 FROM discovery_editorial_policy_versions v
     JOIN LATERAL (SELECT action FROM discovery_editorial_policy_events e WHERE
       e.source_id=v.source_id AND e.policy_id=v.policy_id AND e.version=v.version ORDER BY revision DESC LIMIT 1) latest ON true
     WHERE v.discovery_id=discovery AND latest.action='activated'
       AND clock_timestamp() >= (v.record->>'validFrom')::timestamptz
       AND clock_timestamp() < (v.record->>'validUntil')::timestamptz
   )
 ) THEN RAISE EXCEPTION 'editorial policy activation conflict' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;

CREATE TABLE discovery_editorial_evidence_assessments (
 id uuid PRIMARY KEY,
 discovery_id uuid NOT NULL REFERENCES discovery_journal_entries(id) ON DELETE RESTRICT,
 revision bigint NOT NULL CHECK(revision>0),
 content_hash text NOT NULL CHECK(content_hash~'^[0-9a-f]{64}$'),
 record jsonb NOT NULL CHECK(jsonb_typeof(record)='object'),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(discovery_id,revision)
);
CREATE FUNCTION orbit_editorial_evidence_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE capture discovery_journal_captures%ROWTYPE; last_revision bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('discovery-review:'||NEW.discovery_id::text,0));
 SELECT c.* INTO STRICT capture FROM discovery_journal_entries e JOIN discovery_journal_captures c ON c.id=e.capture_id WHERE e.id=NEW.discovery_id;
 SELECT COALESCE(max(revision),0) INTO last_revision FROM discovery_editorial_evidence_assessments WHERE discovery_id=NEW.discovery_id;
 IF NEW.revision<>last_revision+1
 OR NEW.record->>'schemaVersion' IS DISTINCT FROM '1'
 OR NEW.record->'reference' IS DISTINCT FROM jsonb_build_object('sourceId','orbit-editorial-evidence-store/1','id',NEW.id,'version',NEW.revision::text,'hash',NEW.content_hash)
 OR NEW.record->'scope' IS DISTINCT FROM jsonb_build_object('discoveryId',NEW.discovery_id,'queue',capture.queue,'runtimeId',capture.runtime_id,'projectId',capture.project_id)
 OR NEW.content_hash IS DISTINCT FROM encode(sha256(convert_to(orbit_discovery_canonical(NEW.record-'reference'),'UTF8')),'hex')
 OR COALESCE(NEW.record->>'proofHash','')!~'^[a-f0-9]{64}$'
 OR COALESCE(NEW.record->>'presence','') NOT IN ('present','missing','unknown')
 OR COALESCE(NEW.record->>'compatibility','') NOT IN ('unassessed','compatible','partially_compatible','incompatible','unavailable')
 OR (NEW.record->>'presence'<>'present' AND NEW.record->>'compatibility' NOT IN ('unassessed','unavailable'))
 OR COALESCE(NEW.record->>'verifiedAt','')!~'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$'
 OR COALESCE(NEW.record->>'validUntil','')!~'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$'
 OR (NEW.record->>'verifiedAt')::timestamptz >= (NEW.record->>'validUntil')::timestamptz
 THEN RAISE EXCEPTION 'editorial evidence assessment invalid' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER editorial_evidence_insert_guard BEFORE INSERT ON discovery_editorial_evidence_assessments FOR EACH ROW EXECUTE FUNCTION orbit_editorial_evidence_guard();
CREATE TRIGGER editorial_evidence_immutable BEFORE UPDATE OR DELETE ON discovery_editorial_evidence_assessments FOR EACH ROW EXECUTE FUNCTION orbit_context_evidence_immutable();
CREATE TRIGGER editorial_evidence_no_truncate BEFORE TRUNCATE ON discovery_editorial_evidence_assessments FOR EACH STATEMENT EXECUTE FUNCTION orbit_context_evidence_immutable();

CREATE TABLE discovery_review_publications (
 discovery_id uuid NOT NULL,
 review_revision bigint NOT NULL,
 content_hash text NOT NULL CHECK(content_hash~'^[a-f0-9]{64}$'),
 record jsonb NOT NULL CHECK(jsonb_typeof(record)='object'),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(discovery_id,review_revision),
 FOREIGN KEY(discovery_id,review_revision) REFERENCES discovery_review_decisions(discovery_id,review_revision) ON DELETE RESTRICT
);
CREATE FUNCTION orbit_discovery_publication_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE decision discovery_review_decisions%ROWTYPE; entry discovery_journal_entries%ROWTYPE; capture discovery_journal_captures%ROWTYPE;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('discovery-review:'||NEW.discovery_id::text,0));
 SELECT * INTO STRICT decision FROM discovery_review_decisions WHERE discovery_id=NEW.discovery_id ORDER BY review_revision DESC LIMIT 1;
 SELECT * INTO STRICT entry FROM discovery_journal_entries WHERE id=NEW.discovery_id;
 SELECT * INTO STRICT capture FROM discovery_journal_captures WHERE id=entry.capture_id;
 IF decision.state<>'approved' OR decision.review_revision<>NEW.review_revision OR decision.evidence_compatibility<>'compatible'
 OR decision.policy->>'allowIneligibleApproval' IS DISTINCT FROM 'false'
 OR decision.policy->'editorialProvenance' IS NULL
 OR NEW.record->>'schemaVersion' IS DISTINCT FROM '1'
 OR NEW.record->>'discoveryId' IS DISTINCT FROM NEW.discovery_id::text
 OR NEW.record->>'reviewRevision' IS DISTINCT FROM NEW.review_revision::text
 OR NEW.record->>'decisionHash' IS DISTINCT FROM decision.request_hash
 OR NEW.record->>'proposalHash' IS DISTINCT FROM entry.proposal_hash
 OR NEW.record->>'statement' IS DISTINCT FROM entry.proposal->>'statement'
 OR NEW.record->>'category' IS DISTINCT FROM entry.category
 OR NEW.record->>'runtimeId' IS DISTINCT FROM capture.runtime_id
 OR NEW.record->>'projectId' IS DISTINCT FROM capture.project_id::text
 OR NEW.record->>'cardId' IS DISTINCT FROM capture.card_id::text
 OR NEW.record->>'cardRevision' IS DISTINCT FROM capture.card_revision::text
 OR NEW.record->>'runId' IS DISTINCT FROM capture.run_id::text
 OR NEW.record->>'queue' IS DISTINCT FROM capture.queue
 OR NEW.record->>'workspaceId' IS DISTINCT FROM capture.workspace_id::text
 OR NEW.record->>'actorId' IS DISTINCT FROM capture.actor_id::text
 OR NEW.record->>'manifestId' IS DISTINCT FROM capture.manifest_id::text
 OR NEW.record->>'turn' IS DISTINCT FROM capture.turn::text
 OR COALESCE(NEW.record->>'publishedBy','')=''
 OR octet_length(NEW.record->>'publishedBy')>160
 OR COALESCE(NEW.record->>'publishedAt','')!~'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$'
 OR NEW.record->>'artifactHash' IS DISTINCT FROM capture.submission->>'artifactHash'
 OR NEW.record->'policyReference' IS DISTINCT FROM decision.policy#>'{editorialProvenance,policy,reference}'
 OR NEW.record->'evidenceReference' IS DISTINCT FROM decision.policy#>'{editorialProvenance,evidence,reference}'
 OR NEW.content_hash IS DISTINCT FROM encode(sha256(convert_to(orbit_discovery_canonical(NEW.record),'UTF8')),'hex')
 THEN RAISE EXCEPTION 'discovery publication invalid' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER discovery_publication_insert_guard BEFORE INSERT ON discovery_review_publications FOR EACH ROW EXECUTE FUNCTION orbit_discovery_publication_guard();
CREATE TRIGGER discovery_publication_immutable BEFORE UPDATE OR DELETE ON discovery_review_publications FOR EACH ROW EXECUTE FUNCTION orbit_context_evidence_immutable();
CREATE TRIGGER discovery_publication_no_truncate BEFORE TRUNCATE ON discovery_review_publications FOR EACH STATEMENT EXECUTE FUNCTION orbit_context_evidence_immutable();
COMMENT ON TABLE discovery_review_publications IS 'Explicit immutable publication receipts. Current eligibility requires host reauthorization and active policy/evidence revalidation.';
