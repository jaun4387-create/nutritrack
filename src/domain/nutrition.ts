// Lógica nutricional pura (sin UI ni almacenamiento).
//
// Fórmula Mifflin-St Jeor:
//   Hombre: TMB = 10·peso(kg) + 6.25·altura(cm) − 5·edad + 5
//   Mujer:  TMB = 10·peso(kg) + 6.25·altura(cm) − 5·edad − 161
// TDEE = TMB × factor de actividad
// Meta = TDEE × ajuste del objetivo (con piso de seguridad)

import {
  ACTIVITY_OPTIONS,
  ActivityLevel,
  FoodItem,
  GOAL_OPTIONS,
  Goal,
  MealLog,
  Nutrients,
  Protocol,
  Sex,
} from './types';

export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;
const MIN_FAT_PER_KG = 0.6;
const MAX_PROTEIN_SHARE = 0.4;
const MIN_SAFE_CALORIES: Record<Sex, number> = { male: 1500, female: 1200 };

export const ZERO: Nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0 };

// ---------- Operaciones con nutrientes ----------

export const scale = (n: Nutrients, f: number): Nutrients => ({
  calories: n.calories * f,
  protein: n.protein * f,
  carbs: n.carbs * f,
  fat: n.fat * f,
});

export const add = (a: Nutrients, b: Nutrients): Nutrients => ({
  calories: a.calories + b.calories,
  protein: a.protein + b.protein,
  carbs: a.carbs + b.carbs,
  fat: a.fat + b.fat,
});

export const subtract = (a: Nutrients, b: Nutrients): Nutrients => add(a, scale(b, -1));

export const sum = (list: Nutrients[]): Nutrients => list.reduce(add, ZERO);

export const caloriesFromMacros = (n: Nutrients) =>
  n.protein * KCAL_PER_G.protein + n.carbs * KCAL_PER_G.carbs + n.fat * KCAL_PER_G.fat;

// ---------- Cálculos base ----------

export function ageFrom(birthDateISO: string, today = new Date()): number {
  const [y, m, d] = birthDateISO.split('-').map(Number);
  let age = today.getFullYear() - y;
  const hadBirthday = today.getMonth() + 1 > m || (today.getMonth() + 1 === m && today.getDate() >= d);
  if (!hadBirthday) age -= 1;
  return Math.max(age, 0);
}

export function bmr(weightKg: number, heightCm: number, age: number, sex: Sex): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

export function tdee(bmrValue: number, activity: ActivityLevel): number {
  const mult = ACTIVITY_OPTIONS.find((a) => a.value === activity)?.multiplier ?? 1.2;
  return bmrValue * mult;
}

export function targetCalories(tdeeValue: number, goal: Goal, sex: Sex): number {
  const g = GOAL_OPTIONS.find((x) => x.value === goal)!;
  const safe = Math.max(tdeeValue * g.calorieMultiplier, MIN_SAFE_CALORIES[sex]);
  return Math.round(safe / 10) * 10;
}

/**
 * Reparte las calorías en macros:
 * 1. Proteína por kg de peso (tope 40% de kcal).
 * 2. Grasa como % de kcal (mínimo 0.6 g/kg).
 * 3. Carbohidratos = lo que sobra.
 */
export function macroTargets(calories: number, weightKg: number, goal: Goal, protocol: Protocol = 'balanced'): Nutrients {
  if (calories <= 0 || weightKg <= 0) return ZERO;
  const g = GOAL_OPTIONS.find((x) => x.value === goal)!;
  const proteinCap = (calories * MAX_PROTEIN_SHARE) / KCAL_PER_G.protein;
  const round = (p: number, c: number, f: number): Nutrients => ({
    calories,
    protein: Math.round(p),
    carbs: Math.round(Math.max(c, 0)),
    fat: Math.round(Math.max(f, 0)),
  });

  // Keto y baja en carbos: se fija la proteína y los carbos; la grasa completa las calorías.
  if (protocol === 'keto' || protocol === 'lowCarb') {
    const protein = Math.min(weightKg * (protocol === 'keto' ? 1.8 : g.proteinPerKg), proteinCap);
    const carbs = protocol === 'keto' ? Math.min(25, (calories * 0.05) / KCAL_PER_G.carbs) : (calories * 0.25) / KCAL_PER_G.carbs;
    const fat = (calories - protein * KCAL_PER_G.protein - carbs * KCAL_PER_G.carbs) / KCAL_PER_G.fat;
    return round(protein, carbs, fat);
  }

  const proteinPerKg = protocol === 'highProtein' ? 2.4 : g.proteinPerKg;
  const fatShare = protocol === 'lowFat' ? 0.2 : protocol === 'highProtein' ? 0.25 : g.fatShare;
  const minFat = protocol === 'lowFat' ? 0.5 : MIN_FAT_PER_KG;

  let protein = Math.min(weightKg * proteinPerKg, proteinCap);
  let fat = Math.max((calories * fatShare) / KCAL_PER_G.fat, weightKg * minFat);
  let pfKcal = protein * KCAL_PER_G.protein + fat * KCAL_PER_G.fat;

  if (pfKcal > calories) {
    const f = calories / pfKcal;
    protein *= f;
    fat *= f;
    pfKcal = calories;
  }
  const carbs = (calories - pfKcal) / KCAL_PER_G.carbs;
  return round(protein, carbs, fat);
}

