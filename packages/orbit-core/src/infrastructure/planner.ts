import type { DatabasePort } from '../database-port';
import type { PlannerCard, PlannerStore } from '../ports/planner';
export class PostgresPlannerStore implements PlannerStore {
  constructor(private readonly db: DatabasePort) {}
  async workspace(userId: string, selectedBoard: string | null) {
    const [cards, plannerCards, suggestions, rules] = await Promise.all([
      this.db.query(
        `SELECT c.id,c.url_token,c.title,c.due_date,c.schedule_start_at,c.schedule_end_at,false AS completed,b.id AS board_id,b.title AS board_title,l.title AS list_title
        FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        JOIN board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        WHERE (c.due_date IS NOT NULL OR c.schedule_start_at IS NOT NULL) AND c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL
          AND ($2::uuid IS NULL OR b.id=$2)
        ORDER BY c.due_date,c.id`,
        [userId, selectedBoard],
      ),
      this.db.query<{ cards: { id: string }[] }>(
        `SELECT c.id,c.title,c.schedule_start_at AS starts_at,c.schedule_end_at AS ends_at,'card' AS resource_type,
        json_build_array(json_build_object('id',c.id,'url_token',c.url_token,'title',c.title,'board_id',b.id)) AS cards
        FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        JOIN board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        WHERE c.schedule_start_at IS NOT NULL AND c.archived_at IS NULL
          AND l.archived_at IS NULL AND b.closed_at IS NULL AND ($2::uuid IS NULL OR b.id=$2 OR b.is_inbox)
        ORDER BY c.schedule_start_at`,
        [userId, selectedBoard],
      ),
      this.db.query(
        `SELECT s.*,c.title AS card_title FROM planner_suggestions s JOIN cards c ON c.id=s.card_id
        WHERE s.user_id=$1 AND s.status='pending' ORDER BY s.starts_at`,
        [userId],
      ),
      this.db.query('SELECT * FROM planner_rules WHERE user_id=$1 ORDER BY created_at DESC', [userId]),
    ]);

    return { cards, plannerCards, suggestions, rules };
  }
  async schedule(cardId: string, startsAt: Date, endsAt: Date) {
    return (await this.db.one(
      `UPDATE cards SET schedule_start_at=$2,schedule_end_at=$3,schedule_all_day=false,updated_at=now()
        WHERE id=$1 AND archived_at IS NULL RETURNING id,title,schedule_start_at,schedule_end_at`,
      [cardId, startsAt, endsAt],
    ))!;
  }
  inbox(userId: string) {
    return this.db.one<{ id: string }>(
      `SELECT l.id FROM lists l JOIN boards b ON b.id=l.board_id
      WHERE b.owner_id=$1 AND b.is_inbox AND l.archived_at IS NULL ORDER BY l.position LIMIT 1`,
      [userId],
    );
  }
  async insert(list: string, title: string, startsAt: Date, endsAt: Date) {
    return (await this.db.one(
      `INSERT INTO cards(list_id,title,description,position,schedule_start_at,schedule_end_at,schedule_all_day)
      VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM cards WHERE list_id=$1 AND archived_at IS NULL),0),$4,$5,false) RETURNING id,title,schedule_start_at,schedule_end_at`,
      [list, title, '', startsAt, endsAt],
    ))!;
  }

