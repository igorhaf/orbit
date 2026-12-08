INSERT INTO card_type_settings(type_id,scope_key,enabled)
VALUES('business-management','*',true)
ON CONFLICT(type_id,scope_key) DO NOTHING;

UPDATE access_roles
SET permissions=ARRAY(SELECT DISTINCT unnest(permissions||ARRAY['cards.type.business-management.use']))
WHERE 'boards.write'=ANY(permissions);

UPDATE access_roles
SET permissions=ARRAY(SELECT DISTINCT unnest(permissions||ARRAY['cards.type.software-development.use']))
WHERE 'boards.write'=ANY(permissions);
