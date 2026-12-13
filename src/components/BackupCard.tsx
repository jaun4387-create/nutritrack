// Exportar / importar respaldo. `importOnly` se usa en la pantalla inicial (aún no hay datos).

import React, { useState } from 'react';
import { Text } from 'react-native';
import { Button, Card, Label } from './ui';
import { useReloadData } from '@/data/reload';
import { exportBackup, importBackup } from '@/services/backup';
import { useColors } from '@/theme/colors';

export function BackupCard({ importOnly }: { importOnly?: boolean }) {
  const c = useColors();
  const reload = useReloadData();
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);

  const doImport = async () => {
    setError('');
    setConfirming(false);
    try {
      if (await importBackup()) reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pude importar el archivo.');
    }
  };

  const doExport = async () => {
    setError('');
    try {
      await exportBackup();
    } catch {
      setError('No pude crear el respaldo.');
    }
  };

  return (
    <Card>
      <Label>{importOnly ? '¿Ya usabas NutriTrack?' : 'Respaldo de datos'}</Label>
      {!importOnly && <Button title="Exportar respaldo" onPress={doExport} />}
      {confirming ? (
        <>
          <Text style={{ color: c.text }}>Importar reemplaza los datos que hay ahora en la app.</Text>
          <Button title="Sí, elegir archivo" variant="danger" onPress={doImport} />
          <Button title="Cancelar" variant="secondary" onPress={() => setConfirming(false)} />
        </>
      ) : (
        <Button title="Importar respaldo" variant="secondary" onPress={importOnly ? doImport : () => setConfirming(true)} />
      )}
      {error ? <Text style={{ color: c.danger }}>{error}</Text> : null}
      <Text style={{ color: c.subtext, fontSize: 12 }}>El respaldo no incluye tu clave de IA.</Text>
    </Card>
  );
}
