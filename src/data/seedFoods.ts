// Alimentos iniciales con valores APROXIMADOS (referencias generales de tablas nutricionales).
// El usuario puede editarlos o borrarlos desde "Mis Alimentos".

import { FoodItem } from '@/domain/types';

type Seed = Pick<FoodItem, 'name' | 'servingName' | 'servingGrams' | 'perServing'> & { isRecipe?: boolean };

const seeds: Seed[] = [
  { name: 'Arroz blanco cocido', servingName: '1 taza', servingGrams: 160, perServing: { calories: 208, protein: 4.3, carbs: 45, fat: 0.5 } },
  { name: 'Habichuelas rojas guisadas', servingName: '1 cucharón', servingGrams: 125, perServing: { calories: 140, protein: 7.5, carbs: 21, fat: 2.5 }, isRecipe: true },
  { name: 'Pollo guisado', servingName: '1 pieza', servingGrams: 120, perServing: { calories: 230, protein: 28, carbs: 3, fat: 12 }, isRecipe: true },
  { name: 'Pechuga de pollo a la plancha', servingName: '100 g', servingGrams: 100, perServing: { calories: 165, protein: 31, carbs: 0, fat: 3.6 } },
  { name: 'Huevo entero', servingName: '1 unidad', servingGrams: 50, perServing: { calories: 72, protein: 6.3, carbs: 0.4, fat: 4.8 } },
  { name: 'Plátano verde hervido', servingName: '1 unidad', servingGrams: 180, perServing: { calories: 209, protein: 1.4, carbs: 56, fat: 0.4 } },
  { name: 'Salami frito', servingName: '2 lonjas', servingGrams: 60, perServing: { calories: 210, protein: 8, carbs: 3, fat: 18 } },
  { name: 'Queso de freír frito', servingName: '1 lonja', servingGrams: 40, perServing: { calories: 150, protein: 8, carbs: 1, fat: 12 } },
  { name: 'Pan de agua', servingName: '1 unidad', servingGrams: 60, perServing: { calories: 160, protein: 5, carbs: 31, fat: 1.5 } },
  { name: 'Avena en hojuelas', servingName: '4 cdas', servingGrams: 40, perServing: { calories: 150, protein: 5, carbs: 27, fat: 2.7 } },
  { name: 'Guineo maduro', servingName: '1 unidad', servingGrams: 120, perServing: { calories: 107, protein: 1.3, carbs: 27, fat: 0.4 } },
  { name: 'Aguacate', servingName: '1/2 unidad', servingGrams: 100, perServing: { calories: 160, protein: 2, carbs: 8.5, fat: 14.7 } },
  { name: 'Leche entera', servingName: '1 vaso', servingGrams: 240, perServing: { calories: 146, protein: 7.9, carbs: 11.5, fat: 7.9 } },
];

export function buildSeedFoods(makeId: () => string): FoodItem[] {
  const now = new Date().toISOString();
  return seeds.map((s) => ({
    id: makeId(),
    name: s.name,
    servingName: s.servingName,
    servingGrams: s.servingGrams,
    perServing: s.perServing,
    source: s.isRecipe ? 'recipe' : 'manual',
    isRecipe: !!s.isRecipe,
    isFavorite: false,
    useCount: 0,
    createdAt: now,
  }));
}
