import { calculateAnthropometrics } from '../domain/nutrition-calculations';
import {
  POLICY_VERSION,
  intakeQuestions,
  assertJsonObject,
  unwrapNutritionFactValue,
  nutritionRules,
  type Invalid,
} from '../domain/rumo-nutrition';
import type { NutritionAccess, NutritionStore, NutritionData, Catalog, Consent } from '../ports/rumo-nutrition';
export class NutritionUseCases {
  private readonly rules;
  constructor(
    private readonly store: NutritionStore,
    private readonly catalog: Catalog,
    private readonly access: NutritionAccess,
    private readonly enabled: (plugin: string) => boolean,
    private readonly invalid: Invalid,
  ) {
    this.rules = nutritionRules(invalid);
  }
  private async authorize(userId: string, permission: 'read' | 'write') {
    if (this.access.isProfileSimulation(userId))
      this.invalid('Dados nutricionais reais não são acessíveis durante a simulação de perfil.', 403);
    if (!this.enabled('rumo-nutrition')) this.invalid('Inteligência nutricional indisponível nesta instância.', 409);
    await this.access.require(userId, `plugin.rumo-nutrition.${permission}`);
  }
  private requireConsent(row: { granted_at: Date; revoked_at: Date | null } | null) {
    if (!row || row.revoked_at)
      this.invalid('Ative o consentimento de dados nutricionais no painel para acessar esse recurso.', 403);
  }

