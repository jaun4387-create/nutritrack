// Estado global de la app + acciones (capa "ViewModel" compartida).
// Las pantallas leen datos y llaman acciones; nunca tocan el almacenamiento directo.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityLevel,
  DayKey,
  FoodItem,
  Goal,
  MealLog,
  MealType,
  Nutrients,
  Protocol,
  Sex,
  UserProfile,
  WeightEntry,
} from '@/domain/types';
import { ageFrom, computePlan, macroTargets, nutrientsForGrams, scale } from '@/domain/nutrition';
import * as repo from './repository';
import { buildSeedFoods } from './seedFoods';
import { toDayKey } from '@/utils/date';

export interface ProfileInput {
  name: string;
  birthDate: string;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  activityLevel: ActivityLevel;
  goal: Goal;
}

export type FoodInput = Omit<FoodItem, 'id' | 'useCount' | 'lastUsedAt' | 'createdAt'>;

interface AppData {
  ready: boolean;
  profile: UserProfile | null;
  foods: FoodItem[];
  logs: MealLog[];
  weights: WeightEntry[];

  saveProfile(input: ProfileInput): void;
  setCustomTargets(targets: Nutrients): void;
  resetTargets(): void;
  /** Protocolo, exclusiones, preferencias y meta de agua. Recalcula metas (salvo personalizadas). */
  saveDietSettings(settings: DietSettings): void;
  /** Aplica una meta calórica nueva repartiendo macros según el protocolo (ajuste inteligente). */
  applyCalories(calories: number): void;

  addFood(input: FoodInput): string;
  updateFood(id: string, input: FoodInput): void;
  deleteFood(id: string): void;
  toggleFavorite(id: string): void;

  logFood(args: { foodId: string; grams: number; mealType: MealType; day: DayKey }): void;
  /** Registra un alimento sin ficha previa (p. ej. estimado por IA). Opcionalmente lo guarda en Mis Alimentos. */
  logCustom(args: {
    name: string;
    grams: number;
    nutrients: Nutrients;
    mealType: MealType;
    day: DayKey;
    saveAsFood?: boolean;
    source?: FoodItem['source'];
  }): void;
  updateLog(id: string, args: { grams: number; mealType: MealType }): void;
  deleteLog(id: string): void;

  addWeight(weightKg: number, day: DayKey, note?: string): void;
  deleteWeight(id: string): void;

  resetAll(): Promise<void>;
}

const Ctx = createContext<AppData | null>(null);

/** Construye/actualiza un perfil recalculando el plan (respeta metas personalizadas). */
function buildProfile(
  input: ProfileInput,
  previous: UserProfile | null,
  forceRecalc = false,
  diet?: DietSettings,
): UserProfile {
  const protocol = diet?.protocol ?? previous?.protocol ?? 'balanced';
  const plan = computePlan({
    weightKg: input.weightKg,
    heightCm: input.heightCm,
    age: ageFrom(input.birthDate),
    sex: input.sex,
    activityLevel: input.activityLevel,
    goal: input.goal,
    protocol,
  });
  const keepCustom = !!previous?.usesCustomTargets && !forceRecalc;
  const now = new Date().toISOString();
  return {
    ...input,
    bmr: plan.bmr,
    tdee: plan.tdee,
    targets: keepCustom ? previous!.targets : plan.targets,
    usesCustomTargets: keepCustom,
    protocol,
    exclusions: diet?.exclusions ?? previous?.exclusions ?? [],
    preferences: diet?.preferences ?? previous?.preferences ?? '',
    waterGoalMl: diet?.waterGoalMl ?? previous?.waterGoalMl ?? Math.round((input.weightKg * 35) / 50) * 50,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };
}

export interface DietSettings {
  protocol: Protocol;
  exclusions: string[];
  preferences: string;
  waterGoalMl: number;
}

