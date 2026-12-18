ALTER TABLE card_facets DROP CONSTRAINT card_facets_origin_check;
ALTER TABLE card_facets ADD CONSTRAINT card_facets_origin_check CHECK (origin IN ('manual', 'migration', 'reconciliation', 'forge-reconciliation'));
ALTER TABLE card_facet_revisions DROP CONSTRAINT card_facet_revisions_origin_check;
ALTER TABLE card_facet_revisions ADD CONSTRAINT card_facet_revisions_origin_check CHECK (origin IN ('manual', 'migration', 'reconciliation', 'forge-reconciliation'));
