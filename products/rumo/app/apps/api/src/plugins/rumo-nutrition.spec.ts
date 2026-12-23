import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { discoverPromptTools } from "./prompts/assistant-engine";
import { rumoNutritionPlugin } from "./rumo-nutrition.plugin";
import { RumoNutritionService, unwrapNutritionFactValue } from "./rumo-nutrition";
import { openNutritionConversationMessage, sealNutritionConversationMessage } from "./rumo-assistant";

test("Rumo nutrition publishes only explicitly read-only tools under its read permission", async () => {
  const tools = discoverPromptTools({ list: () => [rumoNutritionPlugin], isEnabled: (id: string) => id === "rumo-nutrition" });
  assert.deepEqual(tools.map(tool => tool.tool.id), ["individual-context", "food-composition"]);
  for (const tool of tools) {
    assert.equal(tool.tool.readOnly, true);
    assert.deepEqual(tool.tool.permissions, ["plugin.rumo-nutrition.read"]);
  }
  let queried = "";
  const result = await tools.find(tool => tool.tool.id === "individual-context")!.tool.execute({ question: "meu perfil" }, { userId: "owner", services: { nutrition: { queryContext: async (id: string) => { queried = id; return { consent_required: false, known_facts: [], unknown_fields: [], recent_meals: [], active_plans: [] }; } } } });
  assert.equal(queried, "owner");
  assert.equal((result as { consent_required: boolean }).consent_required, false);
});

test("nutrition migration stores versioned owned records and encrypted payload columns", () => {
  const sql = readFileSync(join(__dirname, "../../sql/migrations/263_rumo_nutrition.sql"), "utf8");
  for (const name of ["rumo_nutrition_consents", "rumo_nutrition_knowledge", "rumo_nutrition_meals", "rumo_nutrition_plans", "rumo_nutrition_hydration", "rumo_nutrition_recipes", "rumo_nutrition_shopping_lists", "rumo_nutrition_intake_questions"]) assert.match(sql, new RegExp(`CREATE TABLE ${name}`));
  assert.match(sql, /payload_ciphertext/);
  assert.match(sql, /REFERENCES users\(id\) ON DELETE CASCADE/);
  assert.match(sql, /CHECK \(source_kind <> 'ai_inference' OR accepted_by_user\)/);
  assert.match(sql, /CHECK \(status <> 'active' OR confirmed_by_user\)/);
  assert.match(sql, /ALTER TABLE prompt_conversations ADD COLUMN agent_id/);
});