  event(eventId: string, userId: string) {
    return this.db.one('SELECT id FROM focus_events WHERE id=$1 AND user_id=$2', [eventId, userId]);
  }
  link(eventId: string, cardId: string) {
    return this.db.query('INSERT INTO focus_event_cards(event_id,card_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [
      eventId,
      cardId,
    ]);
  }
  unlink(eventId: string, cardId: string, userId: string) {
    return this.db.query(
      `DELETE FROM focus_event_cards fec USING focus_events e
      WHERE fec.event_id=$1 AND fec.card_id=$2 AND e.id=fec.event_id AND e.user_id=$3`,
      [eventId, cardId, userId],
    );
  }
  createRule(userId: string, body: string, proactive: boolean) {
    return this.db.one(
      'INSERT INTO planner_rules(user_id,body,proactive) VALUES($1,$2,$3) RETURNING *',

      [userId, body, proactive],
    );
  }
  updateRule(id: string, userId: string, body: string | null, enabled: boolean | null, proactive: boolean | null) {
    return this.db.one(
      `UPDATE planner_rules SET body=COALESCE($3,body),enabled=COALESCE($4,enabled),
      proactive=COALESCE($5,proactive),updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING *`,

      [id, userId, body, enabled, proactive],
    );
  }
  deleteRule(id: string, userId: string) {
    return this.db.one('DELETE FROM planner_rules WHERE id=$1 AND user_id=$2 RETURNING id', [id, userId]);
  }
  suggestion(id: string, userId: string) {
    return this.db.one<{ card_id: string; starts_at: string; ends_at: string }>(
      `SELECT card_id,starts_at,ends_at
      FROM planner_suggestions WHERE id=$1 AND user_id=$2 AND status='pending'`,
      [id, userId],
    );
  }
  resolve(id: string, userId: string, status: 'accepted' | 'rejected') {
    return this.db.query(
      'UPDATE planner_suggestions SET status=$3,resolved_at=now() WHERE id=$1 AND user_id=$2',

      [id, userId, status],
    );
  }
  private async planningCards(userId: string): Promise<(PlannerCard & { project_id: string | null })[]> {
    return this.db.query(
      `SELECT c.id,c.title,c.description,c.due_date,b.title AS board_title,p.id AS project_id,
      COALESCE((SELECT string_agg(label.name,', ') FROM card_labels cl JOIN labels label ON label.id=cl.label_id WHERE cl.card_id=c.id),'') AS labels
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      JOIN board_members bm ON bm.board_id=b.id AND bm.user_id=$1
      LEFT JOIN ai_projects p ON p.id=COALESCE(c.ai_project_id,b.ai_default_project_id) AND p.owner_id=$1
      WHERE c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL
      ORDER BY c.due_date NULLS LAST,c.updated_at DESC LIMIT 25`,
      [userId],
    );
  }

  async inputs(userId: string) {
    const [cards, blocks, rules] = await Promise.all([
      this.planningCards(userId),
      this.db.query<{ starts_at: string; ends_at: string }>(
        `SELECT schedule_start_at AS starts_at,schedule_end_at AS ends_at FROM cards c
        JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN board_members bm ON bm.board_id=b.id AND bm.user_id=$1
        WHERE c.schedule_start_at IS NOT NULL AND c.schedule_end_at IS NOT NULL
          AND c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL
          AND c.schedule_end_at>now() AND c.schedule_start_at<now()+interval '7 days' ORDER BY c.schedule_start_at`,
        [userId],
      ),
      this.db.query<{ body: string }>('SELECT body FROM planner_rules WHERE user_id=$1 AND enabled', [userId]),
    ]);
    const aiSettings = await this.db.one<{ ai_default_model: string | null; ai_default_effort: string | null }>(
      'SELECT ai_default_model,ai_default_effort FROM users WHERE id=$1',
      [userId],
    );

    return { cards, blocks, rules, aiSettings };
  }
  suggest(userId: string, cardId: string, starts: Date, ends: Date, reason: string, mode: string) {
    return this.db.one(
      'INSERT INTO planner_suggestions(user_id,card_id,starts_at,ends_at,reason,source) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
      [userId, cardId, starts, ends, reason || '', mode],
    );
  }
  dailyUsers() {
    return this.db.query<{ user_id: string }>(`SELECT DISTINCT r.user_id FROM planner_rules r
 WHERE r.enabled AND r.proactive AND NOT EXISTS (
 SELECT 1 FROM planner_suggestions s WHERE s.user_id=r.user_id
 AND s.source='daily_schedule' AND s.created_at>=date_trunc('day',now()))`);
  }
}
