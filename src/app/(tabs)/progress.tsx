// Evolución del peso corporal + historial + promedio de calorías de la semana.

import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Label, Row, Screen, Segmented } from '@/components/ui';
import { WeightChart } from '@/components/WeightChart';
import { useAppData } from '@/data/AppDataProvider';
import { smartAdjustment, totalOf } from '@/domain/nutrition';
import { useColors } from '@/theme/colors';
import { addDays, friendlyDay, toDayKey } from '@/utils/date';

type Range = '30' | '90' | 'all';

export default function Progress() {
  const { weights, logs, profile, deleteWeight, applyCalories } = useAppData();
  const c = useColors();
  const [range, setRange] = useState<Range>('30');

  const sorted = useMemo(() => [...weights].sort((a, b) => a.date.localeCompare(b.date)), [weights]);
  const visible = useMemo(() => {
    if (range === 'all') return sorted;
    const from = addDays(toDayKey(), -Number(range));
    return sorted.filter((w) => w.date >= from);
  }, [sorted, range]);

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const change = first && last ? last.weightKg - first.weightKg : 0;

  // Promedio de kcal de los últimos 7 días con registros.
  const weekAvg = useMemo(() => {
    const today = toDayKey();
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
    const totals = days.map((d) => totalOf(logs.filter((l) => l.day === d)).calories).filter((k) => k > 0);
    return totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0;
  }, [logs]);

  const [applied, setApplied] = useState(false);
  const adjust = useMemo(() => {
    const byDay = new Map<string, number>();
    logs.forEach((l) => byDay.set(l.day, (byDay.get(l.day) ?? 0) + l.nutrients.calories));
    return smartAdjustment({
      weights,
      dailyIntake: [...byDay.entries()].map(([day, calories]) => ({ day, calories })),
      goal: profile!.goal,
      currentCalories: profile!.targets.calories,
      sex: profile!.sex,
    });
  }, [weights, logs, profile]);

  return (
    <Screen>
      <Card>
        <Row style={{ justifyContent: 'space-around' }}>
          <Stat label="Actual" value={last ? `${last.weightKg} kg` : '—'} />
          <Stat label="Cambio" value={first ? `${change > 0 ? '+' : ''}${change.toFixed(1)} kg` : '—'} />
          <Stat label="Meta" value={profile?.targetWeightKg ? `${profile.targetWeightKg} kg` : '—'} />
        </Row>
      </Card>

      <Card>
        <Segmented
          options={[
            { value: '30', label: '30 días' },
            { value: '90', label: '90 días' },
            { value: 'all', label: 'Todo' },
          ]}
          value={range}
          onChange={setRange}
        />
        <WeightChart entries={visible} goal={profile?.targetWeightKg} />
      </Card>

      <Button title="Registrar peso" onPress={() => router.push('/add-weight')} />

      {/* Ajustes inteligentes: analiza la tendencia real y recomienda calorías */}
      <Card>
        <Row style={{ gap: 8 }}>
          <Ionicons name="pulse" size={20} color={c.accent} />
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Ajuste inteligente</Text>
        </Row>
        <Text style={{ color: c.text, lineHeight: 21 }}>{adjust.message}</Text>
        {adjust.status !== 'notEnoughData' && (
          <Text style={{ color: c.subtext, fontSize: 13 }}>
            Analicé {adjust.days} días de peso
            {adjust.avgIntake ? ` · comiste ~${adjust.avgIntake} kcal/día` : ''}
            {adjust.estimatedTdee ? ` · tu gasto real estimado es ~${adjust.estimatedTdee} kcal` : ''}.
          </Text>
        )}
        {adjust.suggestedCalories && !applied && (
          <Button
            title={`Aplicar ${adjust.suggestedCalories} kcal (ahora ${profile?.targets.calories})`}
            onPress={() => {
              applyCalories(adjust.suggestedCalories!);
              setApplied(true);
            }}
          />
        )}
        {applied && <Text style={{ color: c.accent, fontWeight: '600' }}>✓ Metas actualizadas. Revisa de nuevo en una semana.</Text>}
      </Card>

      <Row>
        <Button title="📏 Medidas" variant="secondary" onPress={() => router.push('/measurements')} style={{ flex: 1 }} />
        <Button title="📄 Reporte" variant="secondary" onPress={() => router.push('/report')} style={{ flex: 1 }} />
      </Row>

      <Card>
        <Label>Promedio últimos 7 días</Label>
        <Text style={{ color: c.text, fontSize: 22, fontWeight: '700' }}>
          {weekAvg ? `${weekAvg} kcal/día` : 'Sin registros aún'}
        </Text>
        {profile && weekAvg > 0 && (
          <Text style={{ color: c.subtext }}>Tu meta es {profile.targets.calories} kcal/día.</Text>
        )}
      </Card>

      <Label>Historial</Label>
      <Card style={{ gap: 0 }}>
        {[...sorted].reverse().map((w, i) => (
          <Row
            key={w.id}
            style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}
          >
            <View>
              <Text style={{ color: c.text, fontSize: 16, textTransform: 'capitalize' }}>{friendlyDay(w.date)}</Text>
              {w.note ? <Text style={{ color: c.subtext, fontSize: 12 }}>{w.note}</Text> : null}
            </View>
            <Row>
              <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{w.weightKg} kg</Text>
              <Pressable hitSlop={10} onPress={() => deleteWeight(w.id)} accessibilityLabel="Borrar registro">
                <Ionicons name="trash-outline" size={18} color={c.subtext} />
              </Pressable>
            </Row>
          </Row>
        ))}
        {sorted.length === 0 && <Text style={{ color: c.subtext }}>Todavía no hay registros.</Text>}
      </Card>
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
