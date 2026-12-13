// Editar metas a mano. Al cambiar un macro, las calorías se recalculan (4/4/9).

import React, { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Field, Row, Screen, toNumber } from '@/components/ui';
import { useAppData } from '@/data/AppDataProvider';
import { caloriesFromMacros } from '@/domain/nutrition';
import { useColors } from '@/theme/colors';

export default function Targets() {
  const { profile, setCustomTargets, resetTargets } = useAppData();
  const c = useColors();
  const t = profile!.targets;
  const [protein, setProtein] = useState(String(t.protein));
  const [carbs, setCarbs] = useState(String(t.carbs));
  const [fat, setFat] = useState(String(t.fat));

  const macros = { calories: 0, protein: toNumber(protein), carbs: toNumber(carbs), fat: toNumber(fat) };
  const kcal = Math.round(caloriesFromMacros(macros));

  return (
    <Screen>
      <Card>
        <Row>
          <Field label="Proteína" value={protein} onChangeText={setProtein} keyboardType="number-pad" suffix="g" />
          <Field label="Carbos" value={carbs} onChangeText={setCarbs} keyboardType="number-pad" suffix="g" />
          <Field label="Grasas" value={fat} onChangeText={setFat} keyboardType="number-pad" suffix="g" />
        </Row>
        <Text style={{ color: c.text, fontSize: 24, fontWeight: '700' }}>{kcal} kcal</Text>
        <Text style={{ color: c.subtext, fontSize: 13 }}>Plan automático: {t.calories} kcal antes de tus cambios.</Text>
      </Card>
      <Button
        title="Guardar metas personalizadas"
        disabled={kcal < 800}
        onPress={() => {
          setCustomTargets({ ...macros, calories: kcal });
          router.back();
        }}
      />
      <Button
        title="Volver al cálculo automático"
        variant="secondary"
        onPress={() => {
          resetTargets();
          router.back();
        }}
      />
    </Screen>
  );
}
