import { randomUUID } from 'node:crypto';
import { Db } from '../db';
import { observedJsonRequest, type IntegrationObserver } from '../plugins/integration-observation';
import { openProtectedField, sealProtectedField } from '../data-protector';
type KnowledgeRow = {
  id: string;
  fact_key: string;
  source_kind: string;
  payload_ciphertext: string;
  observed_at: Date | null;
  valid_until: Date | null;
  confidence: number | null;
  revision: number;
  created_at: Date;
};
type PlanRow = {
  id: string;
  plan_key: string;
  revision: number;
  status: string;
  depends_on: string[];
  payload_ciphertext: string;
  rationale_ciphertext: string | null;
  confirmed_by_user: boolean;
  created_at: Date;
};
type MealRow = {
  id: string;
  eaten_at: Date;
  meal_type: string;
  payload_ciphertext: string;
  source_kind: string;
  created_at: Date;
};
type ProtectedRecordRow = {
  id: string;
  revision: number;
  status: string;
  payload_ciphertext: string;
  created_at: Date;
  record_key: string;
};

import { searchTacoFoods } from '../plugins/nutrition-engine';
import type { NutritionStore, Rules, Catalog, FoodResponse } from '../ports/rumo-nutrition';
import { POLICY_VERSION, type Invalid } from '../domain/rumo-nutrition';
export class FoodCatalog implements Catalog {
  constructor(private readonly observer?: IntegrationObserver) {}
  local = searchTacoFoods;
  async remote(query: string) {
    const apiKey = process.env.USDA_FDC_API_KEY?.trim();
    if (!apiKey)
      return {
        available: false,
        reason: 'Consulta ao USDA não configurada nesta instância. Nenhum valor nutricional foi estimado.',
        required_configuration: 'USDA_FDC_API_KEY',
      };
    const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
    url.searchParams.set('query', query);
    url.searchParams.set('pageSize', '5');
    url.searchParams.set('dataType', 'Foundation,SR Legacy');
    url.searchParams.set('api_key', apiKey);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    timer.unref();
    let received = false;
    let result: { payload: FoodResponse } | { reason: string };
    try {
      result = await observedJsonRequest(
        this.observer,
        'usda_fooddata',
        url,
        { signal: controller.signal, headers: { Accept: 'application/json' } },
        async (response, json) => {
          received = true;
          clearTimeout(timer);
          if (!response.ok)
            return {
              reason:
                response.status === 429
                  ? 'Limite temporário de consultas USDA atingido.'
                  : 'Não foi possível consultar a fonte USDA.',
            };
          return { payload: (await json()) as FoodResponse };
        },
      );
    } catch (error) {
      if (received) throw error;
      return {
        available: false,
        reason: 'Fonte USDA temporariamente indisponível; nenhum valor nutricional foi estimado.',
        results: [],
      };
    } finally {
      clearTimeout(timer);
    }

    return result;
  }
}
export class NutritionRepository implements NutritionStore {
  constructor(
    private readonly db: Db,
    private readonly invalid: Invalid,
  ) {}
  async consent(userId: string) {
    return this.db.one<{ granted_at: Date; revoked_at: Date | null; policy_version: string }>(
      'SELECT granted_at,revoked_at,policy_version FROM rumo_nutrition_consents WHERE owner_id=$1',
      [userId],
    );
  }

