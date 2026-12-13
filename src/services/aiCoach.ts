// Coach con IA: menús automáticos, cambio de comidas, recetas con los macros que faltan,
// Food Insights ("¿esto encaja en mi día?") y comparador de alimentos.

import {
  DayKey,
  MEAL_TYPES,
  MealType,
  Nutrients,
  PlanItem,
  PlanMeal,
  SHOPPING_CATEGORIES,
  ShoppingCategory,
  UserProfile,
} from '@/domain/types';
import { fmtG } from '@/domain/nutrition';
import { newId } from '@/data/repository';
import { FOOD_PROPS, FOOD_REQUIRED, NUTRITIONIST_BASE, callClaudeJSON, clean, userContext } from './claude';

const nutrientsOf = (x: { calories: number; protein: number; carbs: number; fat: number }): Nutrients => ({
  calories: clean(x.calories),
  protein: clean(x.protein),
  carbs: clean(x.carbs),
  fat: clean(x.fat),
});

const macrosText = (n: Nutrients) =>
  `${Math.round(n.calories)} kcal, proteína ${fmtG(n.protein)} g, carbohidratos ${fmtG(n.carbs)} g, grasas ${fmtG(n.fat)} g`;

// ---------- Planificación de menús ----------

const PLAN_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [...FOOD_REQUIRED, 'category'],
  properties: { ...FOOD_PROPS, category: { type: 'string', enum: SHOPPING_CATEGORIES } },
};

const PLAN_MEAL_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['mealType', 'name', 'items'],
  properties: {
    mealType: { type: 'string', enum: MEAL_TYPES.map((m) => m.value) },
    name: { type: 'string' },
    items: { type: 'array', items: PLAN_ITEM_SCHEMA },
  },
};

type RawItem = { name: string; grams: number; calories: number; protein: number; carbs: number; fat: number; category: ShoppingCategory };
type RawMeal = { mealType: MealType; name: string; items: RawItem[] };

const toMeal = (m: RawMeal): PlanMeal => ({
  id: newId(),
  mealType: m.mealType,
  name: m.name,
  items: (m.items ?? [])
    .filter((i) => i.name && clean(i.grams) > 0)
    .map<PlanItem>((i) => ({
      name: i.name.trim(),
      grams: Math.round(clean(i.grams)),
      nutrients: nutrientsOf(i),
      category: SHOPPING_CATEGORIES.includes(i.category) ? i.category : 'Despensa y condimentos',
    })),
});

const PLAN_SYSTEM = `${NUTRITIONIST_BASE}
Diseñas menús diarios realistas, ricos y fáciles de preparar con ingredientes que se consiguen en un supermercado de República Dominicana.
Reglas del menú:
- 4 comidas: desayuno, almuerzo, cena y snack. El almuerzo es la comida más grande (estilo dominicano).
- La suma del día debe quedar a ±5% de la meta de calorías y cerca de la meta de cada macro.
- Cada comida tiene un nombre de plato y sus ingredientes por separado con gramos (cocidos/servidos) y macros.
- Usa nombres de ingredientes simples y consistentes para la lista de compras (ej. "pechuga de pollo", "arroz blanco", "aguacate").
- Asigna a cada ingrediente su categoría de supermercado.`;

const PROTEIN_ROTATION = [
  'pollo',
  'res',
  'pescado',
  'huevos y legumbres',
  'cerdo magro o pavo',
  'mariscos o atún',
  'lo que prefieras, distinto a los demás días',
];

/** Genera el menú de un día. `index` (0–6) varía la proteína principal para que la semana no se repita. */
export async function generatePlanDay(profile: UserProfile, day: DayKey, index: number): Promise<PlanMeal[]> {
  const result = await callClaudeJSON<{ meals: RawMeal[] }>({
    system: PLAN_SYSTEM,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['meals'],
      properties: { meals: { type: 'array', items: PLAN_MEAL_SCHEMA } },
    },
    content: [
      {
        type: 'text',
        text: `${userContext(profile)}

Crea el menú completo del día ${index + 1} de la semana (${day}).
Proteína principal sugerida para el almuerzo de hoy: ${PROTEIN_ROTATION[index % PROTEIN_ROTATION.length]} (cámbiala si choca con mis exclusiones).`,
      },
    ],
  });
  const order = (m: MealType) => MEAL_TYPES.findIndex((x) => x.value === m);
  return (result.meals ?? []).map(toMeal).sort((a, b) => order(a.mealType) - order(b.mealType));
}

