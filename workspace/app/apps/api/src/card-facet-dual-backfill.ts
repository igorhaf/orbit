import 'dotenv/config';
import { createHash } from 'node:crypto';
import { Pool, PoolClient } from 'pg';

type Facet = 'management' | 'development';
type CardRow = { id: string; board_id: string; environment_id: string; title: string; description: string; card_type_id: string | null; card_revision: number };
type ExistingFacet = { card_id: string; facet: Facet; revision: number; content: Record<string, unknown>; content_hash: string; origin: string };
type PlannedFacet = { card_id: string; environment_id: string; facet: Facet; content: Record<string, string>; request_key: string; source_hash: string };
const canonicalBoards: Record<string, string> = {
  core: '2690c1f0-cef3-48c8-ad64-f6d892893e8a',
  'gastro-oceanica': '6f858652-d753-4819-88a6-f3165dc6e8ad',
  orbit: '046c6642-5b22-41fc-a764-a33407dbcdb3',
  'orbit-dev': 'f4b95709-9f83-428a-9fda-7ddfedf189f8',
  rumo: '3837bc5a-34e8-456c-8a6d-c005d575857c',
};
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function planDualFacets(cards: CardRow[], existing: ExistingFacet[]) {
  const orderedCards = [...cards].sort((a, b) => a.id.localeCompare(b.id));
  const orderedFacets = [...existing].sort((a, b) => `${a.card_id}:${a.facet}`.localeCompare(`${b.card_id}:${b.facet}`));
  const planHash = hash({ canonicalBoards, cards: orderedCards, facets: orderedFacets });
  const items: PlannedFacet[] = [];
  for (const card of orderedCards) {
    const sourceHash = hash([card.environment_id, card.board_id, card.id, card.card_revision, card.card_type_id, card.title, card.description]);
    for (const facet of ['management', 'development'] as const) {
      if (existing.some(row => row.card_id === card.id && row.facet === facet)) continue;
      const content: Record<string, string> = { objective: card.title };
      if (facet === 'management') content.functional_guidance = card.description;
      else content.functional_summary = card.description;
      if (Buffer.byteLength(JSON.stringify(content), 'utf8') > 60000) throw new Error(`Conteúdo excede o limite no cartão ${card.id}`);
      items.push({ card_id: card.id, environment_id: card.environment_id, facet, content, request_key: `dual-facet-v1:${card.environment_id}:${card.id}:${facet}`, source_hash: sourceHash });
    }
  }
  return { planHash, counts: { cards: orderedCards.length, existingFacets: existing.length, toCreate: items.length, byFacet: { management: items.filter(row => row.facet === 'management').length, development: items.filter(row => row.facet === 'development').length } }, items };
}

async function readPlan(client: Pick<PoolClient, 'query'>) {
  const boardIds = Object.values(canonicalBoards);
  const environment = await client.query<{ id: string; name: string; board_id: string }>(
    `SELECT pe.id, pe.name, b.id::text AS board_id
       FROM project_environments pe
       JOIN boards b ON b.project_environment_id = pe.id
      WHERE b.id = ANY($1::uuid[])
      ORDER BY pe.id`, [boardIds]);
  const seen = new Map(environment.rows.map(row => [row.id, row.board_id]));
  if (Object.entries(canonicalBoards).some(([id, boardId]) => seen.get(id) !== boardId) || environment.rows.length !== boardIds.length) throw new Error('A lista de quadros canônicos ativos mudou; revise o plano antes de continuar.');
  const cards = await client.query<CardRow>(
    `SELECT c.id::text, b.id::text AS board_id, pe.id AS environment_id, c.title, c.description, p.card_type_id, c.card_revision
       FROM cards c
       JOIN lists l ON l.id = c.list_id
       JOIN boards b ON b.id = l.board_id
       JOIN project_environments pe ON pe.id = b.project_environment_id
       LEFT JOIN card_plugin_layouts p ON p.card_id = c.id
      WHERE b.id = ANY($1::uuid[])
      ORDER BY pe.id, c.id`, [boardIds]);
  const facets = await client.query<ExistingFacet>(
    `SELECT f.card_id::text, f.facet, f.revision, f.content, f.origin, r.content_hash
       FROM card_facets f
       JOIN card_facet_revisions r ON r.card_id = f.card_id AND r.facet = f.facet AND r.revision = f.revision
      WHERE f.card_id = ANY($1::uuid[])
      ORDER BY f.card_id, f.facet`, [cards.rows.map(row => row.id)]);
  return { boardIds, plan: planDualFacets(cards.rows, facets.rows) };
}

export async function applyDualFacets(client: Pick<PoolClient, 'query'>, expectedPlanHash: string) {
  if (!/^[a-f0-9]{64}$/.test(expectedPlanHash)) throw new Error('Hash esperado inválido.');
  await client.query("SELECT pg_advisory_lock(hashtext('orbit-gastro-dual-facet-backfill-v1'))");
  try {
    await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
    try {
      await client.query('LOCK TABLE project_environments, boards, lists, cards, card_plugin_layouts, card_facets IN SHARE ROW EXCLUSIVE MODE');
      const { plan } = await readPlan(client);
      if (plan.planHash !== expectedPlanHash) throw new Error('O quadro ou as facetas mudaram após a prévia; nada foi gravado.');
      for (const item of plan.items) {
        await client.query(
          `INSERT INTO card_facets(card_id, facet, content, origin, provenance, request_key)
           VALUES($1, $2, $3::jsonb, 'migration', $4::jsonb, $5)`,
          [item.card_id, item.facet, JSON.stringify(item.content), JSON.stringify({ source: 'legacy-card', version: 1, environment_id: item.environment_id, source_hash: item.source_hash, strategy: 'dual-facet-preserve-original' }), item.request_key]);
      }
      await client.query('COMMIT');
      return { inserted: plan.items.length, counts: plan.counts };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext('orbit-gastro-dual-facet-backfill-v1'))");
  }
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args[0] === '--apply';
  if (!(args.length === 1 && args[0] === '--dry-run' || apply && args.length === 3 && args[1] === '--expected-plan-hash')) {
    throw new Error('Uso: --dry-run | --apply --expected-plan-hash <sha256>');
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL obrigatório');
  const parsed = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) || parsed.pathname !== '/orbit_native_prod' || parsed.search !== '') {
    throw new Error('DATABASE_URL deve identificar o banco Workspace local orbit_native_prod');
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  try {
    const identity = await client.query('SELECT current_database() AS database, current_user AS username');
    if (identity.rows[0]?.database !== 'orbit_native_prod' || identity.rows[0]?.username !== 'orbit_prod_app') throw new Error('Identidade do banco Workspace inválida');
    if (apply) {
      console.log(JSON.stringify(await applyDualFacets(client, args[2])));
    } else {
      await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
      try {
        const result = await readPlan(client);
        await client.query('COMMIT');
      console.log(JSON.stringify({ planHash: result.plan.planHash, boardIds: result.boardIds, ...result.plan.counts }));
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) main().catch(error => { console.error(`Preenchimento dual interrompido: ${(error as Error).message}`); process.exitCode = 1; });
