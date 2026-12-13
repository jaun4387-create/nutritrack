// Hábitos, biometría y planificación: agua, medidas corporales, ayuno, plan de comidas y lista de compras.
// Separado de AppDataProvider para que cada parte sea más fácil de mantener.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BodyMeasurement,
  DayKey,
  FastingSession,
  MealPlan,
  PlanDay,
  PlanMeal,
  WaterEntry,
} from '@/domain/types';
import { newId } from './repository';

const KEYS = {
  water: 'nt.v1.water',
  measurements: 'nt.v1.measurements',
  fasts: 'nt.v1.fasts',
  plan: 'nt.v1.plan',
  shoppingChecked: 'nt.v1.shoppingChecked',
} as const;

/** useState que se guarda solo en AsyncStorage. */
function usePersisted<T>(key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const loadedRef = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(key).then((raw) => {
      if (raw) {
        try {
          setValue(JSON.parse(raw) as T);
        } catch {
          /* dato corrupto: se ignora */
        }
      }
      loadedRef.current = true;
      setLoaded(true);
    });
  }, [key]);

  useEffect(() => {
    if (loadedRef.current) AsyncStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue, loaded];
}

interface Extras {
  ready: boolean;

  water: WaterEntry[];
  addWater(ml: number, day: DayKey): void;
  undoWater(day: DayKey): void;

  measurements: BodyMeasurement[];
  saveMeasurement(m: Omit<BodyMeasurement, 'id'>): void;
  deleteMeasurement(id: string): void;

  fasts: FastingSession[];
  activeFast: FastingSession | null;
  startFast(targetHours: number): void;
  endFast(): void;
  deleteFast(id: string): void;

  plan: MealPlan | null;
  setPlanDays(days: PlanDay[]): void;
  updatePlanDay(day: DayKey, meals: PlanMeal[]): void;
  clearPlan(): void;

  shoppingChecked: Record<string, boolean>;
  toggleShopping(key: string): void;
  clearShoppingChecks(): void;

  resetExtras(): Promise<void>;
}

const Ctx = createContext<Extras | null>(null);

export function ExtrasProvider({ children }: { children: React.ReactNode }) {
  const [water, setWater, l1] = usePersisted<WaterEntry[]>(KEYS.water, []);
  const [measurements, setMeasurements, l2] = usePersisted<BodyMeasurement[]>(KEYS.measurements, []);
  const [fasts, setFasts, l3] = usePersisted<FastingSession[]>(KEYS.fasts, []);
  const [plan, setPlan, l4] = usePersisted<MealPlan | null>(KEYS.plan, null);
  const [shoppingChecked, setShoppingChecked, l5] = usePersisted<Record<string, boolean>>(KEYS.shoppingChecked, {});
  const ready = l1 && l2 && l3 && l4 && l5;

  // ---------- Agua ----------
  const addWater = useCallback((ml: number, day: DayKey) => {
    if (ml <= 0) return;
    setWater((w) => [...w, { id: newId(), day, ml, at: new Date().toISOString() }]);
  }, [setWater]);

  const undoWater = useCallback((day: DayKey) => {
    setWater((w) => {
      const idx = [...w].reverse().findIndex((e) => e.day === day);
      if (idx < 0) return w;
      const realIdx = w.length - 1 - idx;
      return w.filter((_, i) => i !== realIdx);
    });
  }, [setWater]);

  // ---------- Medidas ----------
  const saveMeasurement = useCallback((m: Omit<BodyMeasurement, 'id'>) => {
    setMeasurements((list) => [...list.filter((x) => x.date !== m.date), { ...m, id: newId() }]);
  }, [setMeasurements]);

  const deleteMeasurement = useCallback((id: string) => {
    setMeasurements((list) => list.filter((x) => x.id !== id));
  }, [setMeasurements]);

  // ---------- Ayuno ----------
  const activeFast = fasts.find((f) => f.end === null) ?? null;

  const startFast = useCallback((targetHours: number) => {
    setFasts((list) =>
      list.some((f) => f.end === null)
        ? list
        : [...list, { id: newId(), start: new Date().toISOString(), end: null, targetHours }],
    );
  }, [setFasts]);

  const endFast = useCallback(() => {
    setFasts((list) => list.map((f) => (f.end === null ? { ...f, end: new Date().toISOString() } : f)));
  }, [setFasts]);

  const deleteFast = useCallback((id: string) => {
    setFasts((list) => list.filter((f) => f.id !== id));
  }, [setFasts]);

  // ---------- Plan ----------
  const setPlanDays = useCallback((days: PlanDay[]) => {
    setPlan({ id: newId(), createdAt: new Date().toISOString(), days });
    setShoppingChecked({});
  }, [setPlan, setShoppingChecked]);

  const updatePlanDay = useCallback((day: DayKey, meals: PlanMeal[]) => {
    setPlan((p) => (p ? { ...p, days: p.days.map((d) => (d.day === day ? { ...d, meals } : d)) } : p));
  }, [setPlan]);

  const clearPlan = useCallback(() => {
    setPlan(null);
    setShoppingChecked({});
  }, [setPlan, setShoppingChecked]);

  const toggleShopping = useCallback((key: string) => {
    setShoppingChecked((s) => ({ ...s, [key]: !s[key] }));
  }, [setShoppingChecked]);

  const clearShoppingChecks = useCallback(() => setShoppingChecked({}), [setShoppingChecked]);

  const resetExtras = useCallback(async () => {
    await AsyncStorage.multiRemove(Object.values(KEYS));
    setWater([]);
    setMeasurements([]);
    setFasts([]);
    setPlan(null);
    setShoppingChecked({});
  }, [setWater, setMeasurements, setFasts, setPlan, setShoppingChecked]);

  const value = useMemo<Extras>(
    () => ({
      ready,
      water, addWater, undoWater,
      measurements, saveMeasurement, deleteMeasurement,
      fasts, activeFast, startFast, endFast, deleteFast,
      plan, setPlanDays, updatePlanDay, clearPlan,
      shoppingChecked, toggleShopping, clearShoppingChecks,
      resetExtras,
    }),
    [ready, water, addWater, undoWater, measurements, saveMeasurement, deleteMeasurement, fasts, activeFast,
      startFast, endFast, deleteFast, plan, setPlanDays, updatePlanDay, clearPlan, shoppingChecked,
      toggleShopping, clearShoppingChecks, resetExtras],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useExtras(): Extras {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useExtras debe usarse dentro de <ExtrasProvider>');
  return ctx;
}
