// Repositorio de persistencia local. Aísla AsyncStorage del resto de la app:
// si más adelante quieres migrar a SQLite, solo cambias este archivo.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { FoodItem, MealLog, UserProfile, WeightEntry } from '@/domain/types';

const KEYS = {
  profile: 'nt.v1.profile',
  foods: 'nt.v1.foods',
  logs: 'nt.v1.logs',
  weights: 'nt.v1.weights',
  seeded: 'nt.v1.seeded',
} as const;

export interface PersistedState {
  profile: UserProfile | null;
  foods: FoodItem[];
  logs: MealLog[];
  weights: WeightEntry[];
  seeded: boolean;
}

function parse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function loadAll(): Promise<PersistedState> {
  const [profile, foods, logs, weights, seeded] = await Promise.all([
    AsyncStorage.getItem(KEYS.profile),
    AsyncStorage.getItem(KEYS.foods),
    AsyncStorage.getItem(KEYS.logs),
    AsyncStorage.getItem(KEYS.weights),
    AsyncStorage.getItem(KEYS.seeded),
  ]);
  return {
    profile: parse<UserProfile | null>(profile, null),
    foods: parse<FoodItem[]>(foods, []),
    logs: parse<MealLog[]>(logs, []),
    weights: parse<WeightEntry[]>(weights, []),
    seeded: seeded === 'true',
  };
}

export const saveProfile = (p: UserProfile | null) =>
  p ? AsyncStorage.setItem(KEYS.profile, JSON.stringify(p)) : AsyncStorage.removeItem(KEYS.profile);
export const saveFoods = (f: FoodItem[]) => AsyncStorage.setItem(KEYS.foods, JSON.stringify(f));
export const saveLogs = (l: MealLog[]) => AsyncStorage.setItem(KEYS.logs, JSON.stringify(l));
export const saveWeights = (w: WeightEntry[]) => AsyncStorage.setItem(KEYS.weights, JSON.stringify(w));
export const markSeeded = () => AsyncStorage.setItem(KEYS.seeded, 'true');

export async function clearAll() {
  await AsyncStorage.multiRemove(Object.values(KEYS));
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
