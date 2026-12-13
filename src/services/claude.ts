// Cliente compartido de Claude para todas las funciones de IA de la app.
// La API key vive cifrada en el Keychain del teléfono (aiKeyStore.ts).
// Uso personal: la app llama a la API directo. Si algún día publicas la app, mueve esto a un servidor.

import Anthropic from '@anthropic-ai/sdk';
import { UserProfile, goalLabel, protocolLabel } from '@/domain/types';
import { getApiKey } from './aiKeyStore';

export const AI_MODEL = 'claude-opus-5-5';

export class AIError extends Error {
  constructor(
    message: string,
    public kind: 'noKey' | 'badKey' | 'rateLimit' | 'network' | 'refusal' | 'parse' | 'other',
  ) {
    super(message);
  }
}

async function makeClient(): Promise<Anthropic> {
  const apiKey = await getApiKey();
  if (!apiKey) throw new AIError('Falta tu API key de Claude. Agrégala en Perfil → Inteligencia artificial.', 'noKey');
  // dangerouslyAllowBrowser: la app corre en el teléfono (entorno tipo navegador). Aceptable aquí porque
  // la clave es tuya y está guardada en el Keychain de tu propio dispositivo.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 120_000 });
}

/**
 * Llama a Claude con salida estructurada: la respuesta llega como JSON que cumple `schema`.
 * Incluye fallback del servidor (si el modelo rechaza por error, otro modelo reintenta en la misma llamada).
 */
export async function callClaudeJSON<T>(args: {
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  schema: Record<string, unknown>;
  effort?: 'low' | 'medium' | 'high';
}): Promise<T> {
  const client = await makeClient();

  let response: Anthropic.Beta.BetaMessage;
  try {
    response = await client.beta.messages.create({
      model: AI_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: {
        effort: args.effort ?? 'medium',
        format: { type: 'json_schema', schema: args.schema },
      },
      system: args.system,
      messages: [{ role: 'user', content: args.content }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      throw new AIError('La API key no es válida. Revísala en Perfil → Inteligencia artificial.', 'badKey');
    } else if (error instanceof Anthropic.PermissionDeniedError) {
      throw new AIError('Tu cuenta de Claude no tiene acceso a este modelo o no tiene saldo.', 'badKey');
    } else if (error instanceof Anthropic.RateLimitError) {
      throw new AIError('Demasiadas solicitudes seguidas. Espera un momento y vuelve a intentar.', 'rateLimit');
    } else if (error instanceof Anthropic.APIConnectionError) {
      throw new AIError('Sin conexión a internet (o la IA tardó demasiado).', 'network');
    } else if (error instanceof Anthropic.APIError) {
      throw new AIError(`Error de la IA (${error.status ?? '?'}). Intenta de nuevo.`, 'other');
    }
    throw new AIError('Error inesperado al llamar a la IA.', 'other');
  }

  if (response.stop_reason === 'refusal') {
    throw new AIError('La IA no pudo responder esto. Prueba reformulándolo.', 'refusal');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AIError('La respuesta de la IA quedó incompleta. Intenta de nuevo.', 'parse');
  }

  const text = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AIError('La respuesta de la IA llegó incompleta. Intenta de nuevo.', 'parse');
  }
}

/** Texto con el perfil nutricional del usuario para darle contexto a la IA. */
export function userContext(p: UserProfile): string {
  const lines = [
    `Objetivo: ${goalLabel(p.goal)}. Peso: ${p.weightKg} kg.`,
    `Meta diaria: ${p.targets.calories} kcal, proteína ${p.targets.protein} g, carbohidratos ${p.targets.carbs} g, grasas ${p.targets.fat} g.`,
    `Protocolo de dieta: ${protocolLabel(p.protocol)}.`,
  ];
  if (p.exclusions?.length) lines.push(`NUNCA incluir (alergias/exclusiones): ${p.exclusions.join(', ')}.`);
  if (p.preferences?.trim()) lines.push(`Preferencias: ${p.preferences.trim()}`);
  return lines.join('\n');
}

export const NUTRITIONIST_BASE = `Eres un nutricionista deportivo experto, incluida la comida dominicana y caribeña.
Hablas en español dominicano neutro, claro y breve. Usas pesos de comida cocida/servida en gramos.
Las calorías deben cuadrar aproximadamente con 4·proteína + 4·carbohidratos + 9·grasa.
Respeta SIEMPRE las exclusiones y alergias del usuario.`;

/** Esquema reutilizable de un alimento con macros. */
export const FOOD_PROPS = {
  name: { type: 'string' },
  grams: { type: 'number' },
  calories: { type: 'number' },
  protein: { type: 'number' },
  carbs: { type: 'number' },
  fat: { type: 'number' },
} as const;
export const FOOD_REQUIRED = ['name', 'grams', 'calories', 'protein', 'carbs', 'fat'];

export const clean = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);
