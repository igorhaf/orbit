/** Generic board/card search and saved filters; adapters supply the host database and ID policy. */
// Only the Workspace adapter opts in. The joins stay inside board authorization.
const identityFields = 'ci.code AS card_code,pi.code AS project_code,';
const identityJoin = `LEFT JOIN workspace_identities ci ON ci.kind='CARD' AND ci.entity_key=c.id::text
  LEFT JOIN workspace_identities pi ON pi.kind='PRJ' AND pi.entity_key=b.project_environment_id`;

export type CardsSearchHost = {
  includeIdentity?: boolean;
  query(sql: string, args?: unknown[]): Promise<unknown[]>;
  one(sql: string, args?: unknown[]): Promise<unknown | null>;
  validateId(value: string): string;
  invalid(message: string, status?: number): never;
};

export async function searchCards(host: CardsSearchHost, userId: string, term: string) {
  const q = term.trim().slice(0, 100);
  if (q.length < 2) return { boards: [], lists: [], cards: [] };
  const pattern = `%${q}%`;
  const [boards, lists, cards] = await Promise.all([
    host.query(`SELECT b.id,b.title,b.background,b.starred,w.name AS workspace_name
      FROM boards b JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
      LEFT JOIN workspaces w ON w.id=b.workspace_id WHERE b.closed_at IS NULL AND b.title ILIKE $2 ORDER BY b.starred DESC,b.title LIMIT 12`, [userId, pattern]),
    host.query(`SELECT l.id,l.title,l.board_id,b.title AS board_title,b.background
      FROM lists l JOIN boards b ON b.id=l.board_id JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
      WHERE b.closed_at IS NULL AND b.is_inbox=false AND b.is_collection=false AND l.archived_at IS NULL AND l.title ILIKE $2 ORDER BY b.title,l.position LIMIT 12`, [userId, pattern]),
    host.query(`SELECT ${host.includeIdentity ? identityFields : ''}c.id,c.url_token,c.title,c.description,c.due_date,false AS completed,c.updated_at,b.id AS board_id,b.title AS board_title,
      l.id AS list_id,l.title AS list_title FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      ${host.includeIdentity ? identityJoin : ''}
      JOIN authorized_board_members bm ON bm.board_id=b.id AND bm.user_id=$1
      WHERE b.closed_at IS NULL AND l.archived_at IS NULL AND c.archived_at IS NULL AND (${host.includeIdentity ? 'ci.code ILIKE $2 OR pi.code ILIKE $2 OR ' : ''}c.title ILIKE $2 OR c.description ILIKE $2) ORDER BY c.updated_at DESC LIMIT 20`, [userId, pattern]),
  ]);
  return { boards, lists, cards };
}

export async function searchCardsAdvanced(host: CardsSearchHost, userId: string, filters: Record<string, string>) {
  const term = (filters.q || "").trim().slice(0, 100);
  const values: unknown[] = [userId];
  const where = ["bm.user_id=$1"];
  const add = (sql: string, value: unknown) => {
    values.push(value);
    where.push(sql.replace("?", `$${values.length}`));
  };
  if (term) {
    values.push(`%${term}%`);
    const p = `$${values.length}`;
    where.push(`(${host.includeIdentity ? `ci.code ILIKE ${p} OR pi.code ILIKE ${p} OR ` : ''}c.title ILIKE ${p} OR c.description ILIKE ${p} OR EXISTS(SELECT 1 FROM comments cm WHERE cm.card_id=c.id AND cm.body ILIKE ${p}) OR EXISTS(SELECT 1 FROM checklist_items ci WHERE ci.card_id=c.id AND ci.text ILIKE ${p}))`);
  }
  if (filters.board_id) add("b.id=?", host.validateId(filters.board_id));
  if (filters.list_id) add("l.id=?", host.validateId(filters.list_id));
  if (filters.label_id) {
    values.push(host.validateId(filters.label_id));
    where.push(`EXISTS(SELECT 1 FROM card_labels cl WHERE cl.card_id=c.id AND cl.label_id=$${values.length})`);
  }
  if (filters.archived === "only") where.push("c.archived_at IS NOT NULL");
  else if (filters.archived !== "all") where.push("c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL");
  if (filters.due === "overdue") where.push("c.due_date<now()");
  if (filters.due === "week") where.push("c.due_date BETWEEN now() AND now()+interval '7 days'");
  if (filters.due === "none") where.push("c.due_date IS NULL");
  if (filters.comments === "yes") where.push("EXISTS(SELECT 1 FROM comments cm WHERE cm.card_id=c.id)");
  if (filters.checklist === "yes") where.push("EXISTS(SELECT 1 FROM checklist_items ci WHERE ci.card_id=c.id)");
  const sort = filters.sort === "created" ? "c.created_at DESC" : filters.sort === "due" ? "c.due_date ASC NULLS LAST" : "c.updated_at DESC";
  const cards = await host.query(`SELECT ${host.includeIdentity ? identityFields : ''}c.id,c.url_token,c.title,c.description,c.due_date,false AS completed,c.updated_at,b.id AS board_id,b.title AS board_title,l.id AS list_id,l.title AS list_title,
    COALESCE((SELECT json_agg(json_build_object('id',la.id,'name',la.name,'color',la.color)) FROM labels la JOIN card_labels cl ON cl.label_id=la.id WHERE cl.card_id=c.id),'[]') AS labels
    FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
    ${host.includeIdentity ? identityJoin : ''}
    JOIN authorized_board_members bm ON bm.board_id=b.id WHERE ${where.join(" AND ")} ORDER BY ${sort} LIMIT 100`, values);
  return { cards };
}

export async function listSavedCardSearches(host: CardsSearchHost, userId: string) {
  return host.query("SELECT id,name,query,created_at,updated_at FROM saved_searches WHERE user_id=$1 ORDER BY updated_at DESC", [userId]);
}

export async function saveCardSearch(host: CardsSearchHost, userId: string, body: Record<string, unknown>) {
  if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 120) host.invalid("Nome inválido.");
  if (!body.query || typeof body.query !== "object" || Array.isArray(body.query)) host.invalid("Pesquisa inválida.");
  return host.one("INSERT INTO saved_searches(user_id,name,query) VALUES($1,$2,$3::jsonb) RETURNING id,name,query,created_at,updated_at", [userId, body.name.trim(), JSON.stringify(body.query)]);
}

export async function deleteSavedCardSearch(host: CardsSearchHost, userId: string, id: string) {
  host.validateId(id);
  const row = await host.one("DELETE FROM saved_searches WHERE id=$1 AND user_id=$2 RETURNING id", [id, userId]);
  if (!row) host.invalid("Pesquisa salva não encontrada.", 404);
  return { ok: true };
}
