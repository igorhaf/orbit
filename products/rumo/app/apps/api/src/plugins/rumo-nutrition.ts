import { Body, Controller, Get, HttpException, Inject, Injectable, Optional, Param, Patch, Post, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { randomUUID } from "node:crypto";
import { Db } from "../db";
import { AccessService, type AccessRequest } from "../access/access";
import { INTEGRATION_OBSERVER, observedJsonRequest, type IntegrationObserver } from "./integration-observation";
import { PluginRegistry } from "../execution/registries";
import { openProtectedField, sealProtectedField } from "../data-protector";
import { calculateAnthropometrics, calculateMealNutrition, searchTacoFoods, type NutritionFoodInput } from "./nutrition-engine";

const POLICY_VERSION = "2026-12-16.v1";
const factKeyPattern = /^[a-z][a-z0-9_.-]{1,79}$/;
const invalid = (message: string, status = 400): never => { throw new HttpException({ message }, status); };
const jsonObject = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === "object" && !Array.isArray(value));
export function unwrapNutritionFactValue(encryptedPayloadValue: unknown): unknown {
  if (!jsonObject(encryptedPayloadValue) || !Object.hasOwn(encryptedPayloadValue, "value")) return undefined;
  const fact = encryptedPayloadValue.value;
  return jsonObject(fact) && Object.hasOwn(fact, "value") ? fact.value : fact;
}
function assertJsonObject(value: unknown): asserts value is Record<string, unknown> { if (!jsonObject(value)) invalid("Envie um objeto JSON válido."); }
const isoDate = (value: unknown): Date | null => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

type KnowledgeRow = { id: string; fact_key: string; source_kind: string; payload_ciphertext: string; observed_at: Date | null; valid_until: Date | null; confidence: number | null; revision: number; created_at: Date };
type PlanRow = { id: string; plan_key: string; revision: number; status: string; depends_on: string[]; payload_ciphertext: string; rationale_ciphertext: string | null; confirmed_by_user: boolean; created_at: Date };
type MealRow = { id: string; eaten_at: Date; meal_type: string; payload_ciphertext: string; source_kind: string; created_at: Date };
type ProtectedRecordRow = { id: string; revision: number; status: string; payload_ciphertext: string; created_at: Date; record_key: string };
const intakeQuestions: Array<{ key: string; label: string }> = [
  { key: "profile.age-years", label: "faixa etária" }, { key: "habits.food-preferences", label: "preferências alimentares" },
  { key: "habits.food-restrictions", label: "restrições e intolerâncias" }, { key: "history.allergies", label: "alergias relevantes" },
  { key: "habits.activity-level", label: "rotina de atividade física" }, { key: "habits.sleep", label: "rotina de sono" },
  { key: "habits.hydration", label: "hábitos de hidratação" }, { key: "context.budget", label: "orçamento e disponibilidade alimentar" },
  { key: "goals.nutrition", label: "objetivo nutricional" },
];
type DashboardFact = { id: string; fact_key: string; source_kind: string; value: unknown; observed_at: Date | null; valid_until: Date | null; confidence: number | null; revision: number; created_at: Date };
type NutritionContextData = { knowledge: DashboardFact[]; meals: Array<{ id: string; eaten_at: Date; value: { items: unknown[]; totals: Record<string, number> } }>; plans: Array<{ status: string; [key: string]: unknown }>; hydration: Array<{id:string;consumed_at:Date;value:{amountMl:number;beverage:string}}>; recipes:Array<{id:string;key:string;revision:number;value:Record<string,unknown>}>; shoppingLists:Array<{id:string;key:string;revision:number;value:Record<string,unknown>}>; metrics: ReturnType<typeof calculateAnthropometrics> | null };

@Injectable()
export class RumoNutritionService {
  constructor(@Inject(Db) private readonly db: Db, @Inject(AccessService) private readonly access: AccessService, @Inject(PluginRegistry) private readonly plugins: PluginRegistry, @Optional() @Inject(INTEGRATION_OBSERVER) private readonly observer?: IntegrationObserver) {}

  private async authorize(userId: string, permission: "read" | "write") {
    if (this.access.isProfileSimulation(userId)) invalid("Dados nutricionais reais não são acessíveis durante a simulação de perfil.", 403);
    if (!this.plugins.isEnabled("rumo-nutrition")) invalid("Inteligência nutricional indisponível nesta instância.", 409);
    await this.access.require(userId, `plugin.rumo-nutrition.${permission}`);
  }

  private async consent(userId: string) {
    return this.db.one<{ granted_at: Date; revoked_at: Date | null; policy_version: string }>("SELECT granted_at,revoked_at,policy_version FROM rumo_nutrition_consents WHERE owner_id=$1", [userId]);
  }

  private requireConsent(row: { granted_at: Date; revoked_at: Date | null } | null) {
    if (!row || row.revoked_at) invalid("Ative o consentimento de dados nutricionais no painel para acessar esse recurso.", 403);
  }

