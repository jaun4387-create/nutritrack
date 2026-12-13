// Dashboard diario: anillo de calorías, barras de macros y comidas por tiempo.

import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card, Row, Screen } from '@/components/ui';
import { CalorieRing, MacroBar } from '@/components/Progress';
import { DateSelector } from '@/components/DateSelector';
import { useAppData } from '@/data/AppDataProvider';
import { MEAL_TYPES, MealLog } from '@/domain/types';
import { fmtG, fmtKcal, totalOf } from '@/domain/nutrition';
import { useColors } from '@/theme/colors';
import { isToday, toDayKey } from '@/utils/date';
import { FastingCard, WaterCard } from '@/components/HabitCards';

export default function Today() {
  const { logs, profile } = useAppData();
  const c = useColors();
  const [day, setDay] = useState(toDayKey());

  const dayLogs = useMemo(
    () => logs.filter((l) => l.day === day).sort((a, b) => a.loggedAt.localeCompare(b.loggedAt)),
    [logs, day],
  );
  const consumed = useMemo(() => totalOf(dayLogs), [dayLogs]);
  const targets = profile!.targets;

  return (
    <Screen>
      <DateSelector day={day} onChange={setDay} />

      <Card style={{ alignItems: 'center' }}>
        <CalorieRing consumed={consumed.calories} target={targets.calories} />
        <Row style={{ justifyContent: 'space-around', alignSelf: 'stretch' }}>
          <Stat label="Meta" value={fmtKcal(targets.calories)} />
          <Stat label="Consumidas" value={fmtKcal(consumed.calories)} />
        </Row>
      </Card>

      <Card>
        <MacroBar label="Proteína" consumed={consumed.protein} target={targets.protein} color={c.protein} />
        <MacroBar label="Carbohidratos" consumed={consumed.carbs} target={targets.carbs} color={c.carbs} />
        <MacroBar label="Grasas" consumed={consumed.fat} target={targets.fat} color={c.fat} />
      </Card>

      {MEAL_TYPES.map((meal) => {
        const items = dayLogs.filter((l) => l.mealType === meal.value);
        const kcal = totalOf(items).calories;
        return (
          <Card key={meal.value} style={{ gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row style={{ gap: 8 }}>
                <Ionicons name={meal.icon as never} size={20} color={c.accent} />
                <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>{meal.label}</Text>
              </Row>
              <Text style={{ color: c.subtext, fontSize: 14 }}>{fmtKcal(kcal)} kcal</Text>
            </Row>

            {items.map((log) => (
              <LogRow key={log.id} log={log} />
            ))}

            <Pressable
              onPress={() => router.push({ pathname: '/add-food', params: { meal: meal.value, day } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 8 }}
              accessibilityLabel={`Agregar a ${meal.label}`}
            >
              <Ionicons name="add-circle" size={22} color={c.accent} />
              <Text style={{ color: c.accent, fontSize: 15, fontWeight: '600' }}>Agregar</Text>
            </Pressable>
          </Card>
        );
      })}

      <WaterCard day={day} />
      <FastingCard day={day} />

      {isToday(day) && consumed.calories < targets.calories - 150 && (
        <Pressable onPress={() => router.push('/coach')}>
          <Card style={{ gap: 4 }}>
            <Row style={{ gap: 8 }}>
              <Ionicons name="sparkles" size={18} color={c.accent} />
              <Text style={{ color: c.text, fontWeight: '700' }}>¿Qué como con lo que me falta?</Text>
            </Row>
            <Text style={{ color: c.subtext, fontSize: 13 }}>
              Te quedan {fmtKcal(targets.calories - consumed.calories)} kcal y {fmtG(Math.max(targets.protein - consumed.protein, 0))} g de
              proteína. El coach te sugiere recetas que cuadren.
            </Text>
          </Card>
        </Pressable>
      )}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{value}</Text>
      <Text style={{ color: c.subtext, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

function LogRow({ log }: { log: MealLog }) {
  const c = useColors();
  const n = log.nutrients;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/log-food', params: { logId: log.id } })}
      style={({ pressed }) => ({
        paddingVertical: 10,
        borderTopWidth: 1,
        borderTopColor: c.border,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 15 }} numberOfLines={1}>
            {log.foodName}
          </Text>
          <Text style={{ color: c.subtext, fontSize: 12 }}>
            {fmtG(log.quantityGrams)} g · P {fmtG(n.protein)} · C {fmtG(n.carbs)} · G {fmtG(n.fat)}
          </Text>
        </View>
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{fmtKcal(n.calories)}</Text>
      </Row>
    </Pressable>
  );
}
