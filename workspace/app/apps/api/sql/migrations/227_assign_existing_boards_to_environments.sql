-- Preserve existing product boards and attach them to their owning environments.
UPDATE boards
SET project_environment_id='adope'
WHERE id='e68761fd-6cfb-4e47-932a-6da694ecbc0a'
  AND NOT is_inbox AND NOT is_collection;

UPDATE boards
SET project_environment_id='safdoulas'
WHERE id='a3aa9dca-000a-4f68-ad0b-aded892474a9'
  AND NOT is_inbox AND NOT is_collection;

-- The archived legacy Orbit board contains platform work; preserve it under Forge.
UPDATE boards
SET project_environment_id='orbit-dev'
WHERE id='f4b95709-9f83-428a-9fda-7ddfedf189f8'
  AND NOT is_inbox AND NOT is_collection;