  async dashboard(userId: string): Promise<{ consent: { granted: boolean; granted_at?: Date; policy_version: string }; knowledge: DashboardFact[]; history: DashboardFact[]; meals: Array<{ id: string; eaten_at: Date; meal_type: string; source_kind: string; created_at: Date; value: { items: unknown[]; totals: Record<string, number>; confirmedEaten: boolean } }>; plans: Array<{ id: string; plan_key: string; revision: number; status: string; created_at: Date; confirmed_by_user: boolean; value: { title: string; content: string }; rationale: string | null }>; hydration: Array<{ id: string; consumed_at: Date; value: { amountMl: number; beverage: string } }>; recipes: Array<{ id: string; key: string; revision: number; value: Record<string, unknown> }>; shoppingLists: Array<{ id: string; key: string; revision: number; value: Record<string, unknown> }>; metrics: ReturnType<typeof calculateAnthropometrics> | null }> {
    await this.authorize(userId, "read");
    const consent = await this.consent(userId);
    if (!consent || consent.revoked_at) return { consent: { granted: false, policy_version: POLICY_VERSION }, knowledge: [], history: [], meals: [], plans: [], hydration: [], recipes: [], shoppingLists: [], metrics: null };
    const [knowledgeRows, historyRows, mealRows, planRows, hydrationRows, recipeRows, listRows] = await Promise.all([
      this.db.query<KnowledgeRow>(`SELECT DISTINCT ON (fact_key) id,fact_key,source_kind,payload_ciphertext,observed_at,valid_until,confidence,revision,created_at FROM rumo_nutrition_knowledge WHERE owner_id=$1 ORDER BY fact_key,revision DESC`, [userId]),
      this.db.query<KnowledgeRow>("SELECT id,fact_key,source_kind,payload_ciphertext,observed_at,valid_until,confidence,revision,created_at FROM rumo_nutrition_knowledge WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 200", [userId]),
      this.db.query<MealRow>("SELECT id,eaten_at,meal_type,payload_ciphertext,source_kind,created_at FROM rumo_nutrition_meals WHERE owner_id=$1 ORDER BY eaten_at DESC LIMIT 100", [userId]),
      this.db.query<PlanRow>("SELECT id,plan_key,revision,status,depends_on,payload_ciphertext,rationale_ciphertext,confirmed_by_user,created_at FROM rumo_nutrition_plans WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 50", [userId]),
      this.db.query<{id:string;consumed_at:Date;payload_ciphertext:string}>("SELECT id,consumed_at,payload_ciphertext FROM rumo_nutrition_hydration WHERE owner_id=$1 ORDER BY consumed_at DESC LIMIT 200", [userId]),
      this.db.query<ProtectedRecordRow>("SELECT id,recipe_key AS record_key,revision,status,payload_ciphertext,created_at FROM rumo_nutrition_recipes WHERE owner_id=$1 AND status='active' ORDER BY created_at DESC LIMIT 50", [userId]),
      this.db.query<ProtectedRecordRow>("SELECT id,list_key AS record_key,revision,status,payload_ciphertext,created_at FROM rumo_nutrition_shopping_lists WHERE owner_id=$1 AND status='active' ORDER BY created_at DESC LIMIT 50", [userId]),
    ]);
    const knowledge = knowledgeRows.map(row => ({ ...row, value: this.open(row.payload_ciphertext, "knowledge", row.id, row.revision), payload_ciphertext: undefined }));
    const history = historyRows.map(row => ({ ...row, value: this.open(row.payload_ciphertext, "knowledge", row.id, row.revision), payload_ciphertext: undefined }));
    const meals = mealRows.map(row => ({ ...row, value: this.open<{ items: unknown[]; totals: Record<string, number>; confirmedEaten: boolean }>(row.payload_ciphertext, "meal", row.id, 1), payload_ciphertext: undefined }));
    const plans = planRows.map(row => ({ ...row, value: this.open<{ title: string; content: string }>(row.payload_ciphertext, "plan", row.id, row.revision), rationale: row.rationale_ciphertext ? this.open<{ value: string }>(row.rationale_ciphertext, "plan-rationale", row.id, row.revision).value : null, payload_ciphertext: undefined, rationale_ciphertext: undefined }));
    const hydration = hydrationRows.map(row => ({ id: row.id, consumed_at: row.consumed_at, value: this.open<{amountMl:number;beverage:string}>(row.payload_ciphertext, "hydration", row.id, 1) }));
    const recipes = recipeRows.map(row => ({ id: row.id, key: row.record_key, revision: row.revision, value: this.open<Record<string,unknown>>(row.payload_ciphertext, "recipe", row.id, row.revision) }));
    const shoppingLists = listRows.map(row => ({ id: row.id, key: row.record_key, revision: row.revision, value: this.open<Record<string,unknown>>(row.payload_ciphertext, "shopping-list", row.id, row.revision) }));
    const byKey = new Map(knowledge.map((row) => [row.fact_key, row]));
    const value = (key: string) => {
      const row = byKey.get(key);
      if (!row || row.valid_until && row.valid_until.getTime() < Date.now()) return undefined;
      return unwrapNutritionFactValue(row.value);
    };
    const age = value("profile.age-years"), weight = value("anthropometry.weight-kg"), height = value("anthropometry.height-cm"), sex = value("profile.biological-sex");
    const metrics = calculateAnthropometrics({ ageYears: typeof age === "number" ? age : undefined, weightKg: typeof weight === "number" ? weight : undefined, heightCm: typeof height === "number" ? height : undefined, biologicalSex: sex === "female" || sex === "male" ? sex : undefined });
    return { consent: { granted: true, granted_at: consent.granted_at, policy_version: consent.policy_version }, knowledge, history, meals, plans, hydration, recipes, shoppingLists, metrics };
  }

