UPDATE instance_branding
SET app_name = CASE app_name
  WHEN 'Orbit' THEN 'Orbita'
  WHEN 'Orbit Forge' THEN 'Orbita Forge'
END
WHERE app_name IN ('Orbit', 'Orbit Forge');

ALTER TABLE instance_branding
  ALTER COLUMN app_name SET DEFAULT 'Orbita';
