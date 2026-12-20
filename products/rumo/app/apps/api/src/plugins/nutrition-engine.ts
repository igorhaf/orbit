import tacoSource from "./nutrition-data/taco-4a-edicao.json";
import {searchTacoCatalog,type TacoCatalog} from "../domain/nutrition-calculations";
export {calculateMealNutrition,calculateAnthropometrics} from "../domain/nutrition-calculations";
export type {TacoNutrient,TacoFood,TacoCatalog,NutritionFoodInput} from "../domain/nutrition-calculations";

const tacoCatalog=tacoSource as unknown as TacoCatalog;
export function searchTacoFoods(query:string,limit=5){return searchTacoCatalog(tacoCatalog,query,limit);}