  private open<T = unknown>(value: string, kind: string, id: string, revision: number): T {
    return openProtectedField<T>(value, { pluginId: "rumo-nutrition", kind, recordId: id, revision, path: "value" });
  }

  async setConsent(userId: string, body: unknown) {
    await this.authorize(userId, "write");
    assertJsonObject(body);
    if (!jsonObject(body) || Object.keys(body).some(key => key !== "granted") || typeof body.granted !== "boolean") invalid("Informe se deseja ativar ou revogar o consentimento.");
    if (body.granted) {
      await this.db.query("INSERT INTO rumo_nutrition_consents(owner_id,policy_version,revoked_at) VALUES($1,$2,NULL) ON CONFLICT(owner_id) DO UPDATE SET policy_version=$2,revoked_at=NULL,granted_at=now(),updated_at=now()", [userId, POLICY_VERSION]);
      await this.access.audit(userId, "nutrition.consent.granted", POLICY_VERSION, { type: "nutrition", id: userId });
      return { granted: true, policy_version: POLICY_VERSION };
    }
    await this.db.query("UPDATE rumo_nutrition_consents SET revoked_at=now(),updated_at=now() WHERE owner_id=$1", [userId]);
    await this.access.audit(userId, "nutrition.consent.revoked", POLICY_VERSION, { type: "nutrition", id: userId });
    return { granted: false, policy_version: POLICY_VERSION };
  }

