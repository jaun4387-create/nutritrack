// Selector de cantidad: recalcula macros en vivo antes de agregar al diario.
// Modo nuevo: ?foodId&meal&day · Modo edición: ?logId

import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Field, Label, Row, Screen, Segmented, toNumber } from '@/components/ui';
import { useAppData } from '@/data/AppDataProvider';
import { MEAL_TYPES, MealType } from '@/domain/types';
import { fmtG, fmtKcal, nutrientsForGrams, scale } from '@/domain/nutrition';
import { useColors } from '@/theme/colors';
import { friendlyDay, toDayKey } from '@/utils/date';

type Unit = 'serving' | 'grams';

export default function LogFood() {
  const params = useLocalSearchParams<{ foodId?: string; logId?: string; meal?: MealType; day?: string }>();
  const { foods, logs, logFood, updateLog, deleteLog } = useAppData();
  const c = useColors();

  const existing = params.logId ? logs.find((l) => l.id === params.logId) : undefined;
  const food = foods.find((f) => f.id === (existing?.foodId ?? params.foodId));
  const day = existing?.day || params.day || toDayKey();

  const [meal, setMeal] = useState<MealType>(existing?.mealType || params.meal || 'snack');
  const [unit, setUnit] = useState<Unit>(existing || !food ? 'grams' : 'serving');
  const [amount, setAmount] = useState(existing ? String(existing.quantityGrams) : '1');

  const grams = unit === 'grams' ? toNumber(amount) : toNumber(amount) * (food?.servingGrams ?? 0);

  const nutrients = useMemo(() => {
    if (food) return nutrientsForGrams(food, grams);
    if (existing && existing.quantityGrams > 0) return scale(existing.nutrients, grams / existing.quantityGrams);
    return null;
  }, [food, existing, grams]);

  if (!food && !existing) {
    return (
      <Screen>
        <Text style={{ color: c.subtext }}>Este alimento ya no existe.</Text>
      </Screen>
    );
  }

  const changeUnit = (u: Unit) => {
    if (u === unit || !food) return;
    // Convierte la cantidad escrita a la nueva unidad para no perderla.
    const g = grams;
    setAmount(u === 'grams' ? fmtG(g) : fmtG(food.servingGrams > 0 ? g / food.servingGrams : 0));
    setUnit(u);
  };

  const save = () => {
    if (grams <= 0) return;
    if (existing) {
      updateLog(existing.id, { grams, mealType: meal });
      router.back();
    } else if (food) {
      logFood({ foodId: food.id, grams, mealType: meal, day });
      router.dismissAll();
    }
  };

  const remove = () => {
    if (!existing) return;
    deleteLog(existing.id);
    router.back();
  };

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Text style={{ color: c.text, fontSize: 22, fontWeight: '700' }}>{food?.name ?? existing?.foodName}</Text>
        {food && (
          <Text style={{ color: c.subtext }}>
            Porción: {food.servingName} ({fmtG(food.servingGrams)} g) · {friendlyDay(day)}
          </Text>
        )}
      </View>

      <Card>
        {food && (
          <Segmented
            options={[
              { value: 'serving', label: 'Porciones' },
              { value: 'grams', label: 'Gramos' },
            ]}
            value={unit}
            onChange={changeUnit}
          />
        )}
        <Field
          label={unit === 'grams' ? 'Cantidad' : 'Número de porciones'}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          suffix={unit === 'grams' ? 'g' : '× porción'}
          autoFocus
        />
        {unit === 'serving' && <Text style={{ color: c.subtext }}>= {fmtG(grams)} g</Text>}
      </Card>

      {nutrients && (
        <Card>
          <Label>Aporte</Label>
          <Text style={{ color: c.text, fontSize: 30, fontWeight: '700' }}>{fmtKcal(nutrients.calories)} kcal</Text>
          <Row style={{ justifyContent: 'space-between' }}>
            <Macro label="Proteína" value={nutrients.protein} color={c.protein} />
            <Macro label="Carbos" value={nutrients.carbs} color={c.carbs} />
            <Macro label="Grasas" value={nutrients.fat} color={c.fat} />
          </Row>
        </Card>
      )}

      <Label>Tiempo de comida</Label>
      <Segmented options={MEAL_TYPES.map((m) => ({ value: m.value, label: m.label }))} value={meal} onChange={setMeal} />

      <Button title={existing ? 'Guardar cambios' : 'Agregar al diario'} onPress={save} disabled={grams <= 0} />
      {existing && <Button title="Eliminar del diario" variant="danger" onPress={remove} />}
    </Screen>
  );
}

function Macro({ label, value, color }: { label: string; value: number; color: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ color, fontSize: 20, fontWeight: '700' }}>{fmtG(value)} g</Text>
      <Text style={{ color: c.subtext, fontSize: 12 }}>{label}</Text>
    </View>
  );
}
