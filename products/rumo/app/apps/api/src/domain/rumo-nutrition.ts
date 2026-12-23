import { calculateMealNutrition, type NutritionFoodInput } from './nutrition-calculations';
export type Invalid = (message: string, status?: number) => never;
export const POLICY_VERSION = '2026-12-16.v1';
const factKeyPattern = /^[a-z][a-z0-9_.-]{1,79}$/;
const jsonObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));
export function unwrapNutritionFactValue(encryptedPayloadValue: unknown): unknown {
  if (!jsonObject(encryptedPayloadValue) || !Object.hasOwn(encryptedPayloadValue, 'value')) return undefined;
  const fact = encryptedPayloadValue.value;
  return jsonObject(fact) && Object.hasOwn(fact, 'value') ? fact.value : fact;
}
export function assertJsonObject(value: unknown, invalid: Invalid): asserts value is Record<string, unknown> {
  if (!jsonObject(value)) invalid('Envie um objeto JSON válido.');
}
const isoDate = (value: unknown): Date | null => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value)
  )
    return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};
export const intakeQuestions: Array<{ key: string; label: string }> = [
  { key: 'profile.age-years', label: 'faixa etária' },
  { key: 'habits.food-preferences', label: 'preferências alimentares' },
  { key: 'habits.food-restrictions', label: 'restrições e intolerâncias' },
  { key: 'history.allergies', label: 'alergias relevantes' },
  { key: 'habits.activity-level', label: 'rotina de atividade física' },
  { key: 'habits.sleep', label: 'rotina de sono' },
  { key: 'habits.hydration', label: 'hábitos de hidratação' },
  { key: 'context.budget', label: 'orçamento e disponibilidade alimentar' },
  { key: 'goals.nutrition', label: 'objetivo nutricional' },
];

