CREATE TABLE IF NOT EXISTS cms_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK(kind IN ('page','post')),
 title varchar(180) NOT NULL,
 slug varchar(180) NOT NULL,
 excerpt varchar(500) NOT NULL DEFAULT '',
 content text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','scheduled','archived')),
 featured_media_id uuid,
 author_id uuid REFERENCES users(id) ON DELETE SET NULL,
 published_at timestamptz,
 scheduled_at timestamptz,
 template_slug varchar(100) NOT NULL DEFAULT 'page-default',
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(slug)
);
CREATE INDEX IF NOT EXISTS cms_entries_publication_idx ON cms_entries(status,published_at DESC);
CREATE INDEX IF NOT EXISTS cms_entries_author_idx ON cms_entries(author_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS cms_revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entry_id uuid NOT NULL REFERENCES cms_entries(id) ON DELETE CASCADE,
 revision integer NOT NULL, actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
 snapshot jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(entry_id,revision)
);
CREATE TABLE IF NOT EXISTS cms_media (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(220) NOT NULL, url text NOT NULL,
 mime_type varchar(120) NOT NULL DEFAULT '', alt_text varchar(500) NOT NULL DEFAULT '',
 created_by uuid REFERENCES users(id) ON DELETE SET NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE cms_entries DROP CONSTRAINT IF EXISTS cms_entries_featured_media_id_fkey;
ALTER TABLE cms_entries ADD CONSTRAINT cms_entries_featured_media_id_fkey FOREIGN KEY(featured_media_id) REFERENCES cms_media(id) ON DELETE SET NULL;
CREATE TABLE IF NOT EXISTS cms_terms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(100) NOT NULL, slug varchar(180) NOT NULL,
 type text NOT NULL CHECK(type IN ('category','tag')), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(type,slug)
);
CREATE TABLE IF NOT EXISTS cms_entry_terms (
 entry_id uuid NOT NULL REFERENCES cms_entries(id) ON DELETE CASCADE,
 term_id uuid NOT NULL REFERENCES cms_terms(id) ON DELETE CASCADE,
 PRIMARY KEY(entry_id,term_id)
);
CREATE TABLE IF NOT EXISTS cms_menus (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(100) NOT NULL,
 location varchar(80) NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cms_menu_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), menu_id uuid NOT NULL REFERENCES cms_menus(id) ON DELETE CASCADE,
 label varchar(100) NOT NULL, url text NOT NULL, position integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cms_templates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(100) NOT NULL, slug varchar(100) NOT NULL UNIQUE,
 layout jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO cms_templates(name,slug,layout) VALUES
 ('Página padrão','page-default','{"type":"page","regions":["header","content","footer"]}'),
 ('Artigo padrão','post-default','{"type":"post","regions":["header","content","related","footer"]}')
ON CONFLICT(slug) DO NOTHING;
ALTER TABLE cms_entries DROP CONSTRAINT IF EXISTS cms_entries_template_slug_fkey;
ALTER TABLE cms_entries ADD CONSTRAINT cms_entries_template_slug_fkey FOREIGN KEY(template_slug) REFERENCES cms_templates(slug);
