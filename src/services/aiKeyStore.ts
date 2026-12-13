// Guarda la API key de Claude cifrada en el Keychain del iPhone (expo-secure-store).
// En web (solo para pruebas en la PC) cae a AsyncStorage porque SecureStore no existe ahí.
// La clave NUNCA va en el código ni en el repositorio: el usuario la escribe en la app.

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'nt.anthropicApiKey';

export async function getApiKey(): Promise<string | null> {
  if (Platform.OS === 'web') return AsyncStorage.getItem(KEY);
  return SecureStore.getItemAsync(KEY);
}

export async function setApiKey(value: string): Promise<void> {
  const v = value.trim();
  if (Platform.OS === 'web') return AsyncStorage.setItem(KEY, v);
  return SecureStore.setItemAsync(KEY, v);
}

export async function clearApiKey(): Promise<void> {
  if (Platform.OS === 'web') return AsyncStorage.removeItem(KEY);
  return SecureStore.deleteItemAsync(KEY);
}

/** "sk-ant-…a1b2" para mostrar sin revelar la clave. */
export const maskKey = (k: string) => (k.length > 12 ? `${k.slice(0, 7)}…${k.slice(-4)}` : '••••');
