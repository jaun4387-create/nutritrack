import React, { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Field, Screen, toNumber } from '@/components/ui';
import { DateSelector } from '@/components/DateSelector';
import { useAppData } from '@/data/AppDataProvider';
import { useColors } from '@/theme/colors';
import { toDayKey } from '@/utils/date';

export default function AddWeight() {
  const { addWeight, profile, weights } = useAppData();
  const c = useColors();
  const [day, setDay] = useState(toDayKey());
  const [weight, setWeight] = useState(profile ? String(profile.weightKg) : '');
  const [note, setNote] = useState('');
  const kg = toNumber(weight);
  const valid = kg >= 30 && kg <= 300 && day <= toDayKey();
  const replaces = weights.some((w) => w.date === day);

  const save = () => {
    if (!valid) return;
    addWeight(kg, day, note.trim() || undefined);
    router.back();
  };

  return (
    <Screen>
      <Card>
        <DateSelector day={day} onChange={setDay} />
        <Field label="Peso" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" suffix="kg" autoFocus />
        <Field label="Nota (opcional)" value={note} onChangeText={setNote} placeholder="Ej. en ayunas" />
        {replaces && <Text style={{ color: c.subtext, fontSize: 13 }}>Ya hay un peso ese día; se reemplazará.</Text>}
        {day > toDayKey() && <Text style={{ color: c.danger, fontSize: 13 }}>No puedes registrar fechas futuras.</Text>}
      </Card>
      <Text style={{ color: c.subtext, fontSize: 13 }}>
        Si es tu peso más reciente, tus metas diarias se recalculan automáticamente.
      </Text>
      <Button title="Guardar" onPress={save} disabled={!valid} />
    </Screen>
  );
}
