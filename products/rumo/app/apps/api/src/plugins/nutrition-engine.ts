import tacoSource from "./nutrition-data/taco-4a-edicao.json";

export type TacoNutrient = { value: number | null; unit: string; status: "measured_or_calculated" | "trace" | "not_available" | "not_reported" | "unparsed" };
export type TacoFood = { id: number; name: string; category: string; basis: "100 g edible portion"; nutrients: Record<string, TacoNutrient> };
export type TacoCatalog = { source: string; edition: string; publisher: string; sourceUrl: string; citation: string; reuse: string; foods: TacoFood[] };
const tacoCatalog = tacoSource as unknown as TacoCatalog;

const normalizeFoodText = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const foodStopWords = new Set(["de", "da", "do", "das", "dos", "e", "com", "sem", "por", "para", "um", "uma", "o", "a", "g", "grama", "gramas", "kg", "quilos", "quilo", "comer", "consumir", "consumo", "agora", "alimento", "alimentos", "calcule", "calcular", "nutricao", "nutricional"]);
const foodAliases: Record<string, string[]> = { bife: ["carne", "bovina"], boi: ["bovina"], bovino: ["bovina"], vaca: ["bovina"], frango: ["frango"], galinha: ["frango"], peixe: ["peixe"], ovo: ["ovo"] };

/** Search the locally packaged, attributed TACO table. Trace and unavailable values remain distinct from numeric zero. */
export function searchTacoFoods(query: string, limit = 5) {
  const normalized = normalizeFoodText(query);
  const rawTokens = normalized.split(/\s+/).filter(token => token.length > 1 && !foodStopWords.has(token));
  const tokens = [...new Set(rawTokens.flatMap(token => foodAliases[token] || [token]))].slice(0, 10);
  if (!tokens.length) return [];
  const ranked = tacoCatalog.foods.map(food => {
    const name = normalizeFoodText(food.name), full = `${name} ${normalizeFoodText(food.category)}`;
    const matches = tokens.filter(token => full.split(" ").some(word => word === token || word.startsWith(token)));
    const exactPhrase = name.includes(normalized);
    const score = matches.length * 10 + (exactPhrase ? 12 : 0) + (tokens.every(token => name.includes(token)) ? 8 : 0);
    return { food, score, matches: matches.length };
  }).filter(row => row.score > 0 && (tokens.length === 1 || row.matches >= Math.min(2, tokens.length)));
  return ranked.sort((a,b) => b.score-a.score || a.food.name.localeCompare(b.food.name,"pt-BR") || a.food.id-b.food.id).slice(0, Math.max(1,Math.min(10,Math.trunc(limit)))).map(({food}) => ({
    id: food.id, name: food.name, category: food.category, source: tacoCatalog.source, edition: tacoCatalog.edition,
    sourceReference: `${tacoCatalog.publisher}, TACO 4ª ed., alimento nº ${food.id}`, basis: food.basis,
    nutrientsPer100g: Object.fromEntries(Object.entries(food.nutrients).filter(([,nutrient])=>nutrient.status==="measured_or_calculated"&&nutrient.value!==null).map(([key,nutrient])=>[key,nutrient.value])),
    nutrientStatus: Object.fromEntries(Object.entries(food.nutrients).filter(([,nutrient])=>nutrient.status!=="measured_or_calculated").map(([key,nutrient])=>[key,{status:nutrient.status,unit:nutrient.unit}])),
  }));
}

export type NutritionFoodInput = {
  name: string;
  grams: number;
  source: string;
  sourceReference?: string;
  nutrientsPer100g: { energyKcal?: number; proteinG?: number; carbohydrateG?: number; fatG?: number; fiberG?: number; sodiumMg?: number; [key: string]: number | undefined };
};

export function calculateMealNutrition(foods: readonly NutritionFoodInput[]) {
  const totals: Record<string, number> = {};
  for (const food of foods) {
    if (!food.name.trim() || !Number.isFinite(food.grams) || food.grams <= 0 || food.grams > 10000 || !food.source.trim()) throw new Error("Alimento, quantidade e fonte são obrigatórios.");
    const factor = food.grams / 100;
    for (const [key, value] of Object.entries(food.nutrientsPer100g)) {
      if (value === undefined) continue;
      if (!/^[a-z][a-zA-Z0-9]{0,40}$/.test(key) || !Number.isFinite(value) || value < 0 || value > 100000) throw new Error(`Valor nutricional inválido: ${key}.`);
      totals[key] = (totals[key] || 0) + value * factor;
    }
  }
  for (const key of Object.keys(totals)) totals[key] = Math.round(totals[key] * 10) / 10;
  return { totals, items: foods.map(food => ({ ...food, nutrients: Object.fromEntries(Object.entries(food.nutrientsPer100g).filter((entry): entry is [string, number] => entry[1] !== undefined).map(([key, value]) => [key, Math.round(value * food.grams / 100 * 10) / 10])) })) };
}

export function calculateAnthropometrics(input: { ageYears?: number; weightKg?: number; heightCm?: number; biologicalSex?: "female" | "male" }) {
  const { ageYears, weightKg, heightCm, biologicalSex } = input;
  if (weightKg === undefined || heightCm === undefined || !Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg < 1 || weightKg > 500 || heightCm < 50 || heightCm > 280) return { bmi: null, restingEnergyKcal: null, limitations: ["Peso e altura em faixa válida são necessários."] };
  const limitations = ["IMC é um indicador numérico de rastreio e não representa diagnóstico nem composição corporal."];
  if (ageYears !== undefined && ageYears < 18) limitations.push("IMC adulto e equações de energia para adultos não são aplicados a menores.");
  if (ageYears === undefined) limitations.push("IMC adulto não é calculado sem idade conhecida.");
  const bmi = ageYears !== undefined && ageYears >= 18 ? Math.round((weightKg / ((heightCm / 100) ** 2)) * 10) / 10 : null;
  let restingEnergyKcal: number | null = null;
  if (ageYears !== undefined && ageYears >= 19 && ageYears <= 78 && biologicalSex && weightKg <= 300 && heightCm <= 250) {
    const base = 9.99 * weightKg + 6.25 * heightCm - 4.92 * ageYears;
    restingEnergyKcal = Math.round(base + (biologicalSex === "male" ? 5 : -161));
    limitations.push("Gasto energético de repouso é uma estimativa pela equação Mifflin–St Jeor; não equivale à necessidade diária total.");
  } else limitations.push("Estimativa Mifflin–St Jeor indisponível sem idade de 19–78 anos, sexo biológico relevante e medidas válidas.");
  return { bmi, restingEnergyKcal, limitations };
}