  async dashboard(userId: string): Promise<NutritionData> {
    await this.authorize(userId, 'read');
    const consent = await this.store.consent(userId);
    if (!consent || consent.revoked_at)
      return {
        consent: { granted: false, policy_version: POLICY_VERSION },
        knowledge: [],
        history: [],
        meals: [],
        plans: [],
        hydration: [],
        recipes: [],
        shoppingLists: [],
        metrics: null,
      };

    return this.read(userId, consent, false);
  }
  private async read(userId: string, consent: Consent, compact: boolean): Promise<NutritionData> {
    const { knowledge, history, meals, plans, hydration, recipes, shoppingLists } = await this.store.data(
      userId,
      compact,
    );
    const byKey = new Map(knowledge.map((row) => [row.fact_key, row]));
    const value = (key: string) => {
      const row = byKey.get(key);
      if (!row || (row.valid_until && row.valid_until.getTime() < Date.now())) return undefined;
      return unwrapNutritionFactValue(row.value);
    };
    const age = value('profile.age-years'),
      weight = value('anthropometry.weight-kg'),
      height = value('anthropometry.height-cm'),
      sex = value('profile.biological-sex');
    const metrics = calculateAnthropometrics({
      ageYears: typeof age === 'number' ? age : undefined,
      weightKg: typeof weight === 'number' ? weight : undefined,
      heightCm: typeof height === 'number' ? height : undefined,
      biologicalSex: sex === 'female' || sex === 'male' ? sex : undefined,
    });
    return {
      consent: { granted: true, granted_at: consent.granted_at, policy_version: consent.policy_version },
      knowledge,
      history,
      meals,
      plans,
      hydration,
      recipes,
      shoppingLists,
      metrics,
    };
  }
  async setConsent(userId: string, body: unknown) {
    await this.authorize(userId, 'write');
    assertJsonObject(body, this.invalid);
    if (Object.keys(body).some((key) => key !== 'granted') || typeof body.granted !== 'boolean')
      this.invalid('Informe se deseja ativar ou revogar o consentimento.');
    if (body.granted) {
      await this.store.grant(userId);
      await this.access.audit(userId, 'nutrition.consent.granted', POLICY_VERSION, { type: 'nutrition', id: userId });
      return { granted: true, policy_version: POLICY_VERSION };
    }
    await this.store.revoke(userId);
    await this.access.audit(userId, 'nutrition.consent.revoked', POLICY_VERSION, { type: 'nutrition', id: userId });
    return { granted: false, policy_version: POLICY_VERSION };
  }
  async addKnowledge(userId: string, body: unknown) {
    await this.authorize(userId, 'write');
    this.requireConsent(await this.store.consent(userId));
    assertJsonObject(body, this.invalid);
    const input = this.rules.knowledge(body);
    const { key } = input;
    await this.store.knowledge(userId, input);
    await this.access.audit(userId, 'nutrition.knowledge.added', key, { type: 'nutrition', id: userId });
    return this.dashboard(userId);
  }
  async addMeal(userId: string, body: unknown) {
    await this.authorize(userId, 'write');
    this.requireConsent(await this.store.consent(userId));
    assertJsonObject(body, this.invalid);
    const input = this.rules.meal(body);
    const { result, eatenAt, mealType } = input;
    const id = await this.store.meal(userId, input);
    await this.access.audit(userId, 'nutrition.meal.logged', id, { type: 'nutrition', id: userId });
    return { id, eaten_at: eatenAt, meal_type: mealType, totals: result.totals };
  }
  async addHydration(userId: string, body: unknown) {
    await this.authorize(userId, 'write');
    this.requireConsent(await this.store.consent(userId));
    assertJsonObject(body, this.invalid);
    const input = this.rules.hydration(body);
    const { amountMl, beverage, consumedAt } = input;
    const id = await this.store.hydration(userId, input);
    await this.access.audit(userId, 'nutrition.hydration.logged', id, { type: 'nutrition', id: userId });
    return { id, consumed_at: consumedAt, amount_ml: amountMl, beverage };
  }
  async addRecipe(userId: string, body: unknown) {
    await this.authorize(userId, 'write');
    this.requireConsent(await this.store.consent(userId));
    assertJsonObject(body, this.invalid);
    const input = this.rules.recipe(body);
    const { key, value } = input;
    const { id, revision } = await this.store.recipe(userId, input);
    await this.access.audit(userId, 'nutrition.recipe.saved', id, { type: 'nutrition', id: userId });
    return { id, key, revision, nutrition: value.nutrition };
  }
  async addShoppingList(userId: string, body: unknown) {
    await this.authorize(userId, 'write');
    this.requireConsent(await this.store.consent(userId));
    assertJsonObject(body, this.invalid);
    const input = this.rules.shoppingList(body);
    const { key } = input;
    const { id, revision } = await this.store.shoppingList(userId, input);
    await this.access.audit(userId, 'nutrition.shopping-list.saved', id, { type: 'nutrition', id: userId });
    return { id, key, revision };
  }
  async addPlan(userId: string, body: unknown) {
    await this.authorize(userId, 'write');
    this.requireConsent(await this.store.consent(userId));
    assertJsonObject(body, this.invalid);
    const input = this.rules.plan(body);
    const { planKey } = input;
    const { id, revision } = await this.store.plan(userId, input);
    await this.access.audit(userId, 'nutrition.plan.drafted', id, { type: 'nutrition', id: userId });
    return { id, key: planKey, revision, status: 'draft', confirmed_by_user: false };
  }
  async activatePlan(userId: string, id: string) {
    await this.authorize(userId, 'write');
    this.requireConsent(await this.store.consent(userId));
    if (!/^[0-9a-f-]{36}$/i.test(id)) this.invalid('Plano inválido.');
    await this.store.activate(userId, id, this.rules.activate);
    await this.access.audit(userId, 'nutrition.plan.activated', id, { type: 'nutrition', id: userId });
    return { id, status: 'active', confirmed_by_user: true };
  }

  async deleteData(userId: string) {
    if (this.access.isProfileSimulation(userId))
      this.invalid('Dados nutricionais reais não podem ser excluídos durante a simulação de perfil.', 403);
    await this.access.require(userId, 'plugin.rumo-nutrition.write');
    await this.store.deleteData(userId);
    await this.access.audit(userId, 'nutrition.data.deleted', userId, { type: 'nutrition', id: userId });
    return { deleted: true };
  }

