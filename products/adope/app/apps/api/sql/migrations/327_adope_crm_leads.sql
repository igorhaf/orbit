CREATE TABLE IF NOT EXISTS crm_leads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name varchar(120) NOT NULL,
 email varchar(254) NOT NULL,
 city varchar(100) NOT NULL,
 subject varchar(40) NOT NULL CHECK(subject IN ('encontrar-doula','associacao','formacao','contato')),
 message varchar(2000) NOT NULL,
 consent boolean NOT NULL CHECK(consent),
 source varchar(80) NOT NULL,
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewed')),
 created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz,
 reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS crm_leads_source_status_created_idx ON crm_leads(source,status,created_at DESC);
