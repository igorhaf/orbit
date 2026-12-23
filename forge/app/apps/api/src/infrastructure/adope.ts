import type { DatabasePort } from '../database-port';
import type { Agenda, Leads, Publications, EventData, Lead } from '../ports/adope';
type Database = Pick<DatabasePort, 'query' | 'one'>;
export class EventStore implements Agenda {
  constructor(private db: Database) {}
  publicEvents() {
    return this.db
      .query(`SELECT id,title,category,event_date,event_time,end_date,end_time,all_day,place,display_status,description,source_url,position
   FROM adope_events WHERE publication_status='published'
   ORDER BY CASE WHEN event_date>=CURRENT_DATE THEN 0 ELSE 1 END,
    CASE WHEN event_date>=CURRENT_DATE THEN event_date END ASC NULLS LAST,
    CASE WHEN event_date<CURRENT_DATE THEN event_date END DESC NULLS LAST,
    event_time ASC NULLS LAST,position,title`);
  }

  managementList() {
    return this.db
      .query(`SELECT id,title,category,event_date,event_time,end_date,end_time,all_day,place,display_status,description,source_url,publication_status,position,created_at,updated_at
   FROM adope_events WHERE publication_status<>'archived' ORDER BY event_date DESC,event_time DESC NULLS LAST,position,title`);
  }

  create(actor: string, event: EventData) {
    return this.db.one(
      `INSERT INTO adope_events(title,category,event_date,event_time,end_date,end_time,all_day,place,display_status,description,source_url,publication_status,position,created_by,updated_by)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14) RETURNING *`,
      [
        event.title,
        event.category,
        event.eventDate,
        event.eventTime,
        event.endDate,
        event.endTime,
        event.allDay,
        event.place,
        event.displayStatus,
        event.description,
        event.sourceUrl || null,
        event.publicationStatus,
        event.position,
        actor,
      ],
    );
  }

  update(actor: string, id: string, event: EventData) {
    return this.db.one(
      `UPDATE adope_events SET title=$2,category=$3,event_date=$4,event_time=$5,end_date=$6,end_time=$7,all_day=$8,place=$9,display_status=$10,description=$11,source_url=$12,publication_status=$13,position=$14,updated_by=$15,updated_at=now()
   WHERE id=$1 RETURNING *`,
      [
        id,
        event.title,
        event.category,
        event.eventDate,
        event.eventTime,
        event.endDate,
        event.endTime,
        event.allDay,
        event.place,
        event.displayStatus,
        event.description,
        event.sourceUrl || null,
        event.publicationStatus,
        event.position,
        actor,
      ],
    );
  }
  archive(actor: string, id: string) {
    return this.db.one(
      `UPDATE adope_events SET publication_status='archived',updated_by=$2,updated_at=now() WHERE id=$1 RETURNING id`,
      [id, actor],
    );
  }
}
export class LeadStore implements Leads {
  constructor(private db: Database) {}
  submit({ name, email, city, subject, message }: Lead) {
    return this.db.one(
      'INSERT INTO crm_leads(name,email,city,subject,message,consent,source) VALUES($1,$2,$3,$4,$5,true,$6) RETURNING id,created_at',
      [name, email, city, subject, message, 'adope-site'],
    );
  }

  list() {
    return this.db.query(
      'SELECT id,name,email,city,subject,message,status,created_at,reviewed_at FROM crm_leads WHERE source=$1 ORDER BY created_at DESC LIMIT 250',
      ['adope-site'],
    );
  }

  async review(actor: string, leadId: string) {
    const result = await this.db.query(
      "UPDATE crm_leads SET status='reviewed',reviewed_at=now(),reviewed_by=$2 WHERE id=$1 AND source=$3 RETURNING id",
      [leadId, actor, 'adope-site'],
    );
    return result.length > 0;
  }
}
export class SiteStore implements Publications {
  constructor(private db: Database) {}
  home() {
    return this.db.one(
      `SELECT e.id,e.kind,e.title,e.slug,e.excerpt,e.content,COALESCE(e.published_at,e.scheduled_at) AS published_at,m.url AS featured_media_url,t.layout AS template_layout FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.featured_media_id JOIN cms_templates t ON t.slug=e.template_slug WHERE e.slug='home' AND (e.status='published' OR (e.status='scheduled' AND e.scheduled_at<=now()))`,
    );
  }
  entries(kind: string | null) {
    return this.db.query(
      `SELECT e.id,e.kind,e.title,e.slug,e.excerpt,e.content,COALESCE(e.published_at,e.scheduled_at) AS published_at,m.url AS featured_media_url,COALESCE((SELECT string_agg(t.name,', ' ORDER BY t.name) FROM cms_entry_terms et JOIN cms_terms t ON t.id=et.term_id WHERE et.entry_id=e.id AND t.type='category'),'Conteúdo') AS category FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.featured_media_id WHERE ($1::text IS NULL OR e.kind=$1) AND (e.status='published' OR (e.status='scheduled' AND e.scheduled_at<=now())) ORDER BY COALESCE(e.published_at,e.scheduled_at,e.updated_at) DESC LIMIT 100`,
      [kind],
    );
  }
  entry(slug: string) {
    return this.db.one(
      `SELECT e.id,e.kind,e.title,e.slug,e.excerpt,e.content,COALESCE((SELECT string_agg(t.name,', ' ORDER BY t.name) FROM cms_entry_terms et JOIN cms_terms t ON t.id=et.term_id WHERE et.entry_id=e.id AND t.type='category'),'Saberes') AS category,COALESCE(e.published_at,e.scheduled_at) AS published_at,m.url AS featured_media_url,t.layout AS template_layout FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.featured_media_id JOIN cms_templates t ON t.slug=e.template_slug WHERE e.slug=$1 AND (e.status='published' OR (e.status='scheduled' AND e.scheduled_at<=now()))`,
      [slug],
    );
  }
  navigation(location: string) {
    return this.db
      .one(
        "SELECT COALESCE(json_agg(json_build_object('label',i.label,'url',i.url,'position',i.position) ORDER BY i.position) FILTER(WHERE i.id IS NOT NULL),'[]') AS items FROM cms_menus m LEFT JOIN cms_menu_items i ON i.menu_id=m.id WHERE m.location=$1 GROUP BY m.id",
        [location],
      )
      .then((row) => row?.items || []);
  }
}