  async queryContext(userId: string) {
    await this.authorize(userId, 'read');
    const consent = await this.store.consent(userId);
    if (!consent || consent.revoked_at)
      return {
        consent_required: true,
        known_facts: [],
        unknown_fields: ['perfil individual'],
        recent_meals: [],
        active_plans: [],
        hydration: [],
        recipes: [],
        shopping_lists: [],
        next_questions: [],
      };
    const data = await this.read(userId, consent, true);
    const known_facts = data.knowledge
      .filter((fact) => !fact.valid_until || new Date(fact.valid_until).getTime() >= Date.now())
      .map((fact) => ({
        key: fact.fact_key,
        source: fact.source_kind,
        observed_at: fact.observed_at,
        confidence: fact.confidence,
        value: fact.value,
      }));
    const keys = new Set(known_facts.map((fact) => fact.key));
    const unknown_fields = intakeQuestions.map((item) => item.key).filter((key) => !keys.has(key));
    const questionState = await this.store.questions(userId);
    const state = new Map<string, { fact_key: string; last_asked_at: Date; answered_at: Date | null }>(
      questionState.map((item) => [item.fact_key, item]),
    );
    const next_questions = intakeQuestions
      .filter(
        (item) =>
          unknown_fields.includes(item.key) &&
          (!state.has(item.key) ||
            state.get(item.key)!.answered_at ||
            Date.now() - new Date(state.get(item.key)!.last_asked_at).getTime() > 30 * 86400000),
      )
      .slice(0, 1);
    if (next_questions.length && !(await this.store.ask(userId, next_questions[0].key))) next_questions.pop();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const hydration_today_ml = data.hydration
      .filter((item) => new Date(item.consumed_at).getTime() >= today.getTime())
      .reduce((sum, item) => sum + item.value.amountMl, 0);
    return {
      consent_required: false,
      known_facts,
      unknown_fields,
      next_questions,
      recent_meals: data.meals.slice(0, 12),
      hydration_today_ml,
      active_recipes: data.recipes.map((item) => ({ key: item.key, title: item.value.title })),
      shopping_lists: data.shoppingLists.map((item) => ({ key: item.key, title: item.value.title })),
      active_plans: data.plans.filter((plan) => plan.status === 'active'),
      plans_for_review: data.plans.filter((plan) => plan.status === 'needs_review'),
      metrics: data.metrics,
      safety:
        'Dados pessoais não confirmados permanecem desconhecidos. Não diagnostique, não prescreva tratamento, não registre consumo inferido e solicite confirmação antes de qualquer alteração. Perguntas feitas ficam em pausa por 30 dias; pergunte só quando forem relevantes e respeite a recusa.',
    };
  }