export interface PlanInput {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: Sex;
  activityLevel: ActivityLevel;
  goal: Goal;
  protocol?: Protocol;
}

export interface NutritionPlan {
  bmr: number;
  tdee: number;
  targets: Nutrients;
}

export function computePlan(i: PlanInput): NutritionPlan {
  const b = bmr(i.weightKg, i.heightCm, i.age, i.sex);
  const t = tdee(b, i.activityLevel);
  const cals = targetCalories(t, i.goal, i.sex);
  return { bmr: Math.round(b), tdee: Math.round(t), targets: macroTargets(cals, i.weightKg, i.goal, i.protocol) };
}

// ---------- Ajustes inteligentes (tendencia de peso) ----------

export interface SmartAdjustment {
  /** Cambio de peso por semana según la tendencia (kg/semana; negativo = bajando). */
  weeklyRateKg: number;
  /** Lo mismo como % del peso corporal. */
  weeklyRatePct: number;
  /** Promedio de kcal registradas en el periodo (0 si no hay registros suficientes). */
  avgIntake: number;
  /** Gasto real estimado = ingesta − (cambio de peso × 7700 kcal/kg). */
  estimatedTdee: number | null;
  status: 'onTrack' | 'tooSlow' | 'tooFast' | 'wrongDirection' | 'notEnoughData';
  message: string;
  /** Calorías recomendadas (null si no hay que cambiar nada). */
  suggestedCalories: number | null;
  days: number;
}

/** Pendiente por mínimos cuadrados (kg por día) de los puntos (día, peso). */
function slopePerDay(points: { t: number; w: number }[]): number {
  const n = points.length;
  const mt = points.reduce((a, p) => a + p.t, 0) / n;
  const mw = points.reduce((a, p) => a + p.w, 0) / n;
  const num = points.reduce((a, p) => a + (p.t - mt) * (p.w - mw), 0);
  const den = points.reduce((a, p) => a + (p.t - mt) ** 2, 0);
  return den === 0 ? 0 : num / den;
}

/**
 * Analiza los últimos ~21 días de peso y la ingesta registrada y recomienda ajustar calorías.
 * Rangos objetivo por semana: perder grasa −0.5% a −1% del peso; ganar músculo +0.15% a +0.5%;
 * mantener ±0.2%. Ajustes en pasos de 100–200 kcal para evitar estancamientos sin cambios bruscos.
 */
