// Registro de comida con IA (Claude): por FOTO o por TEXTO ("2 huevos y un pan de agua").
// Devuelve alimentos con gramos y macros estimados que el usuario revisa antes de guardarlos.

import { Nutrients } from '@/domain/types';
import { AIError, AI_MODEL, FOOD_PROPS, FOOD_REQUIRED, callClaudeJSON, clean } from './claude';

export { AIError, AI_MODEL };

export interface ParsedFood {
  name: string;
  grams: number;
  nutrients: Nutrients;
  confidence: 'alta' | 'media' | 'baja';
}

export interface AIFoodResult {
  items: ParsedFood[];
  notes: string;
}

const SYSTEM_PROMPT = `Eres un nutricionista experto en estimar porciones y macronutrientes, incluida la comida dominicana y caribeña (moro, locrio, sancocho, mangú, tostones, habichuelas guisadas, pollo guisado, chicharrón, pastelón, yaroa, etc.).

Tu tarea: identificar cada alimento que el usuario comió y estimar su peso y sus macros.

Reglas:
- Separa los platos mixtos en sus componentes cuando se distingan (ej. "arroz blanco", "habichuelas guisadas", "pollo guisado", "ensalada verde"), cada uno con su propio peso.
- Usa pesos de la comida YA COCIDA/servida, en gramos (líquidos: 1 ml ≈ 1 g).
- En fotos, calcula el tamaño usando referencias visibles (plato estándar ~26 cm, cubiertos, manos, vasos). Incluye aceite o salsas visibles.
- Los macros son para la porción completa de ese alimento, no por 100 g.
- Las calorías deben cuadrar aproximadamente con 4·proteína + 4·carbohidratos + 9·grasa.
- "confidence": "alta" si el alimento y la porción son claros, "media" si estimaste la porción, "baja" si no estás seguro de qué es.
- Nombres cortos en español, como los diría un dominicano.
- Si la imagen o el texto no muestran comida, devuelve "items" vacío y explícalo en "notes".
- En "notes" pon en una o dos frases cualquier suposición importante (ej. "Asumí arroz frito por el color").`;

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items', 'notes'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [...FOOD_REQUIRED, 'confidence'],
        properties: { ...FOOD_PROPS, confidence: { type: 'string', enum: ['alta', 'media', 'baja'] } },
      },
    },
    notes: { type: 'string' },
  },
};

type RawResult = {
  items: Array<{ name: string; grams: number; calories: number; protein: number; carbs: number; fat: number; confidence: ParsedFood['confidence'] }>;
  notes: string;
};

async function analyze(content: Parameters<typeof callClaudeJSON>[0]['content']): Promise<AIFoodResult> {
  const parsed = await callClaudeJSON<RawResult>({ system: SYSTEM_PROMPT, content, schema: OUTPUT_SCHEMA });
  return {
    notes: parsed.notes ?? '',
    items: (parsed.items ?? [])
      .filter((i) => i.name && clean(i.grams) > 0)
      .map((i) => ({
        name: i.name.trim(),
        grams: Math.round(clean(i.grams)),
        confidence: i.confidence,
        nutrients: { calories: clean(i.calories), protein: clean(i.protein), carbs: clean(i.carbs), fat: clean(i.fat) },
      })),
  };
}

/** "2 huevos revueltos, un pan de agua y un café con leche". */
export function analyzeFoodText(description: string): Promise<AIFoodResult> {
  return analyze([{ type: 'text', text: `Esto fue lo que comí: ${description.trim()}` }]);
}

/** Foto en base64 (JPEG). `note` es un detalle opcional del usuario ("me comí la mitad"). */
export function analyzeFoodPhoto(base64Jpeg: string, note?: string): Promise<AIFoodResult> {
  return analyze([
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64Jpeg } },
    {
      type: 'text',
      text: note?.trim()
        ? `Identifica lo que hay en esta foto de mi comida. Detalle extra: ${note.trim()}`
        : 'Identifica lo que hay en esta foto de mi comida.',
    },
  ]);
}
