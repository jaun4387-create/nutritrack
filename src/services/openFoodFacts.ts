// FASE 2 — Open Food Facts (API gratuita, sin API key).
// Hoy se usa escribiendo el código de barras a mano en "Crear alimento".
// Más adelante el escáner de cámara (expo-camera) llamará a esta misma función.
// Docs: https://openfoodfacts.github.io/openfoodfacts-server/api/

import { Nutrients } from '@/domain/types';

export interface OFFProduct {
  name: string;
  brand?: string;
  barcode: string;
  per100g: Nutrients;
  servingGrams?: number;
}

const BASE = 'https://world.openfoodfacts.org/api/v2/product';

export async function fetchProductByBarcode(barcode: string): Promise<OFFProduct | null> {
  const code = barcode.replace(/\D/g, '');
  if (code.length < 6) return null;

  const res = await fetch(
    `${BASE}/${code}.json?fields=product_name,product_name_es,brands,nutriments,serving_quantity`,
  );
  if (!res.ok) return null;
  const json = await res.json();
  if (json.status !== 1 || !json.product) return null;

  const p = json.product;
  const n = p.nutriments ?? {};
  const kcal = Number(n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0));

  return {
    name: p.product_name_es || p.product_name || 'Producto sin nombre',
    brand: typeof p.brands === 'string' ? p.brands.split(',')[0].trim() : undefined,
    barcode: code,
    per100g: {
      calories: kcal || 0,
      protein: Number(n.proteins_100g ?? 0),
      carbs: Number(n.carbohydrates_100g ?? 0),
      fat: Number(n.fat_100g ?? 0),
    },
    servingGrams: p.serving_quantity ? Number(p.serving_quantity) : undefined,
  };
}
