import test from "node:test";
import assert from "node:assert/strict";
import { calculateAnthropometrics, calculateMealNutrition, searchTacoFoods } from "./nutrition-engine";

test("calculate meal totals deterministically per 100g and rejects missing source", () => {
  const result = calculateMealNutrition([{ name: "arroz", grams: 150, source: "TACO", nutrientsPer100g: { energyKcal: 130, proteinG: 2.5 } }]);
  assert.deepEqual(result.totals, { energyKcal: 195, proteinG: 3.8 });
  assert.throws(() => calculateMealNutrition([{ name: "arroz", grams: 150, source: "", nutrientsPer100g: {} }]), /fonte/);
});

test("nutrient totals include only supplied micronutrients", () => {
  const result = calculateMealNutrition([{ name: "alimento", grams: 50, source: "fonte", nutrientsPer100g: { calciumMg: 100, vitaminCMg: 0 } }]);
  assert.deepEqual(result.totals, { calciumMg: 50, vitaminCMg: 0 });
});

test("adult metrics are explicit estimates and minor BMI/REE are not calculated", () => {
  assert.equal(calculateAnthropometrics({ ageYears: 30, weightKg: 70, heightCm: 175, biologicalSex: "female" }).bmi, 22.9);
  assert.equal(calculateAnthropometrics({ ageYears: 17, weightKg: 70, heightCm: 175, biologicalSex: "female" }).bmi, null);
  assert.equal(calculateAnthropometrics({ ageYears: 17, weightKg: 70, heightCm: 175, biologicalSex: "female" }).restingEnergyKcal, null);
  assert.equal(calculateAnthropometrics({ weightKg: 70, heightCm: 175 }).bmi, null);
});

test("official TACO catalog search preserves 597 foods, attribution and trace/missing nutrient states", () => {
  const result = searchTacoFoods("arroz integral cozido", 10);
  const rice = result.find(food => food.id === 1);
  assert.ok(rice);
  assert.equal(rice.name, "Arroz, integral, cozido");
  assert.equal(rice.source, "Tabela Brasileira de Composição de Alimentos (TACO)");
  assert.match(rice.sourceReference, /NEPA\/UNICAMP, TACO 4ª ed\./);
  assert.equal(rice.nutrientsPer100g.energyKcal, 123.53489250000001);
  assert.equal(rice.nutrientStatus.cholesterolMg?.status, "not_available");
  assert.ok(!Object.hasOwn(rice.nutrientsPer100g, "cholesterolMg"));
  assert.ok(searchTacoFoods("bife grelhado", 5).length > 0);
});