test("hydration is consent-gated, owner-scoped, encrypted and validated", async () => {
  const priorKey = process.env.ORBIT_DATA_ENCRYPTION_KEY; process.env.ORBIT_DATA_ENCRYPTION_KEY = "test-health-data-encryption-key";
  const statements: Array<{sql:string;values:unknown[]}> = [];
  const db = { one: async () => ({granted_at:new Date(),revoked_at:null,policy_version:"test"}), query: async (sql:string, values:unknown[] = []) => { statements.push({sql,values}); return [{id:values[0]}]; } };
  const access = { isProfileSimulation:()=>false, require:async()=>undefined, audit:async()=>undefined };
  const plugins = { isEnabled:()=>true };
  try {
    const service = new RumoNutritionService(db as never, access as never, plugins as never);
    const result = await service.addHydration("owner", {amountMl:350,beverage:"água"});
    assert.equal(result.amount_ml,350);
    assert.match(String(statements[0].values[3]),/^orbit-field-v1:/);
    assert.equal(String(statements[0].values[3]).includes("água"),false);
    await assert.rejects(()=>service.addHydration("owner",{amountMl:0}),/volume entre/i);
  } finally { if (priorKey === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY; else process.env.ORBIT_DATA_ENCRYPTION_KEY = priorKey; }
});

test("versioned numeric profile facts unwrap to numbers for deterministic indicators", () => {
  assert.equal(unwrapNutritionFactValue({ value: { value: 70, unit: "kg" } }), 70);
  assert.equal(unwrapNutritionFactValue({ value: { value: "female" } }), "female");
  assert.deepEqual(unwrapNutritionFactValue({ value: { value: ["nuts"] } }), ["nuts"]);
});

test("food composition uses configured USDA data and deterministically scales requested grams", async () => {
  const priorKey = process.env.USDA_FDC_API_KEY, priorFetch = globalThis.fetch;
  process.env.USDA_FDC_API_KEY = "test-only-key";
  let requestedUrl = "";
  globalThis.fetch = (async (input: string | URL | Request) => {
    requestedUrl = String(input);
    return new Response(JSON.stringify({ foods: [{ fdcId: 1, description: "Beef steak", dataType: "Foundation", foodNutrients: [{ nutrientName: "Energy", value: 150, unitName: "KCAL" }, { nutrientName: "Protein", value: 20, unitName: "G" }] }] }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  try {
    const observations:import("./integration-observation").IntegrationObservation[]=[];
    const service = new RumoNutritionService({} as never, {} as never, {} as never,event=>observations.push(event));
    const result = await service.lookupFood("Se eu comer agora 200 gramas de fruta nuvilo roxa?") as { available: boolean; results: Array<{ requested_quantity_g: number; nutrients_for_requested_quantity: Record<string, { value: number }> }> };
    assert.equal(result.available, true);
    assert.match(requestedUrl, /api_key=test-only-key/);
    assert.equal(result.results[0].requested_quantity_g, 200);
    assert.equal(result.results[0].nutrients_for_requested_quantity.energyKcal.value, 300);
    assert.equal(result.results[0].nutrients_for_requested_quantity.proteinG.value, 40);
    assert.deepEqual(observations.map(o=>[o.component,o.statusCode,o.requestBytes,o.failed]),[["usda_fooddata",200,0,false]]);
    assert.doesNotMatch(JSON.stringify(observations),/test-only-key|nuvilo|Beef steak/);
  } finally {
    globalThis.fetch = priorFetch;
    if (priorKey === undefined) delete process.env.USDA_FDC_API_KEY; else process.env.USDA_FDC_API_KEY = priorKey;
  }
});

test("local TACO lookup works without USDA configuration and does not call the network", async () => {
  const priorKey = process.env.USDA_FDC_API_KEY, priorFetch = globalThis.fetch;
  delete process.env.USDA_FDC_API_KEY;
  let networkCalls = 0;
  globalThis.fetch = (async () => { networkCalls++; throw new Error("unexpected network call"); }) as typeof fetch;
  try {
    const service = new RumoNutritionService({} as never, {} as never, {} as never);
    const result = await service.lookupFood("arroz integral cozido 150 g") as { available: boolean; source: string; results: Array<{ id: number; requested_quantity_g: number; nutrientsPer100g: Record<string, number>; nutrients_for_requested_quantity: Record<string, { value: number }> }> };
    assert.equal(result.available, true);
    assert.match(result.source, /TACO/);
    assert.equal(result.results[0].id, 1);
    assert.equal(result.results[0].requested_quantity_g, 150);
    assert.equal(result.results[0].nutrients_for_requested_quantity.energyKcal.value, 185.3);
    assert.equal(networkCalls, 0);
  } finally {
    globalThis.fetch = priorFetch;
    if (priorKey === undefined) delete process.env.USDA_FDC_API_KEY; else process.env.USDA_FDC_API_KEY = priorKey;
  }
});

test("nutrition-agent message history is encrypted at rest and bound to its message identity", () => {
  const priorKey = process.env.ORBIT_DATA_ENCRYPTION_KEY;
  process.env.ORBIT_DATA_ENCRYPTION_KEY = "test-health-data-encryption-key";
  try {
    const encrypted = sealNutritionConversationMessage("e1c448d0-fad8-472e-8563-6b662ef36b6d", "Tenho diabetes e alergia a amendoim.");
    assert.match(encrypted, /^orbit-field-v1:/);
    assert.equal(encrypted.includes("diabetes"), false);
    assert.equal(openNutritionConversationMessage("e1c448d0-fad8-472e-8563-6b662ef36b6d", encrypted), "Tenho diabetes e alergia a amendoim.");
    assert.throws(() => openNutritionConversationMessage("e1c448d0-fad8-472e-8563-6b662ef36b6e", encrypted), /indisponível/);
  } finally { if (priorKey === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY; else process.env.ORBIT_DATA_ENCRYPTION_KEY = priorKey; }
});