/** Reemplaza una comida del plan por otra con calorías parecidas. `wish` es opcional ("algo con pescado"). */
export async function swapPlanMeal(profile: UserProfile, meal: PlanMeal, wish?: string): Promise<PlanMeal> {
  const current = meal.items.reduce(
    (a, it) => ({
      calories: a.calories + it.nutrients.calories,
      protein: a.protein + it.nutrients.protein,
      carbs: a.carbs + it.nutrients.carbs,
      fat: a.fat + it.nutrients.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const result = await callClaudeJSON<RawMeal>({
    system: PLAN_SYSTEM,
    schema: PLAN_MEAL_SCHEMA,
    content: [
      {
        type: 'text',
        text: `${userContext(profile)}

Reemplaza esta comida (${meal.mealType}): "${meal.name}".
Debe tener macros parecidos: ${macrosText(current)}.
Que sea un plato diferente.${wish?.trim() ? ` Lo que quiero: ${wish.trim()}.` : ''}`,
      },
    ],
  });
  return { ...toMeal({ ...result, mealType: meal.mealType }), id: meal.id };
}

// ---------- Recetas con los macros que faltan ----------

export interface Recipe {
  name: string;
  prepMinutes: number;
  ingredients: { name: string; grams: number }[];
  steps: string[];
  nutrients: Nutrients;
  totalGrams: number;
}

export async function recipesForRemaining(profile: UserProfile, remaining: Nutrients, available: string): Promise<Recipe[]> {
  const result = await callClaudeJSON<{
    recipes: Array<{
      name: string;
      prepMinutes: number;
      ingredients: { name: string; grams: number }[];
      steps: string[];
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    }>;
  }>({
    system: `${NUTRITIONIST_BASE}
Sugieres recetas fit, ricas y rápidas (menos de 30 minutos si se puede).`,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['recipes'],
      properties: {
        recipes: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['name', 'prepMinutes', 'ingredients', 'steps', 'calories', 'protein', 'carbs', 'fat'],
            properties: {
              name: { type: 'string' },
              prepMinutes: { type: 'number' },
              ingredients: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['name', 'grams'],
                  properties: { name: { type: 'string' }, grams: { type: 'number' } },
                },
              },
              steps: { type: 'array', items: { type: 'string' } },
              calories: { type: 'number' },
              protein: { type: 'number' },
              carbs: { type: 'number' },
              fat: { type: 'number' },
            },
          },
        },
      },
    },
    content: [
      {
        type: 'text',
        text: `${userContext(profile)}

Para cerrar el día me faltan: ${macrosText(remaining)}.
${available.trim() ? `Tengo disponible: ${available.trim()}. Usa principalmente esto.` : 'No tengo ingredientes específicos; usa cosas comunes.'}
Dame 3 recetas distintas que se acerquen lo más posible a esos macros (una porción cada una).`,
      },
    ],
  });
  return (result.recipes ?? []).map((r) => ({
    name: r.name,
    prepMinutes: Math.round(clean(r.prepMinutes)),
    ingredients: (r.ingredients ?? []).map((i) => ({ name: i.name, grams: Math.round(clean(i.grams)) })),
    steps: r.steps ?? [],
    nutrients: nutrientsOf(r),
    totalGrams: (r.ingredients ?? []).reduce((a, i) => a + clean(i.grams), 0),
  }));
}

// ---------- Food Insights ----------

export interface FoodInsight {
  verdict: 'encaja' | 'con moderación' | 'mejor evitar';
  summary: string;
  estimate: { name: string; grams: number; nutrients: Nutrients };
  alternatives: { name: string; grams: number; nutrients: Nutrients; why: string }[];
}