export function nutritionRules(invalid: Invalid) {
  return {
    knowledge(body: Record<string, unknown>) {
      if (
        !jsonObject(body) ||
        Object.keys(body).some(
          (key) =>
            !['key', 'value', 'source', 'observedAt', 'validUntil', 'confidence', 'acceptedByUser'].includes(key),
        )
      )
        invalid('Informação nutricional inválida.');
      const key = typeof body.key === 'string' ? body.key.trim() : '';
      if (
        !factKeyPattern.test(key) ||
        !jsonObject(body.value) ||
        typeof body.source !== 'string' ||
        !['user_declared', 'measured', 'professional', 'goal', 'ai_inference'].includes(body.source)
      )
        invalid('Informe uma chave, um valor estruturado e uma origem permitida.');
      const factValue = jsonObject(body.value) ? body.value : invalid('O valor nutricional precisa ser estruturado.');
      if (body.source === 'ai_inference' && body.acceptedByUser !== true)
        invalid('Uma hipótese do agente só pode ser registrada após sua confirmação explícita.');
      if (JSON.stringify(factValue).length > 10000) invalid('O valor excede o limite permitido.');
      const fieldValue = factValue.value;
      if (
        key === 'profile.age-years' &&
        (typeof fieldValue !== 'number' || !Number.isInteger(fieldValue) || fieldValue < 0 || fieldValue > 120)
      )
        invalid('Idade deve ser um número inteiro entre 0 e 120.');
      if (key === 'anthropometry.weight-kg' && (typeof fieldValue !== 'number' || fieldValue < 1 || fieldValue > 500))
        invalid('Peso deve estar entre 1 e 500 kg.');
      if (key === 'anthropometry.height-cm' && (typeof fieldValue !== 'number' || fieldValue < 50 || fieldValue > 280))
        invalid('Altura deve estar entre 50 e 280 cm.');
      if (
        key === 'profile.biological-sex' &&
        !(typeof fieldValue === 'string' && ['female', 'male', 'not_provided'].includes(fieldValue))
      )
        invalid('Use female, male ou not_provided; a informação é opcional.');
      const observed = body.observedAt === undefined ? new Date() : isoDate(body.observedAt);
      const validUntil = body.validUntil === undefined || body.validUntil === null ? null : isoDate(body.validUntil);
      if (!observed || (body.validUntil !== undefined && body.validUntil !== null && !validUntil))
        invalid('Data de observação ou validade inválida.');
      const confidence = body.confidence === undefined || body.confidence === null ? null : Number(body.confidence);
      if (confidence !== null && (!Number.isFinite(confidence) || confidence < 0 || confidence > 1))
        invalid('Confiança deve estar entre 0 e 1.');

      return { key, factValue, source: body.source, observed, validUntil, confidence };
    },
    meal(body: Record<string, unknown>) {
      if (
        !jsonObject(body) ||
        Object.keys(body).some((key) => !['eatenAt', 'mealType', 'confirmedEaten', 'foods'].includes(key)) ||
        body.confirmedEaten !== true ||
        !Array.isArray(body.foods) ||
        body.foods.length < 1 ||
        body.foods.length > 40
      )
        invalid('Confirme que os alimentos foram consumidos e informe itens válidos.');
      const eatenAt = body.eatenAt === undefined ? new Date() : isoDate(body.eatenAt);
      if (
        !eatenAt ||
        typeof body.mealType !== 'string' ||
        !['breakfast', 'lunch', 'dinner', 'snack', 'other'].includes(body.mealType)
      )
        invalid('Data ou tipo de refeição inválido.');
      const foods = body.foods as NutritionFoodInput[];
      let result: ReturnType<typeof calculateMealNutrition> = { totals: {}, items: [] };
      try {
        result = calculateMealNutrition(foods);
      } catch (error) {
        invalid(error instanceof Error ? error.message : 'Dados nutricionais inválidos.');
      }

      return {
        result,
        eatenAt,
        mealType: body.mealType,
        source: foods.every((food) => food.source.toLowerCase().includes('taco')) ? 'food_database' : 'user_entered',
      };
    },
    hydration(body: Record<string, unknown>) {
      const amountMl = Number(body.amountMl),
        beverage = typeof body.beverage === 'string' ? body.beverage.trim() : 'água';
      const consumedAt = body.consumedAt === undefined ? new Date() : isoDate(body.consumedAt);
      if (
        Object.keys(body).some((key) => !['amountMl', 'beverage', 'consumedAt'].includes(key)) ||
        !Number.isFinite(amountMl) ||
        amountMl < 1 ||
        amountMl > 5000 ||
        !beverage ||
        beverage.length > 80 ||
        !consumedAt
      )
        invalid('Informe volume entre 1 e 5.000 ml, bebida e data válidos.');

      return { amountMl, beverage, consumedAt };
    },
    recipe(body: Record<string, unknown>) {
      const key = typeof body.key === 'string' ? body.key.trim() : '',
        title = typeof body.title === 'string' ? body.title.trim() : '';
      const foods = body.foods as NutritionFoodInput[];
      if (
        Object.keys(body).some((field) => !['key', 'title', 'foods', 'steps', 'servings'].includes(field)) ||
        !factKeyPattern.test(key) ||
        !title ||
        title.length > 160 ||
        !Array.isArray(foods) ||
        foods.length < 1 ||
        foods.length > 40 ||
        !Array.isArray(body.steps) ||
        body.steps.length > 40 ||
        body.steps.some((step) => typeof step !== 'string' || step.length > 1000) ||
        (body.servings !== undefined &&
          (!Number.isFinite(Number(body.servings)) || Number(body.servings) < 1 || Number(body.servings) > 100))
      )
        invalid('Receita inválida: informe ingredientes com dados nutricionais, etapas e porções.');
      let totals: ReturnType<typeof calculateMealNutrition> = { totals: {}, items: [] };
      try {
        totals = calculateMealNutrition(foods);
      } catch (error) {
        invalid(error instanceof Error ? error.message : 'Ingredientes inválidos.');
      }
      const value = {
        title,
        foods: totals.items,
        steps: body.steps,
        servings: Number(body.servings || 1),
        nutrition: totals.totals,
      };

      return { key, value };
    },
    shoppingList(body: Record<string, unknown>) {
      const key = typeof body.key === 'string' ? body.key.trim() : '',
        title = typeof body.title === 'string' ? body.title.trim() : '';
      if (
        Object.keys(body).some((field) => !['key', 'title', 'items'].includes(field)) ||
        !factKeyPattern.test(key) ||
        !title ||
        title.length > 160 ||
        !Array.isArray(body.items) ||
        body.items.length < 1 ||
        body.items.length > 200 ||
        body.items.some(
          (item) =>
            !jsonObject(item) ||
            typeof item.name !== 'string' ||
            !item.name.trim() ||
            item.name.length > 160 ||
            (item.quantity !== undefined &&
              typeof item.quantity !== 'string' &&
              (typeof item.quantity !== 'number' || !Number.isFinite(item.quantity) || item.quantity < 0)),
        )
      )
        invalid('Lista de compras inválida.');

      return { key, title, items: body.items };
    },
    plan(body: Record<string, unknown>) {
      const planKey = typeof body.key === 'string' ? body.key : '',
        title = typeof body.title === 'string' ? body.title : '',
        content = typeof body.content === 'string' ? body.content : '',
        rationaleText = typeof body.rationale === 'string' ? body.rationale : '';
      if (
        Object.keys(body).some((key) => !['key', 'title', 'content', 'rationale', 'dependsOn'].includes(key)) ||
        !factKeyPattern.test(planKey) ||
        !title.trim() ||
        !content.trim() ||
        title.length > 160 ||
        content.length > 12000 ||
        typeof body.rationale !== 'string' ||
        rationaleText.length > 4000 ||
        (body.dependsOn !== undefined &&
          (!Array.isArray(body.dependsOn) ||
            body.dependsOn.length > 40 ||
            body.dependsOn.some((value) => typeof value !== 'string' || !factKeyPattern.test(value))))
      )
        invalid('Estratégia nutricional inválida.');
      const dependsOn = [...new Set((body.dependsOn as string[] | undefined) || [])];

      return { planKey, title, content, dependsOn, rationaleText };
    },
    activate(status: string | undefined) {
      if (!status) invalid('Plano não encontrado.', 404);
      if (status !== 'draft') invalid('Somente rascunhos podem ser confirmados.', 409);
    },
  };
}