  async lookupFood(question: string) {
    const quantityMatch = question.match(/\b(\d+(?:[.,]\d+)?)\s*(kg|g|gramas?|quilo(?:s)?)\b/i);
    const quantity = quantityMatch
      ? Number(quantityMatch[1].replace(',', '.')) * (/kg|quilo/i.test(quantityMatch[2]) ? 1000 : 1)
      : null;
    const localFoods = this.catalog.local(question, 5);
    if (localFoods.length)
      return {
        available: true,
        query: question.slice(0, 100),
        source: 'Tabela Brasileira de Composição de Alimentos (TACO)',
        attribution:
          'NEPA/UNICAMP. Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição revisada e ampliada. Campinas, 2011.',
        note: 'Candidatos por correspondência textual; confirme alimento, corte, parte comestível e preparo. Valores ausentes ou traços não foram convertidos em zero.',
        results: localFoods.map((food) => ({
          ...food,
          requested_quantity_g: quantity,
          nutrients_for_requested_quantity:
            quantity === null
              ? null
              : Object.fromEntries(
                  Object.entries(food.nutrientsPer100g).map(([key, value]) => [
                    key,
                    {
                      value: Math.round(((Number(value) * quantity) / 100) * 10) / 10,
                      unit: key.endsWith('Mg')
                        ? 'mg'
                        : key.endsWith('Mcg')
                          ? 'mcg'
                          : key.endsWith('Kcal')
                            ? 'kcal'
                            : key.endsWith('Kj')
                              ? 'kJ'
                              : key.endsWith('Percent')
                                ? '%'
                                : 'g',
                    },
                  ]),
                ),
        })),
      };
    const stop = new Set([
      'se',
      'eu',
      'comer',
      'como',
      'agora',
      'isso',
      'pode',
      'afetar',
      'minha',
      'saude',
      'saúde',
      'nutricional',
      'alimento',
      'alimentos',
      'grama',
      'gramas',
      'g',
      'kg',
      'de',
      'do',
      'da',
      'um',
      'uma',
      'o',
      'a',
      'e',
      'qual',
      'quais',
      'calcule',
      'calcular',
      'consumir',
      'consumo',
      'uma',
      'porcao',
      'porção',
    ]);
    const query = question
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:g|kg|gramas?|quilo(?:s)?)\b/gi, ' ')
      .replace(/[^a-zA-Z0-9 -]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length > 1 && !stop.has(token.toLowerCase()))
      .slice(0, 8)
      .join(' ')
      .slice(0, 100);
    if (query.length < 2)
      return {
        available: false,
        reason: 'Informe o nome do alimento para consultar a composição nutricional.',
        results: [],
      };
    const result = await this.catalog.remote(query);
    if ('reason' in result) return { available: false, reason: result.reason, results: [] };
    const payload = result.payload;
    const nutrients = new Map([
      ['Energy', 'energyKcal'],
      ['Energy (Atwater General Factors)', 'energyKcal'],
      ['Protein', 'proteinG'],
      ['Carbohydrate, by difference', 'carbohydrateG'],
      ['Total lipid (fat)', 'fatG'],
      ['Fiber, total dietary', 'fiberG'],
      ['Sodium, Na', 'sodiumMg'],
      ['Calcium, Ca', 'calciumMg'],
      ['Iron, Fe', 'ironMg'],
      ['Potassium, K', 'potassiumMg'],
      ['Magnesium, Mg', 'magnesiumMg'],
      ['Vitamin C, total ascorbic acid', 'vitaminCMg'],
      ['Vitamin D (D2 + D3)', 'vitaminDMcg'],
      ['Vitamin B-12', 'vitaminB12Mcg'],
      ['Cholesterol', 'cholesterolMg'],
      ['Fatty acids, total saturated', 'saturatedFatG'],
    ]);
    const results = (payload.foods || []).slice(0, 5).map((food) => {
      const values: Record<string, { value: number; unit: string }> = {};
      for (const item of food.foodNutrients || []) {
        const name = nutrients.get(item.nutrientName || '');
        if (name && typeof item.value === 'number' && Number.isFinite(item.value))
          values[name] = { value: item.value, unit: item.unitName || '' };
      }
      const forQuantity =
        quantity === null
          ? null
          : Object.fromEntries(
              Object.entries(values).map(([key, item]) => [
                key,
                { value: Math.round(((item.value * quantity) / 100) * 10) / 10, unit: item.unit },
              ]),
            );
      return {
        id: food.fdcId,
        name: food.description,
        source: 'USDA FoodData Central',
        data_type: food.dataType,
        basis: 'por 100 g (verifique alimento, corte e preparo)',
        requested_quantity_g: quantity,
        nutrients_per_100g: values,
        nutrients_for_requested_quantity: forQuantity,
      };
    });
    return {
      available: true,
      query,
      source: 'USDA FoodData Central',
      attribution: 'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. Dados CC0 1.0.',
      note: 'Os resultados são candidatos por aproximação textual. Confirme identidade, corte, estado e preparo antes de interpretar; valores ausentes não significam zero.',
      results,
    };
  }

  async searchFoodCatalog(userId: string, question: string) {
    await this.authorize(userId, 'read');
    const safeQuestion = question.trim().slice(0, 200);
    if (!safeQuestion) this.invalid('Informe o alimento que deseja consultar.');
    return this.lookupFood(safeQuestion);
  }
}