  async data(userId: string, compact: boolean) {
    const [knowledgeRows, historyRows, mealRows, planRows, hydrationRows, recipeRows, listRows] = await Promise.all([
      this.db.query<KnowledgeRow>(
        `SELECT DISTINCT ON (fact_key) id,fact_key,source_kind,payload_ciphertext,observed_at,valid_until,confidence,revision,created_at FROM rumo_nutrition_knowledge WHERE owner_id=$1 ORDER BY fact_key,revision DESC`,
        [userId],
      ),
      compact
        ? []
        : this.db.query<KnowledgeRow>(
            'SELECT id,fact_key,source_kind,payload_ciphertext,observed_at,valid_until,confidence,revision,created_at FROM rumo_nutrition_knowledge WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 200',
            [userId],
          ),
      this.db.query<MealRow>(
        'SELECT id,eaten_at,meal_type,payload_ciphertext,source_kind,created_at FROM rumo_nutrition_meals WHERE owner_id=$1 ORDER BY eaten_at DESC LIMIT $2',
        [userId, compact ? 12 : 100],
      ),
      this.db.query<PlanRow>(
        'SELECT id,plan_key,revision,status,depends_on,payload_ciphertext,rationale_ciphertext,confirmed_by_user,created_at FROM rumo_nutrition_plans WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 50',
        [userId],
      ),
      this.db.query<{ id: string; consumed_at: Date; payload_ciphertext: string }>(
        'SELECT id,consumed_at,payload_ciphertext FROM rumo_nutrition_hydration WHERE owner_id=$1 ORDER BY consumed_at DESC LIMIT 200',
        [userId],
      ),
      this.db.query<ProtectedRecordRow>(
        "SELECT id,recipe_key AS record_key,revision,status,payload_ciphertext,created_at FROM rumo_nutrition_recipes WHERE owner_id=$1 AND status='active' ORDER BY created_at DESC LIMIT 50",
        [userId],
      ),
      this.db.query<ProtectedRecordRow>(
        "SELECT id,list_key AS record_key,revision,status,payload_ciphertext,created_at FROM rumo_nutrition_shopping_lists WHERE owner_id=$1 AND status='active' ORDER BY created_at DESC LIMIT 50",
        [userId],
      ),
    ]);
    const knowledge = knowledgeRows.map((row) => ({
      ...row,
      value: this.open(row.payload_ciphertext, 'knowledge', row.id, row.revision),
      payload_ciphertext: undefined,
    }));
    const history = historyRows.map((row) => ({
      ...row,
      value: this.open(row.payload_ciphertext, 'knowledge', row.id, row.revision),
      payload_ciphertext: undefined,
    }));
    const meals = mealRows.map((row) => ({
      ...row,
      value: this.open<{ items: unknown[]; totals: Record<string, number>; confirmedEaten: boolean }>(
        row.payload_ciphertext,
        'meal',
        row.id,
        1,
      ),
      payload_ciphertext: undefined,
    }));
    const plans = planRows
      .filter((row) => !compact || row.status === 'active' || row.status === 'needs_review')
      .map((row) => ({
        ...row,
        value: this.open<{ title: string; content: string }>(row.payload_ciphertext, 'plan', row.id, row.revision),
        rationale: row.rationale_ciphertext
          ? this.open<{ value: string }>(row.rationale_ciphertext, 'plan-rationale', row.id, row.revision).value
          : null,
        payload_ciphertext: undefined,
        rationale_ciphertext: undefined,
      }));
    const hydration = hydrationRows.map((row) => ({
      id: row.id,
      consumed_at: row.consumed_at,
      value: this.open<{ amountMl: number; beverage: string }>(row.payload_ciphertext, 'hydration', row.id, 1),
    }));
    const recipes = recipeRows.map((row) => ({
      id: row.id,
      key: row.record_key,
      revision: row.revision,
      value: this.open<Record<string, unknown>>(row.payload_ciphertext, 'recipe', row.id, row.revision),
    }));
    const shoppingLists = listRows.map((row) => ({
      id: row.id,
      key: row.record_key,
      revision: row.revision,
      value: this.open<Record<string, unknown>>(row.payload_ciphertext, 'shopping-list', row.id, row.revision),
    }));

    return { knowledge, history, meals, plans, hydration, recipes, shoppingLists };
  }
  private open<T = unknown>(value: string, kind: string, id: string, revision: number): T {
    return openProtectedField<T>(value, { pluginId: 'rumo-nutrition', kind, recordId: id, revision, path: 'value' });
  }
  async grant(userId: string) {
    await this.db.query(
      'INSERT INTO rumo_nutrition_consents(owner_id,policy_version,revoked_at) VALUES($1,$2,NULL) ON CONFLICT(owner_id) DO UPDATE SET policy_version=$2,revoked_at=NULL,granted_at=now(),updated_at=now()',
      [userId, POLICY_VERSION],
    );
  }
  async revoke(userId: string) {
    await this.db.query('UPDATE rumo_nutrition_consents SET revoked_at=now(),updated_at=now() WHERE owner_id=$1', [
      userId,
    ]);
  }
  private async write<T>(userId: string, operation: (client: import('pg').PoolClient) => Promise<T>, deleting = false) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const consent = await client.query(
        'SELECT revoked_at FROM rumo_nutrition_consents WHERE owner_id=$1 FOR UPDATE',
        [userId],
      );
      if (!deleting && (!consent.rows[0] || consent.rows[0].revoked_at))
        this.invalid('Ative o consentimento de dados nutricionais no painel para acessar esse recurso.', 403);
      const result = await operation(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async knowledge(
    userId: string,
    { key, factValue, source, observed, validUntil, confidence }: ReturnType<Rules['knowledge']>,
  ) {
    return this.write(userId, async (client) => {
      const latest = (
        await client.query<{ id: string; revision: number }>(
          'SELECT id,revision FROM rumo_nutrition_knowledge WHERE owner_id=$1 AND fact_key=$2 ORDER BY revision DESC LIMIT 1 FOR UPDATE',
          [userId, key],
        )
      ).rows[0];
      const id = randomUUID(),
        revision = (latest?.revision || 0) + 1;
      const payload = sealProtectedField(
        { value: factValue },
        { pluginId: 'rumo-nutrition', kind: 'knowledge', recordId: id, revision, path: 'value' },
      );
      await client.query(
        'INSERT INTO rumo_nutrition_knowledge(id,owner_id,fact_key,source_kind,payload_ciphertext,observed_at,valid_until,confidence,revision,supersedes_id,accepted_by_user) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true)',
        [id, userId, key, source, payload, observed, validUntil, confidence, revision, latest?.id || null],
      );
      await client.query(
        'UPDATE rumo_nutrition_intake_questions SET answered_at=now(),answered_revision=$3,updated_at=now() WHERE owner_id=$1 AND fact_key=$2',
        [userId, key, revision],
      );
      await client.query(
        "UPDATE rumo_nutrition_plans SET status='needs_review' WHERE owner_id=$1 AND status='active' AND $2=ANY(depends_on)",
        [userId, key],
      );
    });
  }
  async meal(userId: string, { result, eatenAt, mealType, source }: ReturnType<Rules['meal']>) {
    const id = randomUUID(),
      payload = sealProtectedField(
        { items: result.items, totals: result.totals, confirmedEaten: true },
        { pluginId: 'rumo-nutrition', kind: 'meal', recordId: id, revision: 1, path: 'value' },
      );
    const inserted = await this.db.query(
      'INSERT INTO rumo_nutrition_meals(id,owner_id,eaten_at,meal_type,payload_ciphertext,source_kind) SELECT $1,$2,$3,$4,$5,$6 FROM rumo_nutrition_consents WHERE owner_id=$2 AND revoked_at IS NULL FOR UPDATE RETURNING id',
      [id, userId, eatenAt, mealType, payload, source],
    );
    if (!inserted.length) this.invalid('Consentimento nutricional indisponível.', 403);
    return id;
  }
  async hydration(userId: string, { amountMl, beverage, consumedAt }: ReturnType<Rules['hydration']>) {
    const id = randomUUID(),
      payload = sealProtectedField(
        { amountMl, beverage },
        { pluginId: 'rumo-nutrition', kind: 'hydration', recordId: id, revision: 1, path: 'value' },
      );
    const inserted = await this.db.query(
      'INSERT INTO rumo_nutrition_hydration(id,owner_id,consumed_at,payload_ciphertext) SELECT $1,$2,$3,$4 FROM rumo_nutrition_consents WHERE owner_id=$2 AND revoked_at IS NULL FOR UPDATE RETURNING id',
      [id, userId, consumedAt, payload],
    );
    if (!inserted.length) this.invalid('Consentimento nutricional indisponível.', 403);
    return id;
  }
  async recipe(userId: string, { key, value }: ReturnType<Rules['recipe']>) {
    return this.write(userId, async (client) => {
      const latest = (
        await client.query<{ id: string; revision: number }>(
          'SELECT id,revision FROM rumo_nutrition_recipes WHERE owner_id=$1 AND recipe_key=$2 ORDER BY revision DESC LIMIT 1 FOR UPDATE',
          [userId, key],
        )
      ).rows[0];
      const id = randomUUID(),
        revision = (latest?.revision || 0) + 1;
      const payload = sealProtectedField(value, {
        pluginId: 'rumo-nutrition',
        kind: 'recipe',
        recordId: id,
        revision,
        path: 'value',
      });
      await client.query(
        "UPDATE rumo_nutrition_recipes SET status='archived' WHERE owner_id=$1 AND recipe_key=$2 AND status='active'",
        [userId, key],
      );
      await client.query(
        "INSERT INTO rumo_nutrition_recipes(id,owner_id,recipe_key,revision,status,payload_ciphertext,supersedes_id) VALUES($1,$2,$3,$4,'active',$5,$6)",
        [id, userId, key, revision, payload, latest?.id || null],
      );
      return { id, revision };
    });
  }
  async shoppingList(userId: string, { key, title, items }: ReturnType<Rules['shoppingList']>) {
    return this.write(userId, async (client) => {
      const latest = (
        await client.query<{ id: string; revision: number }>(
          'SELECT id,revision FROM rumo_nutrition_shopping_lists WHERE owner_id=$1 AND list_key=$2 ORDER BY revision DESC LIMIT 1 FOR UPDATE',
          [userId, key],
        )
      ).rows[0];
      const id = randomUUID(),
        revision = (latest?.revision || 0) + 1;
      const payload = sealProtectedField(
        { title, items: items },
        { pluginId: 'rumo-nutrition', kind: 'shopping-list', recordId: id, revision, path: 'value' },
      );
      await client.query(
        "UPDATE rumo_nutrition_shopping_lists SET status='archived' WHERE owner_id=$1 AND list_key=$2 AND status='active'",
        [userId, key],
      );
      await client.query(
        "INSERT INTO rumo_nutrition_shopping_lists(id,owner_id,list_key,revision,status,payload_ciphertext,supersedes_id) VALUES($1,$2,$3,$4,'active',$5,$6)",
        [id, userId, key, revision, payload, latest?.id || null],
      );
      return { id, revision };
    });
  }
  async plan(userId: string, { planKey, title, content, dependsOn, rationaleText }: ReturnType<Rules['plan']>) {
    return this.write(userId, async (client) => {
      const latest = (
        await client.query<{ id: string; revision: number }>(
          'SELECT id,revision FROM rumo_nutrition_plans WHERE owner_id=$1 AND plan_key=$2 ORDER BY revision DESC LIMIT 1 FOR UPDATE',
          [userId, planKey],
        )
      ).rows[0];
      const id = randomUUID(),
        revision = (latest?.revision || 0) + 1;
      const payload = sealProtectedField(
        { title: title.trim(), content, dependsOn },
        { pluginId: 'rumo-nutrition', kind: 'plan', recordId: id, revision, path: 'value' },
      );
      const rationale = sealProtectedField(
        { value: rationaleText },
        { pluginId: 'rumo-nutrition', kind: 'plan-rationale', recordId: id, revision, path: 'value' },
      );
      await client.query(
        "INSERT INTO rumo_nutrition_plans(id,owner_id,plan_key,revision,status,depends_on,payload_ciphertext,rationale_ciphertext,supersedes_id) VALUES($1,$2,$3,$4,'draft',$5,$6,$7,$8)",
        [id, userId, planKey, revision, dependsOn, payload, rationale, latest?.id || null],
      );
      return { id, revision };
    });
  }
  async activate(userId: string, id: string, validate: Rules['activate']) {
    await this.write(userId, async (client) => {
      const row = (
        await client.query<{ plan_key: string; revision: number; status: string }>(
          'SELECT plan_key,revision,status FROM rumo_nutrition_plans WHERE id=$1 AND owner_id=$2 FOR UPDATE',
          [id, userId],
        )
      ).rows[0];
      validate(row?.status);
      await client.query(
        "UPDATE rumo_nutrition_plans SET status='archived' WHERE owner_id=$1 AND plan_key=$2 AND status='active'",
        [userId, row.plan_key],
      );
      await client.query(
        "UPDATE rumo_nutrition_plans SET status='active',confirmed_by_user=true WHERE id=$1 AND owner_id=$2",
        [id, userId],
      );
    });
  }
  async deleteData(userId: string) {
    await this.write(
      userId,
      async (client) => {
        for (const table of [
          'rumo_nutrition_intake_questions',
          'rumo_nutrition_hydration',
          'rumo_nutrition_recipes',
          'rumo_nutrition_shopping_lists',
          'rumo_nutrition_knowledge',
          'rumo_nutrition_meals',
          'rumo_nutrition_plans',
          'rumo_nutrition_consents',
        ])
          await client.query(`DELETE FROM ${table} WHERE owner_id=$1`, [userId]);
      },
      true,
    );
  }
  async questions(userId: string) {
    return await this.db.query<{ fact_key: string; last_asked_at: Date; answered_at: Date | null }>(
      'SELECT fact_key,last_asked_at,answered_at FROM rumo_nutrition_intake_questions WHERE owner_id=$1',
      [userId],
    );
  }
  async ask(userId: string, key: string) {
    const result = await this.db.query(
      "INSERT INTO rumo_nutrition_intake_questions(owner_id,fact_key,last_asked_at,asked_count) SELECT $1,$2,now(),1 FROM rumo_nutrition_consents WHERE owner_id=$1 AND revoked_at IS NULL FOR UPDATE ON CONFLICT(owner_id,fact_key) DO UPDATE SET last_asked_at=now(),asked_count=rumo_nutrition_intake_questions.asked_count+1,answered_at=NULL,updated_at=now() WHERE rumo_nutrition_intake_questions.answered_at IS NOT NULL OR rumo_nutrition_intake_questions.last_asked_at < now()-interval '30 days' RETURNING fact_key",
      [userId, key],
    );
    return result.length > 0;
  }
}
