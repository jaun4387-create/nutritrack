// Modelos de dominio de NutriTrack (equivalentes a los @Model de SwiftData).
// Todo se guarda localmente en el teléfono.

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive';
export type Goal = 'loseFat' | 'maintain' | 'gainMuscle';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type FoodSource = 'manual' | 'recipe' | 'openFoodFacts' | 'aiEstimate';
export type Protocol = 'balanced' | 'highProtein' | 'lowCarb' | 'keto' | 'lowFat';

/** Clave de día local en formato YYYY-MM-DD (evita problemas de zona horaria). */
export type DayKey = string;

export interface Nutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface UserProfile {
  name: string;
  birthDate: string; // ISO YYYY-MM-DD
  sex: Sex;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  activityLevel: ActivityLevel;
  goal: Goal;
  bmr: number;
  tdee: number;
  targets: Nutrients;
  /** Si el usuario editó las metas a mano, no se sobrescriben al recalcular. */
  usesCustomTargets: boolean;
  /** Protocolo de dieta (reparto de macros). Opcional por compatibilidad con perfiles viejos. */
  protocol?: Protocol;
  /** Alimentos excluidos / alergias ("maní", "lactosa", "cerdo"). */
  exclusions?: string[];
  /** Preferencias libres ("me gusta la comida dominicana, no cocino entre semana"). */
  preferences?: string;
  /** Meta de agua diaria en ml. */
  waterGoalMl?: number;
  createdAt: string;
  updatedAt: string;
}

// ---------- Hábitos y biometría ----------

export interface WaterEntry {
  id: string;
  day: DayKey;
  ml: number;
  at: string;
}

export type MeasurementKey = 'bodyFatPct' | 'waistCm' | 'hipCm' | 'chestCm' | 'armCm' | 'thighCm' | 'neckCm';

export interface BodyMeasurement {
  id: string;
  date: DayKey;
  values: Partial<Record<MeasurementKey, number>>;
}

export const MEASUREMENT_FIELDS: { key: MeasurementKey; label: string; unit: string }[] = [
  { key: 'bodyFatPct', label: 'Grasa corporal', unit: '%' },
  { key: 'waistCm', label: 'Cintura', unit: 'cm' },
  { key: 'hipCm', label: 'Cadera', unit: 'cm' },
  { key: 'chestCm', label: 'Pecho', unit: 'cm' },
  { key: 'armCm', label: 'Brazo', unit: 'cm' },
  { key: 'thighCm', label: 'Muslo', unit: 'cm' },
  { key: 'neckCm', label: 'Cuello', unit: 'cm' },
];

export interface FastingSession {
  id: string;
  start: string; // ISO
  end: string | null; // null = en curso
  targetHours: number;
}

// ---------- Planificación ----------

export type ShoppingCategory =
  | 'Proteínas'
  | 'Lácteos y huevos'
  | 'Granos y víveres'
  | 'Frutas'
  | 'Vegetales'
  | 'Grasas y frutos secos'
  | 'Bebidas'
  | 'Despensa y condimentos';

export const SHOPPING_CATEGORIES: ShoppingCategory[] = [
  'Proteínas',
  'Lácteos y huevos',
  'Granos y víveres',
  'Frutas',
  'Vegetales',
  'Grasas y frutos secos',
  'Bebidas',
  'Despensa y condimentos',
];

export interface PlanItem {
  name: string;
  grams: number;
  nutrients: Nutrients;
  category: ShoppingCategory;
}

export interface PlanMeal {
  id: string;
  mealType: MealType;
  name: string; // nombre del plato: "Mangú con huevo y queso"
  items: PlanItem[];
  locked?: boolean; // fijada al recalcular porciones
  eaten?: boolean; // ya registrada en el diario
}

export interface PlanDay {
  day: DayKey;
  meals: PlanMeal[];
}

export interface MealPlan {
  id: string;
  createdAt: string;
  days: PlanDay[];
}

