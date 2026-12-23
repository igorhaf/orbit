import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';
import { Db } from '../db';
import { RumoNutritionService } from './rumo-nutrition';
import { NutritionRepository } from '../infrastructure/rumo-nutrition';
import { nutritionRules } from '../domain/rumo-nutrition';

const invalid = (message: string): never => {
  throw Error(message);
};
const rules = nutritionRules(invalid);
test('source arrays cannot bypass acceptance of AI inferences', () => {
  for (const source of ['ai_inference', ['ai_inference']])
    assert.throws(() => rules.knowledge({ key: 'goals.nutrition', value: { value: 'test' }, source }));
});
const directory = process.env.ORBIT_REGRESSION_DATA_DIRECTORY;
test(
  'isolated PostgreSQL serializes revisions, limits context and checks current consent on insert',
  { skip: !directory || !process.env.DATABASE_URL },
  async () => {
    const schema = 'nutrition_' + randomUUID().replaceAll('-', '');
    const admin = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const db = new Db();
    const prior = process.env.ORBIT_DATA_ENCRYPTION_KEY;
    let created = false;
    try {
      assert.equal((await admin.query("SELECT current_setting('data_directory') dir")).rows[0].dir, directory);
      await admin.query('CREATE SCHEMA ' + schema);
      created = true;
      await db.pool.end();
      db.pool = new Pool({ connectionString: process.env.DATABASE_URL, options: '-c search_path=' + schema, max: 4 });
      process.env.ORBIT_DATA_ENCRYPTION_KEY = randomUUID();
      await db.query('CREATE TABLE users(id uuid PRIMARY KEY)');
      for (const file of ['262_prompt_assistant_sessions', '263_rumo_nutrition'])
        await db.query(await readFile(join(__dirname, '../../sql/migrations/' + file + '.sql'), 'utf8'));
      const owner = randomUUID(),
        other = randomUUID();
      await db.query('INSERT INTO users VALUES ($1),($2)', [owner, other]);
      const access = { isProfileSimulation: () => false, require: async () => {}, audit: async () => {} };
      const service = new RumoNutritionService(db, access as never, { isEnabled: () => true } as never);
      const store = new NutritionRepository(db, invalid);
      assert.equal((await service.queryContext(owner)).consent_required, true);
      for (const user of [owner, other]) await service.setConsent(user, { granted: true });
      const key = 'goals.nutrition';
      await Promise.all(
        [1, 2].map((value) => service.addKnowledge(owner, { key, value: { value }, source: 'user_declared' })),
      );
      const dash = await service.dashboard(owner);
      assert.equal(dash.history.length, 2);
      assert.equal(dash.knowledge[0].revision, 2);
      const plan = await service.addPlan(owner, {
        key: 'food.plan',
        title: 'Test',
        content: 'test',
        rationale: 'test',
        dependsOn: [key],
      });
      await assert.rejects(service.activatePlan(other, plan.id), /não encontrado/);
      await service.activatePlan(owner, plan.id);
      await service.addKnowledge(owner, { key, value: { value: 3 }, source: 'measured' });
      const foods = [{ name: 'teste', grams: 100, source: 'TACO', nutrientsPer100g: { proteinG: 1 } }];
      await service.addRecipe(owner, { key: 'recipe.test', title: 'Teste', foods, steps: [] });
      await service.addShoppingList(owner, { key: 'list.test', title: 'Lista', items: [{ name: 'teste' }] });
      for (let i = 0; i < 13; i++) await service.addMeal(owner, { foods, confirmedEaten: true, mealType: 'lunch' });
      await service.addHydration(owner, { amountMl: 350 });
      const slim = await store.data(owner, true);
      assert.equal(slim.history.length, 0);
      assert.equal(slim.meals.length, 12);
      assert.equal((await service.dashboard(owner)).meals.length, 13);
      const context = await service.queryContext(owner);
      assert.equal(context.plans_for_review?.length, 1);
      assert.equal(context.active_recipes?.length, 1);
      assert.equal(context.shopping_lists.length, 1);
      assert.equal((await service.dashboard(other)).meals.length, 0);
      assert.deepEqual(
        (await Promise.all([store.ask(owner, 'test.question'), store.ask(owner, 'test.question')])).sort(),
        [false, true],
      );
      const pending = rules.hydration({ amountMl: 200 });
      const client = await db.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('UPDATE rumo_nutrition_consents SET revoked_at=now() WHERE owner_id=$1', [owner]);
        // The preflight still sees granted consent while the revocation holds the row lock.
        assert.equal((await store.consent(owner))?.revoked_at, null);
        const rejected = assert.rejects(store.hydration(owner, pending), /consentimento/i);
        await client.query('COMMIT');
        await rejected;
      } finally {
        await client.query('ROLLBACK');
        client.release();
      }
      assert.equal(
        (await db.one('SELECT count(*)::int n FROM rumo_nutrition_hydration WHERE owner_id=$1', [owner]))?.n,
        1,
      );
      await service.setConsent(owner, { granted: false });
      await assert.rejects(store.hydration(owner, pending), /consentimento/i);
      await assert.rejects(
        store.knowledge(owner, rules.knowledge({ key, value: { value: 4 }, source: 'measured' })),
        /consentimento/i,
      );
      assert.equal(await store.ask(owner, 'test.after'), false);
      assert.equal((await service.queryContext(owner)).consent_required, true);
      await service.deleteData(owner);
      assert.equal(await store.consent(owner), null);
      assert.ok(await store.consent(other));
    } finally {
      if (prior === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY;
      else process.env.ORBIT_DATA_ENCRYPTION_KEY = prior;
      await db.pool.end();
      try {
        if (created) await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
      } finally {
        await admin.end();
      }
    }
  },
);
