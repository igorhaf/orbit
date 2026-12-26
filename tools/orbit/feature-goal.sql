-- DEV candidate for the Cards host. The demand remains in cards/card_revisions.
CREATE TABLE orbit_ucs.feature_goal (
  scope jsonb NOT NULL,
  feature text NOT NULL CHECK(feature ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  id uuid NOT NULL UNIQUE,
  PRIMARY KEY(scope,feature)
);
CREATE TABLE orbit_ucs.feature_member (
  goal uuid NOT NULL REFERENCES orbit_ucs.feature_goal(id),
  card uuid NOT NULL REFERENCES cards(id),
  PRIMARY KEY(goal,card), UNIQUE(card)
);
CREATE TABLE orbit_ucs.feature_version (
  goal uuid NOT NULL REFERENCES orbit_ucs.feature_goal(id),
  version integer NOT NULL CHECK(version > 0),
  proposal text NOT NULL CHECK(proposal ~ '^[a-f0-9]{64}$'),
  manifest jsonb NOT NULL,
  reviewer text NOT NULL,
  at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(goal,version)
);
CREATE INDEX feature_dependent ON orbit_ucs.feature_version USING gin ((manifest->'watched') jsonb_path_ops);
CREATE TABLE orbit_ucs.feature_progress (
  goal uuid NOT NULL, version integer NOT NULL, seq integer NOT NULL CHECK(seq>0),
  actor text NOT NULL,
  body jsonb NOT NULL,
  fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
  PRIMARY KEY(goal,version,seq),
  FOREIGN KEY(goal,version) REFERENCES orbit_ucs.feature_version(goal,version)
);
CREATE TABLE orbit_ucs.feature_review (
  scope jsonb NOT NULL,request text NOT NULL CHECK(request ~ '^[a-f0-9]{64}$'),
  subject uuid NOT NULL REFERENCES cards(id),
  revision integer NOT NULL,review jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(scope,request)
);
DO $$ DECLARE part text; BEGIN
  FOREACH part IN ARRAY ARRAY['feature_goal','feature_member','feature_version','feature_progress','feature_review'] LOOP
    EXECUTE format('CREATE TRIGGER immutable_feature BEFORE UPDATE OR DELETE ON orbit_ucs.%I FOR EACH ROW EXECUTE FUNCTION orbit_ucs.immutable_source()',part);
    EXECUTE format('REVOKE ALL ON orbit_ucs.%I FROM PUBLIC',part);
  END LOOP;
END $$;