export const PROTOCOL_OPTIONS: { value: Protocol; label: string; detail: string }[] = [
  { value: 'balanced', label: 'Balanceada', detail: 'Reparto clásico según tu objetivo' },
  { value: 'highProtein', label: 'Alta en proteína', detail: '2.4 g/kg de proteína para cuidar el músculo' },
  { value: 'lowCarb', label: 'Baja en carbohidratos', detail: '~25% de calorías de carbohidratos' },
  { value: 'keto', label: 'Keto', detail: 'Menos de 30 g de carbohidratos al día' },
  { value: 'lowFat', label: 'Baja en grasa', detail: '~20% de calorías de grasa' },
];

export const protocolLabel = (p?: Protocol) => PROTOCOL_OPTIONS.find((x) => x.value === (p ?? 'balanced'))!.label;

/** Alimento o receta de "Mis Alimentos". Macros guardados POR PORCIÓN. */
export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  servingName: string; // "1 plato", "1 unidad", "100 g"
  servingGrams: number;
  perServing: Nutrients;
  source: FoodSource;
  isRecipe: boolean;
  isFavorite: boolean;
  barcode?: string;
  useCount: number;
  lastUsedAt?: string;
  createdAt: string;
}

/** Registro del diario. Guarda una copia (snapshot) del nombre y macros. */
export interface MealLog {
  id: string;
  day: DayKey;
  loggedAt: string;
  mealType: MealType;
  quantityGrams: number;
  foodId: string | null;
  foodName: string;
  nutrients: Nutrients;
}

export interface WeightEntry {
  id: string;
  date: DayKey;
  weightKg: number;
  note?: string;
}

// ---------- Etiquetas y metadatos para la UI ----------

export const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Hombre' },
  { value: 'female', label: 'Mujer' },
];

export const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; detail: string; multiplier: number }[] = [
  { value: 'sedentary', label: 'Sedentario', detail: 'Poco o nada de ejercicio', multiplier: 1.2 },
  { value: 'light', label: 'Ligero', detail: 'Ejercicio 1–3 días/semana', multiplier: 1.375 },
  { value: 'moderate', label: 'Moderado', detail: 'Ejercicio 3–5 días/semana', multiplier: 1.55 },
  { value: 'active', label: 'Activo', detail: 'Ejercicio intenso 6–7 días/semana', multiplier: 1.725 },
  { value: 'veryActive', label: 'Muy activo', detail: 'Doble entreno o trabajo físico', multiplier: 1.9 },
];

export const GOAL_OPTIONS: {
  value: Goal;
  label: string;
  detail: string;
  calorieMultiplier: number;
  proteinPerKg: number;
  fatShare: number;
}[] = [
  { value: 'loseFat', label: 'Perder grasa', detail: 'Déficit moderado del 20%', calorieMultiplier: 0.8, proteinPerKg: 2.2, fatShare: 0.25 },
  { value: 'maintain', label: 'Mantener', detail: 'Comer a tu gasto calórico', calorieMultiplier: 1.0, proteinPerKg: 1.8, fatShare: 0.3 },
  { value: 'gainMuscle', label: 'Ganar músculo', detail: 'Superávit ligero del 10%', calorieMultiplier: 1.1, proteinPerKg: 2.0, fatShare: 0.25 },
];

export const MEAL_TYPES: { value: MealType; label: string; icon: string }[] = [
  { value: 'breakfast', label: 'Desayuno', icon: 'sunny-outline' },
  { value: 'lunch', label: 'Almuerzo', icon: 'restaurant-outline' },
  { value: 'dinner', label: 'Cena', icon: 'moon-outline' },
  { value: 'snack', label: 'Snacks', icon: 'cafe-outline' },
];

export const mealLabel = (m: MealType) => MEAL_TYPES.find((x) => x.value === m)?.label ?? m;
export const goalLabel = (g: Goal) => GOAL_OPTIONS.find((x) => x.value === g)?.label ?? g;
export const activityLabel = (a: ActivityLevel) => ACTIVITY_OPTIONS.find((x) => x.value === a)?.label ?? a;

/** Sugiere el tiempo de comida según la hora actual. */
export function suggestedMeal(date = new Date()): MealType {
  const h = date.getHours();
  if (h >= 5 && h < 11) return 'breakfast';
  if (h >= 11 && h < 16) return 'lunch';
  if (h >= 18 && h < 23) return 'dinner';
  return 'snack';
}
