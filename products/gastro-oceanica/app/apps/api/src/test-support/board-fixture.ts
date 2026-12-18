import { randomUUID } from 'node:crypto';
import type { Db } from '../db';

type BoardFixtureOptions = { aiDefaultProjectId?: string };

/** Creates a board fixture that respects the schema supported by its runtime. */
export async function createBoardFixture(db: Db, title: string, ownerId: string, options: BoardFixtureOptions = {}) {
  const environmentColumn = await db.one<{ present: boolean }>(
    `SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema=current_schema() AND table_name='boards' AND column_name='project_environment_id'
    ) AS present`,
  );
  if (environmentColumn?.present) {
    const environmentId = `fixture-${randomUUID()}`;
    const client=await db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('INSERT INTO project_environments(id,name) VALUES($1,$2)', [environmentId, title]);
      const result = options.aiDefaultProjectId
        ? await client.query<{ id: string }>(
          'INSERT INTO boards(title,owner_id,ai_default_project_id,project_environment_id) VALUES($1,$2,$3,$4) RETURNING id',
          [title, ownerId, options.aiDefaultProjectId, environmentId],
        )
        : await client.query<{ id: string }>(
          'INSERT INTO boards(title,owner_id,project_environment_id) VALUES($1,$2,$3) RETURNING id',
          [title, ownerId, environmentId],
        );
      await client.query('COMMIT');
      return result.rows[0].id;
    } catch(error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }
  const result = options.aiDefaultProjectId
    ? await db.one<{ id: string }>(
      'INSERT INTO boards(title,owner_id,ai_default_project_id) VALUES($1,$2,$3) RETURNING id',
      [title, ownerId, options.aiDefaultProjectId],
    )
    : await db.one<{ id: string }>('INSERT INTO boards(title,owner_id) VALUES($1,$2) RETURNING id', [title, ownerId]);
  return result!.id;
}