export async function askFoodInsight(profile: UserProfile, consumed: Nutrients, question: string): Promise<FoodInsight> {
  const r = await callClaudeJSON<{
    verdict: FoodInsight['verdict'];
    summary: string;
    estimate: RawItem;
    alternatives: Array<RawItem & { why: string }>;
  }>({
    system: `${NUTRITIONIST_BASE}
Evalúas si un alimento o comida encaja en el día del usuario según lo que ya comió y su meta.
"summary": 2–4 frases explicando por qué, con números concretos. "alternatives": 2 o 3 reemplazos más eficientes para su objetivo (más proteína, menos calorías vacías), cada uno con una razón corta.`,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['verdict', 'summary', 'estimate', 'alternatives'],
      properties: {
        verdict: { type: 'string', enum: ['encaja', 'con moderación', 'mejor evitar'] },
        summary: { type: 'string' },
        estimate: { type: 'object', additionalProperties: false, required: FOOD_REQUIRED, properties: FOOD_PROPS },
        alternatives: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: [...FOOD_REQUIRED, 'why'],
            properties: { ...FOOD_PROPS, why: { type: 'string' } },
          },
        },
      },
    },
    content: [
      {
        type: 'text',
        text: `${userContext(profile)}
Hoy ya consumí: ${macrosText(consumed)}.

Mi pregunta: ${question.trim()}`,
      },
    ],
  });
  return {
    verdict: r.verdict,
    summary: r.summary,
    estimate: { name: r.estimate?.name ?? question, grams: Math.round(clean(r.estimate?.grams)), nutrients: nutrientsOf(r.estimate ?? {}) },
    alternatives: (r.alternatives ?? []).map((a) => ({ name: a.name, grams: Math.round(clean(a.grams)), nutrients: nutrientsOf(a), why: a.why })),
  };
}

// ---------- Comparador ----------

export interface ComparedFood {
  name: string;
  grams: number;
  nutrients: Nutrients;
  fiber: number;
  sugar: number;
  qualityScore: number; // 1–10
  pros: string[];
  cons: string[];
}

export interface FoodComparison {
  a: ComparedFood;
  b: ComparedFood;
  winner: 'a' | 'b' | 'empate';
  verdict: string;
}

export async function compareFoods(profile: UserProfile, foodA: string, foodB: string): Promise<FoodComparison> {
  const side = {
    type: 'object',
    additionalProperties: false,
    required: [...FOOD_REQUIRED, 'fiber', 'sugar', 'qualityScore', 'pros', 'cons'],
    properties: {
      ...FOOD_PROPS,
      fiber: { type: 'number' },
      sugar: { type: 'number' },
      qualityScore: { type: 'number' },
      pros: { type: 'array', items: { type: 'string' } },
      cons: { type: 'array', items: { type: 'string' } },
    },
  };
  type RawSide = RawItem & { fiber: number; sugar: number; qualityScore: number; pros: string[]; cons: string[] };
  const r = await callClaudeJSON<{ a: RawSide; b: RawSide; winner: FoodComparison['winner']; verdict: string }>({
    system: `${NUTRITIONIST_BASE}
Comparas dos alimentos lado a lado para el objetivo del usuario. Usa la misma porción típica para ambos si son del mismo tipo (o 100 g si no hay porción clara).
"qualityScore" de 1 a 10 (densidad de nutrientes, proteína, fibra, poco procesado). "verdict": 2–3 frases con la recomendación.`,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['a', 'b', 'winner', 'verdict'],
      properties: { a: side, b: side, winner: { type: 'string', enum: ['a', 'b', 'empate'] }, verdict: { type: 'string' } },
    },
    content: [{ type: 'text', text: `${userContext(profile)}\n\nCompara:\nA) ${foodA.trim()}\nB) ${foodB.trim()}` }],
  });
  const toSide = (s: RawSide): ComparedFood => ({
    name: s.name,
    grams: Math.round(clean(s.grams)),
    nutrients: nutrientsOf(s),
    fiber: clean(s.fiber),
    sugar: clean(s.sugar),
    qualityScore: Math.min(Math.max(Math.round(clean(s.qualityScore)), 1), 10),
    pros: s.pros ?? [],
    cons: s.cons ?? [],
  });
  return { a: toSide(r.a), b: toSide(r.b), winner: r.winner, verdict: r.verdict };
}
