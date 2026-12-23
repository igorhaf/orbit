import type { DatabasePort } from '../database-port';
import type { HomeRepository, Snapshot } from '../ports/adope-home';
export class HomeStore implements HomeRepository {
  constructor(private db: DatabasePort) {}
  entry() {
    return this.db.one<{ revision: number; content: string }>(
      "SELECT revision,content FROM cms_entries WHERE slug='home'",
    );
  }
  mediaId(src: string) {
    return this.db.one<{ id: string }>('SELECT id FROM cms_media WHERE url=$1', [src]);
  }
  library() {
    return this.db.query<{ id: string; name: string; url: string; alt_text: string; mime_type: string }>(
      'SELECT id,name,url,alt_text,mime_type FROM cms_media ORDER BY created_at DESC LIMIT 250',
    );
  }
  image(id: string) {
    return this.db.one<{ url: string; mime_type: string }>('SELECT url,mime_type FROM cms_media WHERE id=$1', [id]);
  }
  slug(id: string) {
    return this.db.one<{ slug: string }>('SELECT slug FROM cms_entries WHERE id=$1', [id]);
  }
  async edit<T>(actor: string, transform: (prior: Snapshot | undefined) => { content: string; value: T }) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const prior = (
        await client.query<{
          id: string;
          revision: number;
          title: string;
          slug: string;
          excerpt: string;
          content: string;
          status: string;
          featured_media_id: string | null;
          template_slug: string;
        }>(
          "SELECT id,revision,title,slug,excerpt,content,status,featured_media_id,template_slug FROM cms_entries WHERE slug='home' FOR UPDATE",
        )
      ).rows[0];
      const { content, value } = transform(prior);
      await client.query('INSERT INTO cms_revisions(entry_id,revision,actor_id,snapshot) VALUES($1,$2,$3,$4)', [
        prior.id,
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
      const saved = await client.query<{ revision: number }>(
        'UPDATE cms_entries SET content=$2,revision=revision+1,updated_at=now() WHERE id=$1 RETURNING revision',
        [prior.id, content],
      );
      await client.query('COMMIT');
      return { revision: saved.rows[0].revision, value };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
