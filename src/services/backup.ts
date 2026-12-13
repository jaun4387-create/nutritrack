// Respaldo: exporta todos tus datos a un archivo .json e impórtalo en otro teléfono o en la versión web.
// La API key de Claude NO se incluye en el respaldo.

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { toDayKey } from '@/utils/date';

const PREFIX = 'nt.v1.'; // solo datos de la app (la clave de IA usa otro nombre)

interface Backup {
  app: 'nutritrack';
  version: 1;
  exportedAt: string;
  data: Record<string, string>;
}

export async function exportBackup(): Promise<void> {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  const pairs = await AsyncStorage.multiGet(keys);
  const data: Record<string, string> = {};
  pairs.forEach(([k, v]) => {
    if (v !== null) data[k] = v;
  });
  const backup: Backup = { app: 'nutritrack', version: 1, exportedAt: new Date().toISOString(), data };
  const json = JSON.stringify(backup);
  const name = `nutritrack-respaldo-${toDayKey()}.json`;

  if (Platform.OS === 'web') {
    // En el navegador: descarga el archivo.
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(json);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
}

/** Devuelve false si el usuario canceló. Lanza Error si el archivo no es un respaldo válido. */
export async function importBackup(): Promise<boolean> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (result.canceled || !result.assets?.length) return false;
  const asset = result.assets[0];
  const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();

  let backup: Backup;
  try {
    backup = JSON.parse(text) as Backup;
  } catch {
    throw new Error('Ese archivo no es un respaldo de NutriTrack.');
  }
  if (backup?.app !== 'nutritrack' || !backup.data) throw new Error('Ese archivo no es un respaldo de NutriTrack.');

  const entries = Object.entries(backup.data).filter(([k, v]) => k.startsWith(PREFIX) && typeof v === 'string');
  if (!entries.length) throw new Error('El respaldo está vacío.');

  // Reemplaza los datos actuales por los del respaldo.
  const old = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  await AsyncStorage.multiRemove(old);
  await AsyncStorage.multiSet(entries);
  return true;
}
