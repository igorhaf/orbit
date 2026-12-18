import type { AssistantPluginDefinition } from "./rumo-assistant.contract";

export const rumoNutritionPlugin: AssistantPluginDefinition = {
  id: "rumo-nutrition",
  name: "Inteligência nutricional",
  version: "1.0.0",
  parentPlugin: "rumo-assistant",
  dependencies: ["rumo-assistant", "prompts", "ai"],
  scope: "account",
  description: "Perfil nutricional pessoal, diário alimentar, indicadores determinísticos e estratégias versionadas.",
  capabilities: [
    { id: "read", name: "Consultar dados nutricionais próprios", permissions: ["plugin.rumo-nutrition.read"] },
    { id: "write", name: "Gerenciar dados nutricionais próprios", permissions: ["plugin.rumo-nutrition.write"] },
  ],
  assistantTools: [{
    id: "individual-context", name: "Contexto nutricional individual", domain: "nutrition", description: "Consulta seletivamente somente o conhecimento nutricional do próprio usuário, medidas com origem/data, refeições, hidratação, receitas, listas de compras, lacunas prioritárias e estratégias confirmadas. Exige consentimento vigente.",
    keywords: ["nutrição", "nutricao", "nutricional", "alimentação", "alimentacao", "alimento", "comer", "refeição", "refeicao", "caloria", "calorias", "proteína", "proteina", "carboidrato", "gordura", "fibra", "hidratação", "hidratacao", "dieta", "plano alimentar", "anamnese", "peso", "medidas", "suplemento", "alergia", "intolerância", "intolerancia", "exame", "sono", "atividade física", "atividade fisica"],
    permissions: ["plugin.rumo-nutrition.read"], readOnly: true,
    inputSchema: { type: "object", properties: { question: { type: "string", minLength: 1, maxLength: 4000 } }, required: ["question"], additionalProperties: false },
    outputSchema: { type: "object", properties: { consent_required: { type: "boolean" }, known_facts: { type: "array" }, unknown_fields: { type: "array" }, next_questions: { type: "array" }, recent_meals: { type: "array" }, active_plans: { type: "array" }, hydration_today_ml: { type: "number" }, active_recipes: { type: "array" }, shopping_lists: { type: "array" }, metrics: { type: ["object", "null"] }, safety: { type: "string" } }, required: ["consent_required", "known_facts", "unknown_fields", "recent_meals", "active_plans", "safety"], additionalProperties: true }, maxOutputBytes: 16000,
    async execute(_input, context) {
      const nutrition = context.services?.nutrition as { queryContext(userId: string): Promise<unknown> } | undefined;
      if (!nutrition || !context.userId) throw new Error("Consulta nutricional indisponível.");
      return nutrition.queryContext(context.userId);
    },
  }, {
    id: "food-composition", name: "Composição nutricional do alimento", domain: "nutrition", description: "Consulta composição por 100 g na tabela brasileira TACO local e, quando não há correspondência, na USDA FoodData Central configurada no servidor. Exibe a fonte e exige confirmar alimento, corte, parte comestível e preparo; não determina efeito clínico individual.",
    keywords: ["bife", "frango", "carne", "peixe", "arroz", "feijão", "feijao", "alimento", "alimentos", "composição", "composicao", "nutrientes", "calorias", "proteína", "proteina", "porção", "porcao", "gramas", "tabela nutricional"],
    permissions: ["plugin.rumo-nutrition.read"], readOnly: true,
    inputSchema: { type: "object", properties: { question: { type: "string", minLength: 1, maxLength: 4000 } }, required: ["question"], additionalProperties: false },
    outputSchema: { type: "object", properties: { available: { type: "boolean" }, reason: { type: "string" }, results: { type: "array" }, source: { type: "string" }, attribution: { type: "string" } }, required: ["available"], additionalProperties: true }, maxOutputBytes: 9000,
    async execute(input, context) {
      const nutrition = context.services?.nutrition as { lookupFood(question: string): Promise<unknown> } | undefined;
      if (!nutrition) throw new Error("Consulta à composição de alimentos indisponível.");
      return nutrition.lookupFood(String(input.question));
    },
  }],
  contributions: { navigation: [{ id: "rumo-nutrition", label: "Saúde alimentar", href: "/nutrition", permission: "plugin.rumo-nutrition.read", order: 36, group: { id: "personal", label: "Pessoal", order: 15 } }] },
  handlesRoute: path => /^\/nutrition(?:\/|$)/.test(path),
  routePermission: (_path, method) => `plugin.rumo-nutrition.${["GET", "HEAD"].includes(method) ? "read" : "write"}`,
};
