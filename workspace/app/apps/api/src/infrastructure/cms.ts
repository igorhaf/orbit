import type { DatabasePort } from '../database-port';
import type { CmsStore, CmsFailure, EntryData, EntryRow } from '../ports/cms';
type CmsEntryRow = {
  id: string;
  revision: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  status: string;
  featured_media_id: string | null;
  published_at: Date | null;
};
export class PostgresCmsStore implements CmsStore {
  constructor(
    private db: DatabasePort,
    private fail: CmsFailure,
  ) {}
  async hasTemplate(slug: string) {
    return Boolean(await this.db.one('SELECT 1 FROM cms_templates WHERE slug=$1', [slug]));
  }
  async save(actor: string, entry: EntryData, entryId?: string) {
    const { kind, title, slug, excerpt, content, status, media, scheduledAt, templateSlug, termIds } = entry;
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      let prior: CmsEntryRow | undefined;
      if (entryId) {
        prior = (await client.query<CmsEntryRow>('SELECT * FROM cms_entries WHERE id=$1 FOR UPDATE', [entryId]))
          .rows[0];
        if (!prior) {
          await client.query('ROLLBACK');
          return null;
        }
        await client.query('INSERT INTO cms_revisions(entry_id,revision,actor_id,snapshot) VALUES($1,$2,$3,$4)', [
          entryId,
          prior.revision,
          actor,
          JSON.stringify({
            title: prior.title,
            slug: prior.slug,
            excerpt: prior.excerpt,
            content: prior.content,
            status: prior.status,
            featured_media_id: prior.featured_media_id,
          }),
        ]);
      }
      const publishedAt = status === 'published' ? prior?.published_at || new Date() : null;
      const result = entryId
        ? await client.query<EntryRow>(
            `UPDATE cms_entries SET kind=$2,title=$3,slug=$4,excerpt=$5,content=$6,status=$7,featured_media_id=$8,published_at=$9,scheduled_at=$10,template_slug=$11,revision=revision+1,updated_at=now() WHERE id=$1 RETURNING *`,
            [entryId, kind, title, slug, excerpt, content, status, media, publishedAt, scheduledAt, templateSlug],
          )
        : await client.query<EntryRow>(
            `INSERT INTO cms_entries(kind,title,slug,excerpt,content,status,featured_media_id,author_id,published_at,scheduled_at,template_slug) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
            [kind, title, slug, excerpt, content, status, media, actor, publishedAt, scheduledAt, templateSlug],
          );
      if (termIds) {
        await client.query('DELETE FROM cms_entry_terms WHERE entry_id=$1', [result.rows[0].id]);
        if (termIds.length)
          await client.query(
            `INSERT INTO cms_entry_terms(entry_id,term_id)
     SELECT $1,term_id FROM unnest($2::uuid[]) AS terms(term_id) ON CONFLICT DO NOTHING`,
            [result.rows[0].id, termIds],
          );
      }
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if ((error as { code?: string }).code === '23505') return this.fail('Já existe conteúdo com esse slug.', 409);
      throw error;
    } finally {
      client.release();
    }
  }
  list(kind?: string) {
    return this.db.query(
      `SELECT e.*,u.name AS author_name,COALESCE(array_agg(et.term_id) FILTER(WHERE et.term_id IS NOT NULL),'{}') AS term_ids FROM cms_entries e LEFT JOIN users u ON u.id=e.author_id LEFT JOIN cms_entry_terms et ON et.entry_id=e.id WHERE ($1::text IS NULL OR e.kind=$1) GROUP BY e.id,u.name ORDER BY e.updated_at DESC LIMIT 250`,
      [kind || null],
    );
  }
  get(id: string) {
    return this.db.one(
      `SELECT e.*,COALESCE(array_agg(et.term_id) FILTER(WHERE et.term_id IS NOT NULL),'{}') AS term_ids FROM cms_entries e LEFT JOIN cms_entry_terms et ON et.entry_id=e.id WHERE e.id=$1 GROUP BY e.id`,
      [id],
    );
  }
  async archive(id: string) {
    return (
      (
        await this.db.query(
          "UPDATE cms_entries SET status='archived',updated_at=now(),revision=revision+1 WHERE id=$1 RETURNING id",
          [id],
        )
      ).length > 0
    );
  }
  published(slug: string) {
    return this.db.one(
      `SELECT e.id,e.kind,e.title,e.slug,e.excerpt,e.content,COALESCE(e.published_at,e.scheduled_at) AS published_at,m.url AS featured_media_url,t.layout AS template_layout FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.featured_media_id JOIN cms_templates t ON t.slug=e.template_slug WHERE e.slug=$1 AND (e.status='published' OR (e.status='scheduled' AND e.scheduled_at<=now()))`,
      [slug],
    );
  }
  revisions(id: string) {
    return this.db.query(
      'SELECT id,revision,actor_id,created_at FROM cms_revisions WHERE entry_id=$1 ORDER BY revision DESC LIMIT 100',
      [id],
    );
  }
  media(actor: string, name: string, source: string, mime: string, alt: string) {
    return this.db.one(
      'INSERT INTO cms_media(name,url,mime_type,alt_text,created_by) VALUES($1,$2,$3,$4,$5) RETURNING *',
      [name, source, mime, alt, actor],
    );
  }
  listMedia() {
    return this.db.query('SELECT * FROM cms_media ORDER BY created_at DESC LIMIT 250');
  }
  taxonomy(name: string, slug: string, type: string) {
    return this.db.one(
      'INSERT INTO cms_terms(name,slug,type) VALUES($1,$2,$3) ON CONFLICT(type,slug) DO UPDATE SET name=EXCLUDED.name RETURNING *',
      [name, slug, type],
    );
  }
  listTaxonomy() {
    return this.db.query(
      'SELECT t.*,count(et.entry_id)::int AS content_count FROM cms_terms t LEFT JOIN cms_entry_terms et ON et.term_id=t.id GROUP BY t.id ORDER BY t.type,t.name',
    );
  }
  menu(name: string, location: string) {
    return this.db.one(
      'INSERT INTO cms_menus(name,location) VALUES($1,$2) ON CONFLICT(location) DO UPDATE SET name=EXCLUDED.name,updated_at=now() RETURNING *',
      [name, location],
    );
  }
  listMenus() {
    return this.db.query(
      "SELECT m.*,COALESCE(json_agg(json_build_object('id',i.id,'label',i.label,'url',i.url,'position',i.position) ORDER BY i.position) FILTER(WHERE i.id IS NOT NULL),'[]') AS items FROM cms_menus m LEFT JOIN cms_menu_items i ON i.menu_id=m.id GROUP BY m.id ORDER BY m.location",
    );
  }
  publicMenu(location: string) {
    return this.db.one<{ items: unknown[] }>(
      "SELECT COALESCE(json_agg(json_build_object('label',i.label,'url',i.url,'position',i.position) ORDER BY i.position) FILTER(WHERE i.id IS NOT NULL),'[]') AS items FROM cms_menus m LEFT JOIN cms_menu_items i ON i.menu_id=m.id WHERE m.location=$1 GROUP BY m.id",
      [location],
    );
  }
  menuItem(menu: string, label: string, url: string, position: number) {
    return this.db.one('INSERT INTO cms_menu_items(menu_id,label,url,position) VALUES($1,$2,$3,$4) RETURNING *', [
      menu,
      label,
      url,
      position,
    ]);
  }
  templates() {
    return this.db.query('SELECT * FROM cms_templates ORDER BY name');
  }
  saveTemplate(name: string, slug: string, layout: string) {
    return this.db.one(
      'INSERT INTO cms_templates(name,slug,layout) VALUES($1,$2,$3) ON CONFLICT(slug) DO UPDATE SET name=EXCLUDED.name,layout=EXCLUDED.layout,updated_at=now() RETURNING *',
      [name, slug, layout],
    );
  }
}