const profileToInput = (p: UserProfile): ProfileInput => ({
  name: p.name,
  birthDate: p.birthDate,
  sex: p.sex,
  heightCm: p.heightCm,
  weightKg: p.weightKg,
  targetWeightKg: p.targetWeightKg,
  activityLevel: p.activityLevel,
  goal: p.goal,
});

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [logs, setLogs] = useState<MealLog[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const loaded = useRef(false);

  // Carga inicial
  useEffect(() => {
    (async () => {
      const s = await repo.loadAll();
      let initialFoods = s.foods;
      if (!s.seeded && s.foods.length === 0) {
        initialFoods = buildSeedFoods(repo.newId);
        await repo.saveFoods(initialFoods);
        await repo.markSeeded();
      }
      setProfile(s.profile);
      setFoods(initialFoods);
      setLogs(s.logs);
      setWeights(s.weights);
      loaded.current = true;
      setReady(true);
    })();
  }, []);

  // Persistencia automática al cambiar cada colección
  useEffect(() => { if (loaded.current) repo.saveProfile(profile); }, [profile]);
  useEffect(() => { if (loaded.current) repo.saveFoods(foods); }, [foods]);
  useEffect(() => { if (loaded.current) repo.saveLogs(logs); }, [logs]);
  useEffect(() => { if (loaded.current) repo.saveWeights(weights); }, [weights]);

  // ---------- Perfil ----------

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const weightsRef = useRef(weights);
  weightsRef.current = weights;

  const saveProfile = useCallback((input: ProfileInput) => {
    const prev = profileRef.current;
    setProfile(buildProfile(input, prev));
    if (!prev || prev.weightKg !== input.weightKg) {
      // Registra el peso inicial/actualizado en el historial (uno por día).
      const day = toDayKey();
      setWeights((ws) => [
        ...ws.filter((w) => w.date !== day),
        { id: repo.newId(), date: day, weightKg: input.weightKg },
      ]);
    }
  }, []);

  const setCustomTargets = useCallback((t: Nutrients) => {
    setProfile((p) =>
      p
        ? {
            ...p,
            targets: {
              calories: Math.round(t.calories),
              protein: Math.round(t.protein),
              carbs: Math.round(t.carbs),
              fat: Math.round(t.fat),
            },
            usesCustomTargets: true,
            updatedAt: new Date().toISOString(),
          }
        : p,
    );
  }, []);

  const resetTargets = useCallback(() => {
    setProfile((p) => (p ? buildProfile(profileToInput(p), p, true) : p));
  }, []);

  const saveDietSettings = useCallback((settings: DietSettings) => {
    setProfile((p) => (p ? buildProfile(profileToInput(p), p, false, settings) : p));
  }, []);

  const applyCalories = useCallback((calories: number) => {
    setProfile((p) =>
      p
        ? {
            ...p,
            targets: macroTargets(calories, p.weightKg, p.goal, p.protocol),
            usesCustomTargets: true,
            updatedAt: new Date().toISOString(),
          }
        : p,
    );
  }, []);

  // ---------- Alimentos ----------

  const addFood = useCallback((input: FoodInput) => {
    const id = repo.newId();
    setFoods((fs) => [...fs, { ...input, id, useCount: 0, createdAt: new Date().toISOString() }]);
    return id;
  }, []);

  const updateFood = useCallback((id: string, input: FoodInput) => {
    setFoods((fs) => fs.map((f) => (f.id === id ? { ...f, ...input } : f)));
  }, []);

  const deleteFood = useCallback((id: string) => {
    setFoods((fs) => fs.filter((f) => f.id !== id));
    // Los registros quedan (tienen snapshot); solo se rompe el vínculo.
    setLogs((ls) => ls.map((l) => (l.foodId === id ? { ...l, foodId: null } : l)));
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFoods((fs) => fs.map((f) => (f.id === id ? { ...f, isFavorite: !f.isFavorite } : f)));
  }, []);

  // ---------- Diario ----------

  const foodsRef = useRef(foods);
  foodsRef.current = foods;

  const logFood = useCallback((args: { foodId: string; grams: number; mealType: MealType; day: DayKey }) => {
    const food = foodsRef.current.find((f) => f.id === args.foodId);
    if (!food || args.grams <= 0) return;
    const entry: MealLog = {
      id: repo.newId(),
      day: args.day,
      loggedAt: new Date().toISOString(),
      mealType: args.mealType,
      quantityGrams: args.grams,
      foodId: food.id,
      foodName: food.name,
      nutrients: nutrientsForGrams(food, args.grams),
    };
    setLogs((ls) => [...ls, entry]);
    setFoods((fs) =>
      fs.map((f) => (f.id === food.id ? { ...f, useCount: f.useCount + 1, lastUsedAt: new Date().toISOString() } : f)),
    );
  }, []);

  const logCustom = useCallback(
    (args: {
      name: string;
      grams: number;
      nutrients: Nutrients;
      mealType: MealType;
      day: DayKey;
      saveAsFood?: boolean;
      source?: FoodItem['source'];
    }) => {
      if (args.grams <= 0 || !args.name.trim()) return;
      const now = new Date().toISOString();
      let foodId: string | null = null;
      if (args.saveAsFood) {
        foodId = repo.newId();
        const food: FoodItem = {
          id: foodId,
          name: args.name.trim(),
          servingName: `${Math.round(args.grams)} g`,
          servingGrams: args.grams,
          perServing: args.nutrients,
          source: args.source ?? 'aiEstimate',
          isRecipe: false,
          isFavorite: false,
          useCount: 1,
          lastUsedAt: now,
          createdAt: now,
        };
        setFoods((fs) => [...fs, food]);
      }
      setLogs((ls) => [
        ...ls,
        {
          id: repo.newId(),
          day: args.day,
          loggedAt: now,
          mealType: args.mealType,
          quantityGrams: args.grams,
          foodId,
          foodName: args.name.trim(),
          nutrients: args.nutrients,
        },
      ]);
    },
    [],
  );

  const updateLog = useCallback((id: string, args: { grams: number; mealType: MealType }) => {
    if (args.grams <= 0) return;
    setLogs((ls) =>
      ls.map((l) => {
        if (l.id !== id) return l;
        const food = l.foodId ? foodsRef.current.find((f) => f.id === l.foodId) : undefined;
        const nutrients = food
          ? nutrientsForGrams(food, args.grams)
          : l.quantityGrams > 0
            ? scale(l.nutrients, args.grams / l.quantityGrams)
            : l.nutrients;
        return { ...l, quantityGrams: args.grams, mealType: args.mealType, nutrients };
      }),
    );
  }, []);

  const deleteLog = useCallback((id: string) => {
    setLogs((ls) => ls.filter((l) => l.id !== id));
  }, []);

  // ---------- Peso ----------

  const addWeight = useCallback((weightKg: number, day: DayKey, note?: string) => {
    if (weightKg <= 0) return;
    const others = weightsRef.current.filter((w) => w.date !== day);
    setWeights([...others, { id: repo.newId(), date: day, weightKg, note }]);
    // Solo si es el registro más reciente actualiza el peso del perfil y recalcula metas.
    const isLatest = others.every((w) => w.date < day);
    const p = profileRef.current;
    if (isLatest && p) setProfile(buildProfile({ ...profileToInput(p), weightKg }, p));
  }, []);

  const deleteWeight = useCallback((id: string) => {
    setWeights((ws) => ws.filter((w) => w.id !== id));
  }, []);

  const resetAll = useCallback(async () => {
    await repo.clearAll();
    const seeded = buildSeedFoods(repo.newId);
    setProfile(null);
    setLogs([]);
    setWeights([]);
    setFoods(seeded);
    await repo.markSeeded();
  }, []);

  const value = useMemo<AppData>(
    () => ({
      ready, profile, foods, logs, weights,
      saveProfile, setCustomTargets, resetTargets, saveDietSettings, applyCalories,
      addFood, updateFood, deleteFood, toggleFavorite,
      logFood, logCustom, updateLog, deleteLog,
      addWeight, deleteWeight, resetAll,
    }),
    [ready, profile, foods, logs, weights, saveProfile, setCustomTargets, resetTargets, saveDietSettings, applyCalories, addFood, updateFood,
      deleteFood, toggleFavorite, logFood, logCustom, updateLog, deleteLog, addWeight, deleteWeight, resetAll],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppData {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppData debe usarse dentro de <AppDataProvider>');
  return ctx;
}
