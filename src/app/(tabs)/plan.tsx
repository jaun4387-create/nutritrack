// Planificador: menú automático de 7 días con IA, cambiar platos, recalcular porciones
// del resto del día para cuadrar macros, y registrar en el diario lo que te comiste.

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Label, Row, Screen, toNumber } from '@/components/ui';
import { MacroBar } from '@/components/Progress';
import { useAppData } from '@/data/AppDataProvider';
import { useExtras } from '@/data/ExtrasProvider';
import { PlanDay, PlanMeal, mealLabel } from '@/domain/types';
import { fmtG, fmtKcal, rescaleMeals, scale, sum } from '@/domain/nutrition';
import { generatePlanDay, swapPlanMeal } from '@/services/aiCoach';
import { AIError } from '@/services/claude';
import { useColors } from '@/theme/colors';
import { addDays, fromDayKey, toDayKey } from '@/utils/date';

const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const mealTotal = (m: PlanMeal) => sum(m.items.map((i) => i.nutrients));

export default function Plan() {
  const c = useColors();
  const { profile, logCustom } = useAppData();
  const { plan, setPlanDays, updatePlanDay, clearPlan } = useExtras();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [generating, setGenerating] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState('');
  const [busyMeal, setBusyMeal] = useState<string | null>(null);
  const [swapFor, setSwapFor] = useState<string | null>(null);
  const [wish, setWish] = useState('');

  const p = profile!;
  const day: PlanDay | undefined = plan?.days.find((d) => d.day === selectedDay) ?? plan?.days[0];
  const dayTotal = useMemo(() => (day ? sum(day.meals.map(mealTotal)) : null), [day]);

  // ---------- Generar plan ----------

  const generate = async (days = 7) => {
    setError('');
    const start = toDayKey();
    const keys = Array.from({ length: days }, (_, i) => addDays(start, i));
    setGenerating({ done: 0, total: days });
    let done = 0;
    // En paralelo: cada día es una llamada independiente (más rápido y sin respuestas gigantes).
    const results = await Promise.allSettled(
      keys.map((k, i) =>
        generatePlanDay(p, k, i).then((meals) => {
          done += 1;
          setGenerating({ done, total: days });
          return { day: k, meals } as PlanDay;
        }),
      ),
    );
    const ok = results.filter((r): r is PromiseFulfilledResult<PlanDay> => r.status === 'fulfilled').map((r) => r.value);
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (ok.length) {
      setPlanDays(ok.sort((a, b) => a.day.localeCompare(b.day)));
      setSelectedDay(ok[0].day);
    }
    if (failed) {
      const msg = failed.reason instanceof AIError ? failed.reason.message : 'Algunos días no se pudieron generar.';
      setError(ok.length ? `${ok.length} de ${days} días listos. ${msg}` : msg);
    }
    setGenerating(null);
  };

  const regenerateDay = async () => {
    if (!day || !plan) return;
    setBusyMeal('day');
    setError('');
    try {
      const idx = plan.days.findIndex((d) => d.day === day.day);
      const meals = await generatePlanDay(p, day.day, idx + 3);
      updatePlanDay(day.day, meals);
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'No se pudo regenerar el día.');
    }
    setBusyMeal(null);
  };

  // ---------- Planificador flexible ----------

  /** Reajusta las demás comidas (no fijadas ni comidas) para cuadrar con la meta. `keepId` cuenta como fija. */
  const rebalance = (meals: PlanMeal[], keepId?: string) => {
    const marked = meals.map((m) => (m.id === keepId ? { ...m, locked: true, __temp: !m.locked } : m));
    const { meals: scaled } = rescaleMeals(marked, p.targets.calories);
    return scaled.map((m) => {
      const { __temp, ...rest } = m as PlanMeal & { __temp?: boolean };
      return __temp ? { ...rest, locked: false } : rest;
    });
  };

  const swap = async (meal: PlanMeal) => {
    if (!day) return;
    setBusyMeal(meal.id);
    setError('');
    try {
      const fresh = await swapPlanMeal(p, meal, wish);
      const meals = day.meals.map((m) => (m.id === meal.id ? { ...fresh, locked: meal.locked } : m));
      updatePlanDay(day.day, rebalance(meals, meal.id));
      setSwapFor(null);
      setWish('');
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'No se pudo cambiar el plato.');
    }
    setBusyMeal(null);
  };

  const setItemGrams = (mealId: string, idx: number, grams: number) => {
    if (!day || grams <= 0) return;
    const meals = day.meals.map((m) => {
      if (m.id !== mealId) return m;
      const items = m.items.map((it, i) =>
        i === idx && it.grams > 0 ? { ...it, grams: Math.round(grams), nutrients: scale(it.nutrients, grams / it.grams) } : it,
      );
      return { ...m, items };
    });
    updatePlanDay(day.day, rebalance(meals, mealId));
  };

  const toggleLock = (mealId: string) => {
    if (!day) return;
    updatePlanDay(day.day, day.meals.map((m) => (m.id === mealId ? { ...m, locked: !m.locked } : m)));
  };

  const recalcDay = () => {
    if (!day) return;
    updatePlanDay(day.day, rebalance(day.meals));
  };

  const markEaten = (meal: PlanMeal) => {
    if (!day || meal.eaten) return;
    meal.items.forEach((it) =>
      logCustom({ name: it.name, grams: it.grams, nutrients: it.nutrients, mealType: meal.mealType, day: day.day, source: 'aiEstimate' }),
    );
    updatePlanDay(day.day, day.meals.map((m) => (m.id === meal.id ? { ...m, eaten: true } : m)));
  };

  // ---------- UI ----------

  if (generating) {
    return (
      <Screen>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 32 }}>
          <ActivityIndicator size="large" color={c.accent} />
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Armando tu menú…</Text>
          <Text style={{ color: c.subtext }}>
            {generating.done} de {generating.total} días listos
          </Text>
          <Text style={{ color: c.subtext, fontSize: 12, textAlign: 'center' }}>
            La IA calcula cada día según tus {p.targets.calories} kcal y tus macros. Tarda alrededor de un minuto.
          </Text>
        </Card>
      </Screen>
    );
  }

  if (!plan || !day) {
    return (
      <Screen>
        <Card style={{ gap: 12 }}>
          <Ionicons name="calendar-outline" size={36} color={c.accent} />
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Menú automático</Text>
          <Text style={{ color: c.subtext, lineHeight: 20 }}>
            La IA te arma un menú de 7 días ajustado a tus {p.targets.calories} kcal, tu protocolo y tus exclusiones, con lista
            de compras incluida. Después puedes cambiar platos y las porciones se reajustan solas.
          </Text>
          <Button title="Generar menú de 7 días" onPress={() => generate(7)} />
          <Button title="Solo hoy y mañana" variant="secondary" onPress={() => generate(2)} />
          <Text style={{ color: c.subtext, fontSize: 12 }}>
            Costo aproximado: 7 días ≈ $0.15–0.30 de tu saldo de Claude.
          </Text>
        </Card>
        {error ? <Text style={{ color: c.danger, textAlign: 'center' }}>{error}</Text> : null}
        <Button title="Preferencias de dieta y exclusiones" variant="secondary" onPress={() => router.push('/diet-settings')} />
      </Screen>
    );
  }

  return (
    <Screen>
      {/* Selector de día */}
      <Row style={{ gap: 6, flexWrap: 'wrap' }}>
        {plan.days.map((d) => {
          const dt = fromDayKey(d.day);
          const active = d.day === day.day;
          return (
            <Pressable
              key={d.day}
              onPress={() => setSelectedDay(d.day)}
              style={{ alignItems: 'center', paddingVertical: 8, width: 44, borderRadius: 12, backgroundColor: active ? c.accent : c.card }}
            >
              <Text style={{ color: active ? c.accentText : c.subtext, fontSize: 11 }}>{DAY_SHORT[dt.getDay()]}</Text>
              <Text style={{ color: active ? c.accentText : c.text, fontSize: 16, fontWeight: '700' }}>{dt.getDate()}</Text>
            </Pressable>
          );
        })}
      </Row>

      {dayTotal && (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: c.text, fontSize: 22, fontWeight: '700' }}>{fmtKcal(dayTotal.calories)} kcal</Text>
            <Text style={{ color: c.subtext }}>meta {p.targets.calories}</Text>
          </Row>
          <MacroBar label="Proteína" consumed={dayTotal.protein} target={p.targets.protein} color={c.protein} />
          <MacroBar label="Carbohidratos" consumed={dayTotal.carbs} target={p.targets.carbs} color={c.carbs} />
          <MacroBar label="Grasas" consumed={dayTotal.fat} target={p.targets.fat} color={c.fat} />
          <Button title="Recalcular porciones para cuadrar el día" variant="secondary" onPress={recalcDay} />
        </Card>
      )}

      {error ? <Text style={{ color: c.danger, textAlign: 'center' }}>{error}</Text> : null}

      {day.meals.map((meal) => {
        const t = mealTotal(meal);
        const busy = busyMeal === meal.id;
        return (
          <Card key={meal.id} style={{ gap: 8, opacity: meal.eaten ? 0.7 : 1 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.accent, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' }}>{mealLabel(meal.mealType)}</Text>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{meal.name}</Text>
              </View>
              <Pressable onPress={() => toggleLock(meal.id)} hitSlop={10} accessibilityLabel="Fijar porciones">
                <Ionicons name={meal.locked ? 'lock-closed' : 'lock-open-outline'} size={20} color={meal.locked ? c.carbs : c.subtext} />
              </Pressable>
            </Row>

            {meal.items.map((it, idx) => (
              <Row key={`${meal.id}-${idx}`} style={{ gap: 8 }}>
                <Text style={{ color: c.text, flex: 1, fontSize: 14 }} numberOfLines={1}>
                  {it.name}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.input, borderRadius: 8, paddingHorizontal: 8, width: 78 }}>
                  <TextInput
                    key={`${meal.id}-${idx}-${it.grams}`}
                    defaultValue={String(it.grams)}
                    editable={!meal.eaten}
                    keyboardType="decimal-pad"
                    onEndEditing={(e) => setItemGrams(meal.id, idx, toNumber(e.nativeEvent.text))}
                    style={{ flex: 1, color: c.text, fontSize: 14, paddingVertical: 5 }}
                  />
                  <Text style={{ color: c.subtext, fontSize: 12 }}>g</Text>
                </View>
                <Text style={{ color: c.subtext, fontSize: 12, width: 58, textAlign: 'right' }}>{fmtKcal(it.nutrients.calories)} kcal</Text>
              </Row>
            ))}

            <Text style={{ color: c.subtext, fontSize: 12 }}>
              {fmtKcal(t.calories)} kcal · P {fmtG(t.protein)} · C {fmtG(t.carbs)} · G {fmtG(t.fat)}
            </Text>

            {swapFor === meal.id && (
              <View style={{ gap: 8 }}>
                <View style={{ backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12 }}>
                  <TextInput
                    value={wish}
                    onChangeText={setWish}
                    placeholder="Opcional: ¿qué te gustaría? (ej. algo con pescado)"
                    placeholderTextColor={c.subtext}
                    style={{ color: c.text, fontSize: 14, paddingVertical: 10 }}
                  />
                </View>
                <Row>
                  <Button title="Cambiar plato" onPress={() => swap(meal)} disabled={busy} style={{ flex: 1 }} />
                  <Button title="Cancelar" variant="secondary" onPress={() => setSwapFor(null)} style={{ flex: 1 }} />
                </Row>
              </View>
            )}

            {busy ? (
              <Row style={{ justifyContent: 'center' }}>
                <ActivityIndicator color={c.accent} />
                <Text style={{ color: c.subtext }}>Buscando otro plato…</Text>
              </Row>
            ) : meal.eaten ? (
              <Row style={{ gap: 6 }}>
                <Ionicons name="checkmark-done" size={18} color={c.accent} />
                <Text style={{ color: c.accent, fontWeight: '600' }}>Registrado en tu diario</Text>
              </Row>
            ) : (
              swapFor !== meal.id && (
                <Row>
                  <Button title="✅ Me lo comí" onPress={() => markEaten(meal)} style={{ flex: 1 }} />
                  <Button title="🔄 Cambiar" variant="secondary" onPress={() => { setSwapFor(meal.id); setWish(''); }} style={{ flex: 1 }} />
                </Row>
              )
            )}
          </Card>
        );
      })}

      <Text style={{ color: c.subtext, fontSize: 12, textAlign: 'center' }}>
        🔒 fija una comida para que no cambie al recalcular. Al editar gramos o cambiar un plato, el resto del día se reajusta solo.
      </Text>

      <Button title="🛒 Lista de compras" onPress={() => router.push('/shopping')} />
      <Row>
        <Button title={busyMeal === 'day' ? 'Generando…' : 'Regenerar este día'} variant="secondary" onPress={regenerateDay} disabled={busyMeal !== null} style={{ flex: 1 }} />
        <Button title="Nuevo plan" variant="secondary" onPress={() => { clearPlan(); setSelectedDay(null); }} style={{ flex: 1 }} />
      </Row>
    </Screen>
  );
}
