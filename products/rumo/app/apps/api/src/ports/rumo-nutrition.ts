import type { calculateAnthropometrics, searchTacoCatalog } from '../domain/nutrition-calculations';
import type { nutritionRules } from '../domain/rumo-nutrition';
export type Rules = ReturnType<typeof nutritionRules>;
export type Consent = { granted_at: Date; revoked_at: Date | null; policy_version: string };
export type NutritionData = {
  consent: { granted: boolean; granted_at?: Date; policy_version: string };
  knowledge: DashboardFact[];
  history: DashboardFact[];
  meals: Array<{
    id: string;
    eaten_at: Date;
    meal_type: string;
    source_kind: string;
    created_at: Date;
    value: { items: unknown[]; totals: Record<string, number>; confirmedEaten: boolean };
  }>;
  plans: Array<{
    id: string;
    plan_key: string;
    revision: number;
    status: string;
    created_at: Date;
    confirmed_by_user: boolean;
    value: { title: string; content: string };
    rationale: string | null;
  }>;
  hydration: Array<{ id: string; consumed_at: Date; value: { amountMl: number; beverage: string } }>;
  recipes: Array<{ id: string; key: string; revision: number; value: Record<string, unknown> }>;
  shoppingLists: Array<{ id: string; key: string; revision: number; value: Record<string, unknown> }>;
  metrics: ReturnType<typeof calculateAnthropometrics> | null;
};
export type Question = { fact_key: string; last_asked_at: Date; answered_at: Date | null };
export interface NutritionAccess {
  isProfileSimulation(id: string): boolean;
  require(id: string, permission: string): Promise<unknown>;
  audit(id: string, event: string, key: string, target: { type: string; id: string }): Promise<unknown>;
}
export type DashboardFact = {
  id: string;
  fact_key: string;
  source_kind: string;
  value: unknown;
  observed_at: Date | null;
  valid_until: Date | null;
  confidence: number | null;
  revision: number;
  created_at: Date;
};
export type FoodResponse = {
  foods?: Array<{
    fdcId?: number;
    description?: string;
    dataType?: string;
    foodNutrients?: Array<{ nutrientName?: string; value?: number; unitName?: string }>;
  }>;
};
export interface Catalog {
  local(question: string, limit: number): ReturnType<typeof searchTacoCatalog>;
  remote(query: string): Promise<{ payload: FoodResponse } | { reason: string }>;
}
export interface NutritionStore {
  consent(userId: string): Promise<Consent | null>;
  data(userId: string, compact: boolean): Promise<Omit<NutritionData, 'metrics' | 'consent'>>;
  grant(userId: string): Promise<void>;
  revoke(userId: string): Promise<void>;
  activate(userId: string, id: string, validate: Rules['activate']): Promise<void>;
  deleteData(userId: string): Promise<void>;
  questions(userId: string): Promise<Question[]>;
  ask(userId: string, key: string): Promise<boolean>;
  knowledge(userId: string, input: ReturnType<Rules['knowledge']>): Promise<void>;
  meal(userId: string, input: ReturnType<Rules['meal']>): Promise<string>;
  hydration(userId: string, input: ReturnType<Rules['hydration']>): Promise<string>;
  recipe(userId: string, input: ReturnType<Rules['recipe']>): Promise<{ id: string; revision: number }>;
  shoppingList(userId: string, input: ReturnType<Rules['shoppingList']>): Promise<{ id: string; revision: number }>;
  plan(userId: string, input: ReturnType<Rules['plan']>): Promise<{ id: string; revision: number }>;
}
