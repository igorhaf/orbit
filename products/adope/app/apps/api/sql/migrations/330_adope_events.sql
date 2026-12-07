CREATE TABLE IF NOT EXISTS adope_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title varchar(180) NOT NULL,
 category varchar(80) NOT NULL DEFAULT '',
 event_date date NOT NULL,
 event_time time,
 end_date date,
 end_time time,
 all_day boolean NOT NULL DEFAULT false,
 place varchar(300) NOT NULL DEFAULT '',
 display_status varchar(100) NOT NULL DEFAULT '',
 description text NOT NULL DEFAULT '',
 source_url text,
 publication_status varchar(16) NOT NULL DEFAULT 'draft' CHECK(publication_status IN ('draft','published','archived')),
 position integer NOT NULL DEFAULT 0 CHECK(position BETWEEN 0 AND 10000),
 created_by uuid REFERENCES users(id) ON DELETE SET NULL,
 updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(end_date IS NULL OR end_date>=event_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS adope_events_identity_idx
 ON adope_events(title,event_date,COALESCE(event_time,time '00:00'));
CREATE INDEX IF NOT EXISTS adope_events_public_schedule_idx
 ON adope_events(publication_status,event_date,event_time,position);

INSERT INTO plugin_settings(plugin_id,enabled) VALUES('adope-events',true)
ON CONFLICT(plugin_id) DO NOTHING;

-- Move the events already present in the initial CMS bundle into their
-- product-owned records. After this migration, this table is the public agenda's
-- source of truth and the stale JSON copy is not used by the homepage.
WITH source_events AS (
 SELECT item.value AS event,item.ordinality::integer AS position
 FROM cms_entries entry
 CROSS JOIN LATERAL jsonb_array_elements(
  COALESCE(entry.content::jsonb->'content'->'events','[]'::jsonb)
 ) WITH ORDINALITY AS item(value,ordinality)
 WHERE entry.slug='home' AND entry.kind='page'
), parsed AS (
 SELECT event,position,
  NULLIF(substring(event->>'date' FROM '^\s*([0-9]{1,2})'),'')::integer AS day,
  CASE upper(trim(split_part(event->>'date',' ',2)))
   WHEN 'JAN' THEN 1 WHEN 'FEV' THEN 2 WHEN 'FEB' THEN 2 WHEN 'MAR' THEN 3
   WHEN 'ABR' THEN 4 WHEN 'APR' THEN 4 WHEN 'MAI' THEN 5 WHEN 'MAY' THEN 5
   WHEN 'JUN' THEN 6 WHEN 'JUL' THEN 7 WHEN 'AGO' THEN 8 WHEN 'AUG' THEN 8
   WHEN 'SET' THEN 9 WHEN 'SEP' THEN 9 WHEN 'OUT' THEN 10 WHEN 'OCT' THEN 10
   WHEN 'NOV' THEN 11 WHEN 'DEZ' THEN 12 WHEN 'DEC' THEN 12
   ELSE NULL
  END AS month,
  NULLIF(event->>'year','')::integer AS year
 FROM source_events
)
INSERT INTO adope_events(title,category,event_date,all_day,place,display_status,description,source_url,publication_status,position)
SELECT left(COALESCE(event->>'title','Evento da Adope'),180),
 left(COALESCE(event->>'category',''),80),
 make_date(year,month,day),true,
 left(COALESCE(event->>'place',''),300),
 left(COALESCE(event->>'status',''),100),
 COALESCE(event->>'description',''),event->>'source','published',position
FROM parsed
WHERE year IS NOT NULL AND month IS NOT NULL AND day BETWEEN 1 AND 31
ON CONFLICT DO NOTHING;