export function smartAdjustment(args: {
  weights: { date: string; weightKg: number }[];
  dailyIntake: { day: string; calories: number }[];
  goal: Goal;
  currentCalories: number;
  sex: Sex;
  today?: Date;
}): SmartAdjustment {
  const today = args.today ?? new Date();
  const dayMs = 86_400_000;
  const from = today.getTime() - 21 * dayMs;
  const toTime = (k: string) => {
    const [y, m, d] = k.split('-').map(Number);
    return new Date(y, m - 1, d, 12).getTime();
  };
  const pts = args.weights
    .map((w) => ({ t: toTime(w.date), w: w.weightKg }))
    .filter((p) => p.t >= from)
    .sort((a, b) => a.t - b.t);

  const base: SmartAdjustment = {
    weeklyRateKg: 0,
    weeklyRatePct: 0,
    avgIntake: 0,
    estimatedTdee: null,
    status: 'notEnoughData',
    message: 'Registra tu peso al menos 3 veces en 7 días o más para analizar tu tendencia.',
    suggestedCalories: null,
    days: 0,
  };
  if (pts.length < 3) return base;
  const spanDays = (pts[pts.length - 1].t - pts[0].t) / dayMs;
  if (spanDays < 7) return { ...base, days: Math.round(spanDays) };

  const perDay = slopePerDay(pts.map((p) => ({ t: (p.t - pts[0].t) / dayMs, w: p.w })));
  const weeklyRateKg = perDay * 7;
  const lastW = pts[pts.length - 1].w;
  const weeklyRatePct = (weeklyRateKg / lastW) * 100;

  const intakeDays = args.dailyIntake.filter((d) => toTime(d.day) >= pts[0].t && d.calories > 300);
  const avgIntake = intakeDays.length >= 5 ? intakeDays.reduce((a, d) => a + d.calories, 0) / intakeDays.length : 0;
  const estimatedTdee = avgIntake ? Math.round(avgIntake - perDay * 7700) : null;

  const step = (n: number) => Math.round(n / 10) * 10;
  const floor = args.sex === 'male' ? 1500 : 1200;
  const result = (status: SmartAdjustment['status'], message: string, delta: number): SmartAdjustment => ({
    weeklyRateKg,
    weeklyRatePct,
    avgIntake: Math.round(avgIntake),
    estimatedTdee,
    status,
    message,
    suggestedCalories: delta === 0 ? null : Math.max(step(args.currentCalories + delta), floor),
    days: Math.round(spanDays),
  });

  const rate = `${weeklyRateKg > 0 ? '+' : ''}${weeklyRateKg.toFixed(2)} kg/semana`;
  if (args.goal === 'loseFat') {
    if (weeklyRatePct > 0.1) return result('wrongDirection', `Estás subiendo (${rate}). Baja 200 kcal y revisa que estés registrando todo.`, -200);
    if (weeklyRatePct > -0.4) return result('tooSlow', `Vas lento (${rate}). Te recomiendo bajar 150 kcal para seguir perdiendo grasa.`, -150);
    if (weeklyRatePct < -1.2) return result('tooFast', `Vas muy rápido (${rate}); puedes perder músculo. Sube 150 kcal.`, 150);
    return result('onTrack', `Vas perfecto (${rate}). Mantén tus calorías actuales.`, 0);
  }
  if (args.goal === 'gainMuscle') {
    if (weeklyRatePct < 0.05) return result('tooSlow', `No estás ganando peso (${rate}). Sube 150 kcal.`, 150);
    if (weeklyRatePct > 0.6) return result('tooFast', `Subes muy rápido (${rate}); será más grasa que músculo. Baja 150 kcal.`, -150);
    return result('onTrack', `Ritmo ideal de ganancia (${rate}). Mantén tus calorías.`, 0);
  }
  if (weeklyRatePct > 0.25) return result('tooFast', `Estás subiendo (${rate}). Baja 100 kcal para mantener.`, -100);
  if (weeklyRatePct < -0.25) return result('tooSlow', `Estás bajando (${rate}). Sube 100 kcal para mantener.`, 100);
  return result('onTrack', `Tu peso está estable (${rate}). Todo bien.`, 0);
}

// ---------- Planificador flexible ----------

/**
 * Reajusta las porciones de las comidas NO fijadas para que el día cuadre con la meta de calorías.
 * Devuelve el factor aplicado (limitado entre 0.5× y 1.8× para que las porciones sigan siendo razonables).
 */
export function rescaleMeals<T extends { locked?: boolean; eaten?: boolean; items: { grams: number; nutrients: Nutrients }[] }>(
  meals: T[],
  targetCalories: number,
): { meals: T[]; factor: number } {
  const kcal = (m: T) => m.items.reduce((a, it) => a + it.nutrients.calories, 0);
  const fixed = meals.filter((m) => m.locked || m.eaten).reduce((a, m) => a + kcal(m), 0);
  const flexible = meals.filter((m) => !m.locked && !m.eaten).reduce((a, m) => a + kcal(m), 0);
  if (flexible <= 0) return { meals, factor: 1 };
  const factor = Math.min(Math.max((targetCalories - fixed) / flexible, 0.5), 1.8);
  return {
    factor,
    meals: meals.map((m) =>
      m.locked || m.eaten
        ? m
        : {
            ...m,
            items: m.items.map((it) => ({ ...it, grams: Math.round(it.grams * factor), nutrients: scale(it.nutrients, factor) })),
          },
    ),
  };
}

// ---------- Alimentos y diario ----------

/** Macros de un alimento para una cantidad en gramos. */
export function nutrientsForGrams(food: FoodItem, grams: number): Nutrients {
  if (food.servingGrams <= 0 || grams <= 0) return ZERO;
  return scale(food.perServing, grams / food.servingGrams);
}

export const totalOf = (logs: MealLog[]) => sum(logs.map((l) => l.nutrients));

/** Progreso 0..1+ (puede pasar de 1 si te excedes). */
export const progress = (consumed: number, target: number) => (target > 0 ? Math.max(consumed / target, 0) : 0);

// ---------- Formato ----------

export const fmtKcal = (n: number) => `${Math.round(n)}`;
export const fmtG = (n: number) => {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? `${r}` : r.toFixed(1);
};