  async addKnowledge(userId: string, body: unknown) {
    await this.authorize(userId, "write"); this.requireConsent(await this.consent(userId));
    assertJsonObject(body);
    if (!jsonObject(body) || Object.keys(body).some(key => !["key", "value", "source", "observedAt", "validUntil", "confidence", "acceptedByUser"].includes(key))) invalid("Informação nutricional inválida.");
    const key = typeof body.key === "string" ? body.key.trim() : "";
    if (!factKeyPattern.test(key) || !jsonObject(body.value) || !["user_declared", "measured", "professional", "goal", "ai_inference"].includes(String(body.source))) invalid("Informe uma chave, um valor estruturado e uma origem permitida.");
    const factValue = jsonObject(body.value) ? body.value : invalid("O valor nutricional precisa ser estruturado.");
    if (body.source === "ai_inference" && body.acceptedByUser !== true) invalid("Uma hipótese do agente só pode ser registrada após sua confirmação explícita.");
    if (JSON.stringify(factValue).length > 10000) invalid("O valor excede o limite permitido.");
    const fieldValue = factValue.value;
    if (key === "profile.age-years" && (typeof fieldValue !== "number" || !Number.isInteger(fieldValue) || fieldValue < 0 || fieldValue > 120)) invalid("Idade deve ser um número inteiro entre 0 e 120.");
    if (key === "anthropometry.weight-kg" && (typeof fieldValue !== "number" || fieldValue < 1 || fieldValue > 500)) invalid("Peso deve estar entre 1 e 500 kg.");
    if (key === "anthropometry.height-cm" && (typeof fieldValue !== "number" || fieldValue < 50 || fieldValue > 280)) invalid("Altura deve estar entre 50 e 280 cm.");
    if (key === "profile.biological-sex" && !["female", "male", "not_provided"].includes(String(fieldValue))) invalid("Use female, male ou not_provided; a informação é opcional.");
    const observed = body.observedAt === undefined ? new Date() : isoDate(body.observedAt); const validUntil = body.validUntil === undefined || body.validUntil === null ? null : isoDate(body.validUntil);
    if (!observed || body.validUntil !== undefined && body.validUntil !== null && !validUntil) invalid("Data de observação ou validade inválida.");
    const confidence = body.confidence === undefined || body.confidence === null ? null : Number(body.confidence);
    if (confidence !== null && (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)) invalid("Confiança deve estar entre 0 e 1.");
    const client = await this.db.pool.connect();
    try {
      await client.query("BEGIN");
      const latest = (await client.query<{ id: string; revision: number }>("SELECT id,revision FROM rumo_nutrition_knowledge WHERE owner_id=$1 AND fact_key=$2 ORDER BY revision DESC LIMIT 1 FOR UPDATE", [userId, key])).rows[0];
      const id = randomUUID(), revision = (latest?.revision || 0) + 1;
      const payload = sealProtectedField({ value: factValue }, { pluginId: "rumo-nutrition", kind: "knowledge", recordId: id, revision, path: "value" });
      await client.query("INSERT INTO rumo_nutrition_knowledge(id,owner_id,fact_key,source_kind,payload_ciphertext,observed_at,valid_until,confidence,revision,supersedes_id,accepted_by_user) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true)", [id,userId,key,body.source,payload,observed,validUntil,confidence,revision,latest?.id||null]);
      await client.query("UPDATE rumo_nutrition_intake_questions SET answered_at=now(),answered_revision=$3,updated_at=now() WHERE owner_id=$1 AND fact_key=$2", [userId,key,revision]);
      await client.query("UPDATE rumo_nutrition_plans SET status='needs_review' WHERE owner_id=$1 AND status='active' AND $2=ANY(depends_on)", [userId,key]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    await this.access.audit(userId, "nutrition.knowledge.added", key, { type: "nutrition", id: userId });
    return this.dashboard(userId);
  }

  async addMeal(userId: string, body: unknown) {
    await this.authorize(userId, "write"); this.requireConsent(await this.consent(userId));
    assertJsonObject(body);
    if (!jsonObject(body) || Object.keys(body).some(key => !["eatenAt", "mealType", "confirmedEaten", "foods"].includes(key)) || body.confirmedEaten !== true || !Array.isArray(body.foods) || body.foods.length < 1 || body.foods.length > 40) invalid("Confirme que os alimentos foram consumidos e informe itens válidos.");
    const eatenAt = body.eatenAt === undefined ? new Date() : isoDate(body.eatenAt);
    if (!eatenAt || !["breakfast", "lunch", "dinner", "snack", "other"].includes(String(body.mealType))) invalid("Data ou tipo de refeição inválido.");
    const foods = body.foods as NutritionFoodInput[];
    let result: ReturnType<typeof calculateMealNutrition> = { totals: {}, items: [] };
    try { result = calculateMealNutrition(foods); } catch (error) { invalid(error instanceof Error ? error.message : "Dados nutricionais inválidos."); }
    const id = randomUUID(), payload = sealProtectedField({ items: result.items, totals: result.totals, confirmedEaten: true }, { pluginId: "rumo-nutrition", kind: "meal", recordId: id, revision: 1, path: "value" });
    await this.db.query("INSERT INTO rumo_nutrition_meals(id,owner_id,eaten_at,meal_type,payload_ciphertext,source_kind) VALUES($1,$2,$3,$4,$5,$6)", [id,userId,eatenAt,body.mealType,payload,foods.every(food => food.source.toLowerCase().includes("taco")) ? "food_database" : "user_entered"]);
    await this.access.audit(userId, "nutrition.meal.logged", id, { type: "nutrition", id: userId });
    return { id, eaten_at: eatenAt, meal_type: body.mealType, totals: result.totals };
  }

  async addHydration(userId: string, body: unknown) {
    await this.authorize(userId, "write"); this.requireConsent(await this.consent(userId)); assertJsonObject(body);
    const amountMl = Number(body.amountMl), beverage = typeof body.beverage === "string" ? body.beverage.trim() : "água";
    const consumedAt = body.consumedAt === undefined ? new Date() : isoDate(body.consumedAt);
    if (Object.keys(body).some(key => !["amountMl","beverage","consumedAt"].includes(key)) || !Number.isFinite(amountMl) || amountMl < 1 || amountMl > 5000 || !beverage || beverage.length > 80 || !consumedAt) invalid("Informe volume entre 1 e 5.000 ml, bebida e data válidos.");
    const id = randomUUID(), payload = sealProtectedField({ amountMl, beverage }, { pluginId: "rumo-nutrition", kind: "hydration", recordId: id, revision: 1, path: "value" });
    await this.db.query("INSERT INTO rumo_nutrition_hydration(id,owner_id,consumed_at,payload_ciphertext) VALUES($1,$2,$3,$4)", [id,userId,consumedAt,payload]);
    await this.access.audit(userId, "nutrition.hydration.logged", id, { type: "nutrition", id: userId });
    return { id, consumed_at: consumedAt, amount_ml: amountMl, beverage };
  }

  async addRecipe(userId: string, body: unknown) {
    await this.authorize(userId, "write"); this.requireConsent(await this.consent(userId)); assertJsonObject(body);
    const key = typeof body.key === "string" ? body.key.trim() : "", title = typeof body.title === "string" ? body.title.trim() : "";
    const foods = body.foods as NutritionFoodInput[];
    if (Object.keys(body).some(field => !["key","title","foods","steps","servings"].includes(field)) || !factKeyPattern.test(key) || !title || title.length > 160 || !Array.isArray(foods) || foods.length < 1 || foods.length > 40 || !Array.isArray(body.steps) || body.steps.length > 40 || body.steps.some(step => typeof step !== "string" || step.length > 1000) || body.servings !== undefined && (!Number.isFinite(Number(body.servings)) || Number(body.servings) < 1 || Number(body.servings) > 100)) invalid("Receita inválida: informe ingredientes com dados nutricionais, etapas e porções.");
    let totals: ReturnType<typeof calculateMealNutrition> = { totals: {}, items: [] };
    try { totals = calculateMealNutrition(foods); } catch (error) { invalid(error instanceof Error ? error.message : "Ingredientes inválidos."); }
    const client = await this.db.pool.connect(); let id = "", revision = 1;
    try {
      await client.query("BEGIN");
      const latest = (await client.query<{id:string;revision:number}>("SELECT id,revision FROM rumo_nutrition_recipes WHERE owner_id=$1 AND recipe_key=$2 ORDER BY revision DESC LIMIT 1 FOR UPDATE", [userId,key])).rows[0];
      id = randomUUID(); revision = (latest?.revision || 0) + 1;
      const value = { title, foods: totals.items, steps: body.steps, servings: Number(body.servings || 1), nutrition: totals.totals };
      const payload = sealProtectedField(value, { pluginId: "rumo-nutrition", kind: "recipe", recordId: id, revision, path: "value" });
      await client.query("UPDATE rumo_nutrition_recipes SET status='archived' WHERE owner_id=$1 AND recipe_key=$2 AND status='active'", [userId,key]);
      await client.query("INSERT INTO rumo_nutrition_recipes(id,owner_id,recipe_key,revision,status,payload_ciphertext,supersedes_id) VALUES($1,$2,$3,$4,'active',$5,$6)", [id,userId,key,revision,payload,latest?.id||null]);
      await client.query("COMMIT");
    } catch(error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    await this.access.audit(userId,"nutrition.recipe.saved",id,{type:"nutrition",id:userId}); return { id, key, revision, nutrition: totals.totals };
  }

  async addShoppingList(userId: string, body: unknown) {
    await this.authorize(userId, "write"); this.requireConsent(await this.consent(userId)); assertJsonObject(body);
    const key = typeof body.key === "string" ? body.key.trim() : "", title = typeof body.title === "string" ? body.title.trim() : "";
    if (Object.keys(body).some(field => !["key","title","items"].includes(field)) || !factKeyPattern.test(key) || !title || title.length > 160 || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 200 || body.items.some(item => !jsonObject(item) || typeof item.name !== "string" || !item.name.trim() || item.name.length > 160 || item.quantity !== undefined && (typeof item.quantity !== "string" && (typeof item.quantity !== "number" || !Number.isFinite(item.quantity) || item.quantity < 0)))) invalid("Lista de compras inválida.");
    const client = await this.db.pool.connect(); let id = "", revision = 1;
    try {
      await client.query("BEGIN");
      const latest = (await client.query<{id:string;revision:number}>("SELECT id,revision FROM rumo_nutrition_shopping_lists WHERE owner_id=$1 AND list_key=$2 ORDER BY revision DESC LIMIT 1 FOR UPDATE", [userId,key])).rows[0];
      id = randomUUID(); revision = (latest?.revision || 0) + 1;
      const payload = sealProtectedField({ title, items: body.items }, { pluginId: "rumo-nutrition", kind: "shopping-list", recordId: id, revision, path: "value" });
      await client.query("UPDATE rumo_nutrition_shopping_lists SET status='archived' WHERE owner_id=$1 AND list_key=$2 AND status='active'", [userId,key]);
      await client.query("INSERT INTO rumo_nutrition_shopping_lists(id,owner_id,list_key,revision,status,payload_ciphertext,supersedes_id) VALUES($1,$2,$3,$4,'active',$5,$6)", [id,userId,key,revision,payload,latest?.id||null]);
      await client.query("COMMIT");
    } catch(error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    await this.access.audit(userId,"nutrition.shopping-list.saved",id,{type:"nutrition",id:userId}); return { id, key, revision };
  }

  async addPlan(userId: string, body: unknown) {
    await this.authorize(userId, "write"); this.requireConsent(await this.consent(userId));
    assertJsonObject(body);
    const planKey = typeof body.key === "string" ? body.key : "", title = typeof body.title === "string" ? body.title : "", content = typeof body.content === "string" ? body.content : "", rationaleText = typeof body.rationale === "string" ? body.rationale : "";
    if (Object.keys(body).some(key => !["key", "title", "content", "rationale", "dependsOn"].includes(key)) || !factKeyPattern.test(planKey) || !title.trim() || !content.trim() || title.length > 160 || content.length > 12000 || typeof body.rationale !== "string" || rationaleText.length > 4000 || body.dependsOn !== undefined && (!Array.isArray(body.dependsOn) || body.dependsOn.length > 40 || body.dependsOn.some(value => typeof value !== "string" || !factKeyPattern.test(value)))) invalid("Estratégia nutricional inválida.");
    const client = await this.db.pool.connect(); let id = "", revision = 1;
    try {
      await client.query("BEGIN");
      const latest = (await client.query<{ id: string; revision: number }>("SELECT id,revision FROM rumo_nutrition_plans WHERE owner_id=$1 AND plan_key=$2 ORDER BY revision DESC LIMIT 1 FOR UPDATE", [userId,planKey])).rows[0];
      id = randomUUID(); revision = (latest?.revision || 0) + 1;
      const dependsOn = [...new Set((body.dependsOn as string[] | undefined) || [])];
      const payload = sealProtectedField({ title: title.trim(), content, dependsOn }, { pluginId: "rumo-nutrition", kind: "plan", recordId: id, revision, path: "value" });
      const rationale = sealProtectedField({ value: rationaleText }, { pluginId: "rumo-nutrition", kind: "plan-rationale", recordId: id, revision, path: "value" });
      await client.query("INSERT INTO rumo_nutrition_plans(id,owner_id,plan_key,revision,status,depends_on,payload_ciphertext,rationale_ciphertext,supersedes_id) VALUES($1,$2,$3,$4,'draft',$5,$6,$7,$8)", [id,userId,planKey,revision,dependsOn,payload,rationale,latest?.id||null]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    await this.access.audit(userId, "nutrition.plan.drafted", id, { type: "nutrition", id: userId });
    return { id, key: planKey, revision, status: "draft", confirmed_by_user: false };
  }

  async activatePlan(userId: string, id: string) {
    await this.authorize(userId, "write"); this.requireConsent(await this.consent(userId));
    if (!/^[0-9a-f-]{36}$/i.test(id)) invalid("Plano inválido.");
    const client = await this.db.pool.connect();
    try {
      await client.query("BEGIN");
      const row = (await client.query<{ plan_key: string; revision: number; status: string }>("SELECT plan_key,revision,status FROM rumo_nutrition_plans WHERE id=$1 AND owner_id=$2 FOR UPDATE", [id,userId])).rows[0];
      if (!row) invalid("Plano não encontrado.", 404);
      if (row.status !== "draft") invalid("Somente rascunhos podem ser confirmados.", 409);
      await client.query("UPDATE rumo_nutrition_plans SET status='archived' WHERE owner_id=$1 AND plan_key=$2 AND status='active'", [userId,row.plan_key]);
      await client.query("UPDATE rumo_nutrition_plans SET status='active',confirmed_by_user=true WHERE id=$1 AND owner_id=$2", [id,userId]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    await this.access.audit(userId, "nutrition.plan.activated", id, { type: "nutrition", id: userId });
    return { id, status: "active", confirmed_by_user: true };
  }

  async deleteData(userId: string) {
    if (this.access.isProfileSimulation(userId)) invalid("Dados nutricionais reais não podem ser excluídos durante a simulação de perfil.", 403);
    await this.access.require(userId, "plugin.rumo-nutrition.write");
    const client = await this.db.pool.connect();
    try { await client.query("BEGIN"); for (const table of ["rumo_nutrition_intake_questions","rumo_nutrition_hydration","rumo_nutrition_recipes","rumo_nutrition_shopping_lists","rumo_nutrition_knowledge","rumo_nutrition_meals","rumo_nutrition_plans","rumo_nutrition_consents"]) await client.query(`DELETE FROM ${table} WHERE owner_id=$1`, [userId]); await client.query("COMMIT"); }
    catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    await this.access.audit(userId, "nutrition.data.deleted", userId, { type: "nutrition", id: userId });
    return { deleted: true };
  }

  async queryContext(userId: string) {
    await this.authorize(userId, "read");
    const consent = await this.consent(userId); if (!consent || consent.revoked_at) return { consent_required: true, known_facts: [], unknown_fields: ["perfil individual"], recent_meals: [], active_plans: [], hydration: [], recipes: [], shopping_lists: [], next_questions: [] };
    const data: NutritionContextData = await this.dashboard(userId);
    const known_facts = data.knowledge.filter(fact => !fact.valid_until || new Date(fact.valid_until).getTime() >= Date.now()).map(fact => ({ key: fact.fact_key, source: fact.source_kind, observed_at: fact.observed_at, confidence: fact.confidence, value: fact.value }));
    const keys = new Set(known_facts.map(fact => fact.key));
    const unknown_fields = intakeQuestions.map(item => item.key).filter(key => !keys.has(key));
    const questionState = await this.db.query<{fact_key:string;last_asked_at:Date;answered_at:Date|null}>("SELECT fact_key,last_asked_at,answered_at FROM rumo_nutrition_intake_questions WHERE owner_id=$1", [userId]);
    const state = new Map<string,{fact_key:string;last_asked_at:Date;answered_at:Date|null}>(questionState.map(item => [item.fact_key,item]));
    const next_questions = intakeQuestions.filter(item => unknown_fields.includes(item.key) && (!state.has(item.key) || state.get(item.key)!.answered_at || Date.now() - new Date(state.get(item.key)!.last_asked_at).getTime() > 30*86400000)).slice(0,1);
    for (const item of next_questions) await this.db.query("INSERT INTO rumo_nutrition_intake_questions(owner_id,fact_key,last_asked_at,asked_count) VALUES($1,$2,now(),1) ON CONFLICT(owner_id,fact_key) DO UPDATE SET last_asked_at=now(),asked_count=rumo_nutrition_intake_questions.asked_count+1,updated_at=now()", [userId,item.key]);
    const today = new Date(); today.setHours(0,0,0,0); const hydration_today_ml = data.hydration.filter(item => new Date(item.consumed_at).getTime() >= today.getTime()).reduce((sum,item) => sum + item.value.amountMl,0);
    return { consent_required: false, known_facts, unknown_fields, next_questions, recent_meals: data.meals.slice(0, 12), hydration_today_ml, active_recipes: data.recipes.map(item=>({key:item.key,title:item.value.title})), shopping_lists: data.shoppingLists.map(item=>({key:item.key,title:item.value.title})), active_plans: data.plans.filter(plan => plan.status === "active"), plans_for_review: data.plans.filter(plan => plan.status === "needs_review"), metrics: data.metrics, safety: "Dados pessoais não confirmados permanecem desconhecidos. Não diagnostique, não prescreva tratamento, não registre consumo inferido e solicite confirmação antes de qualquer alteração. Perguntas feitas ficam em pausa por 30 dias; pergunte só quando forem relevantes e respeite a recusa." };
  }

  async lookupFood(question: string) {
    const quantityMatch = question.match(/\b(\d+(?:[.,]\d+)?)\s*(kg|g|gramas?|quilo(?:s)?)\b/i);
    const quantity = quantityMatch ? Number(quantityMatch[1].replace(",", ".")) * (/kg|quilo/i.test(quantityMatch[2]) ? 1000 : 1) : null;
    const localFoods = searchTacoFoods(question, 5);
    if (localFoods.length) return {
      available: true, query: question.slice(0,100), source: "Tabela Brasileira de Composição de Alimentos (TACO)",
      attribution: "NEPA/UNICAMP. Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição revisada e ampliada. Campinas, 2011.",
      note: "Candidatos por correspondência textual; confirme alimento, corte, parte comestível e preparo. Valores ausentes ou traços não foram convertidos em zero.",
      results: localFoods.map(food=>({ ...food, requested_quantity_g:quantity, nutrients_for_requested_quantity:quantity===null?null:Object.fromEntries(Object.entries(food.nutrientsPer100g).map(([key,value])=>[key,{value:Math.round(Number(value)*quantity/100*10)/10,unit:key.endsWith("Mg")?"mg":key.endsWith("Mcg")?"mcg":key.endsWith("Kcal")?"kcal":key.endsWith("Kj")?"kJ":key.endsWith("Percent")?"%":"g"}])) }))
    };
    const apiKey = process.env.USDA_FDC_API_KEY?.trim();
    if (!apiKey) return { available: false, reason: "Consulta ao USDA não configurada nesta instância. Nenhum valor nutricional foi estimado.", required_configuration: "USDA_FDC_API_KEY" };
    const stop = new Set(["se", "eu", "comer", "como", "agora", "isso", "pode", "afetar", "minha", "saude", "saúde", "nutricional", "alimento", "alimentos", "grama", "gramas", "g", "kg", "de", "do", "da", "um", "uma", "o", "a", "e", "qual", "quais", "calcule", "calcular", "consumir", "consumo", "uma", "porcao", "porção"]);
    const query = question.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\b\d+(?:[.,]\d+)?\s*(?:g|kg|gramas?|quilo(?:s)?)\b/gi, " ").replace(/[^a-zA-Z0-9 -]/g, " ").split(/\s+/).filter(token => token.length > 1 && !stop.has(token.toLowerCase())).slice(0, 8).join(" ").slice(0, 100);
    if (query.length < 2) return { available: false, reason: "Informe o nome do alimento para consultar a composição nutricional.", results: [] };
    const url = new URL("https://api.nal.usda.gov/fdc/v1/foods/search"); url.searchParams.set("query", query); url.searchParams.set("pageSize", "5"); url.searchParams.set("dataType", "Foundation,SR Legacy"); url.searchParams.set("api_key", apiKey);
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 4000); timer.unref();
    let received = false;
    type FoodResponse = { foods?: Array<{ fdcId?: number; description?: string; dataType?: string; foodNutrients?: Array<{ nutrientName?: string; value?: number; unitName?: string }> }> };
    let result: { payload: FoodResponse } | { reason: string };
    try {
      result = await observedJsonRequest(this.observer, "usda_fooddata", url, { signal: controller.signal, headers: { Accept: "application/json" } }, async (response, json) => {
        received = true;
        clearTimeout(timer);
        if (!response.ok) return { reason: response.status === 429 ? "Limite temporário de consultas USDA atingido." : "Não foi possível consultar a fonte USDA." };
        return { payload: await json() as FoodResponse };
      });
    } catch (error) {
      if (received) throw error;
      return { available: false, reason: "Fonte USDA temporariamente indisponível; nenhum valor nutricional foi estimado.", results: [] };
    } finally { clearTimeout(timer); }
    if ("reason" in result) return { available: false, reason: result.reason, results: [] };
    const payload = result.payload;
    const nutrients = new Map([["Energy", "energyKcal"], ["Energy (Atwater General Factors)", "energyKcal"], ["Protein", "proteinG"], ["Carbohydrate, by difference", "carbohydrateG"], ["Total lipid (fat)", "fatG"], ["Fiber, total dietary", "fiberG"], ["Sodium, Na", "sodiumMg"], ["Calcium, Ca", "calciumMg"], ["Iron, Fe", "ironMg"], ["Potassium, K", "potassiumMg"], ["Magnesium, Mg", "magnesiumMg"], ["Vitamin C, total ascorbic acid", "vitaminCMg"], ["Vitamin D (D2 + D3)", "vitaminDMcg"], ["Vitamin B-12", "vitaminB12Mcg"], ["Cholesterol", "cholesterolMg"], ["Fatty acids, total saturated", "saturatedFatG"]]);
    const results = (payload.foods || []).slice(0, 5).map(food => {
      const values: Record<string, { value: number; unit: string }> = {};
      for (const item of food.foodNutrients || []) { const name = nutrients.get(item.nutrientName || ""); if (name && typeof item.value === "number" && Number.isFinite(item.value)) values[name] = { value: item.value, unit: item.unitName || "" }; }
      const forQuantity = quantity === null ? null : Object.fromEntries(Object.entries(values).map(([key, item]) => [key, { value: Math.round(item.value * quantity / 100 * 10) / 10, unit: item.unit }]));
      return { id: food.fdcId, name: food.description, source: "USDA FoodData Central", data_type: food.dataType, basis: "por 100 g (verifique alimento, corte e preparo)", requested_quantity_g: quantity, nutrients_per_100g: values, nutrients_for_requested_quantity: forQuantity };
    });
    return { available: true, query, source: "USDA FoodData Central", attribution: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. Dados CC0 1.0.", note: "Os resultados são candidatos por aproximação textual. Confirme identidade, corte, estado e preparo antes de interpretar; valores ausentes não significam zero.", results };
  }

  async searchFoodCatalog(userId: string, question: string) {
    await this.authorize(userId, "read");
    const safeQuestion = question.trim().slice(0,200);
    if (!safeQuestion) invalid("Informe o alimento que deseja consultar.");
    return this.lookupFood(safeQuestion);
  }
}

@Controller("nutrition")
export class RumoNutritionController {
  constructor(@Inject(RumoNutritionService) private readonly service: RumoNutritionService) {}
  private user(req: Request) { return (req as AccessRequest).orbitActor || invalid("Autenticação necessária.", 401); }
  @Get("dashboard") dashboard(@Req() req: Request) { return this.service.dashboard(this.user(req)); }
  @Get("foods") foods(@Req() req: Request, @Query("q") query?: string) { return this.service.searchFoodCatalog(this.user(req), query || ""); }
  @Post("consent") consent(@Req() req: Request, @Body() body: unknown) { return this.service.setConsent(this.user(req), body); }
  @Post("knowledge") knowledge(@Req() req: Request, @Body() body: unknown) { return this.service.addKnowledge(this.user(req), body); }
  @Post("meals") meal(@Req() req: Request, @Body() body: unknown) { return this.service.addMeal(this.user(req), body); }
  @Post("hydration") hydration(@Req() req: Request, @Body() body: unknown) { return this.service.addHydration(this.user(req), body); }
  @Post("recipes") recipe(@Req() req: Request, @Body() body: unknown) { return this.service.addRecipe(this.user(req), body); }
  @Post("shopping-lists") shoppingList(@Req() req: Request, @Body() body: unknown) { return this.service.addShoppingList(this.user(req), body); }
  @Post("plans") plan(@Req() req: Request, @Body() body: unknown) { return this.service.addPlan(this.user(req), body); }
  @Patch("plans/:id/activate") activate(@Req() req: Request, @Param("id") id: string) { return this.service.activatePlan(this.user(req), id); }
  @Post("data/deletion") deleteData(@Req() req: Request) { return this.service.deleteData(this.user(req)); }
}
