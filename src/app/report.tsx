// Reporte exportable del historial nutricional y de progreso (se comparte por WhatsApp, Notas, correo…).

import React, { useMemo, useState } from 'react';
import { Share, Text } from 'react-native';
import { Button, Card, Label, Row, Screen, Segmented } from '@/components/ui';
import { useAppData } from '@/data/AppDataProvider';
import { useExtras } from '@/data/ExtrasProvider';
import { MEASUREMENT_FIELDS, goalLabel, mealLabel, protocolLabel } from '@/domain/types';
import { fmtG, totalOf } from '@/domain/nutrition';
import { useColors } from '@/theme/colors';
import { addDays, toDayKey } from '@/utils/date';

type Period = '7' | '30' | '90';

export default function Report() {
  const c = useColors();
  const { profile, logs, weights } = useAppData();
  const { water, measurements, fasts } = useExtras();
  const [period, setPeriod] = useState<Period>('7');
  const p = profile!;

  const r = useMemo(() => {
    const today = toDayKey();
    const from = addDays(today, -(Number(period) - 1));
    const inRange = (d: string) => d >= from && d <= today;
    const periodLogs = logs.filter((l) => inRange(l.day));
    const days = [...new Set(periodLogs.map((l) => l.day))].sort();
    const perDay = days.map((d) => totalOf(periodLogs.filter((l) => l.day === d)));
    const avg = (f: (n: (typeof perDay)[number]) => number) => (perDay.length ? perDay.reduce((a, n) => a + f(n), 0) / perDay.length : 0);
    const onTarget = perDay.filter((n) => Math.abs(n.calories - p.targets.calories) <= p.targets.calories * 0.1).length;
    const proteinHit = perDay.filter((n) => n.protein >= p.targets.protein * 0.9).length;

    const w = weights.filter((x) => inRange(x.date)).sort((a, b) => a.date.localeCompare(b.date));
    const m = measurements.filter((x) => inRange(x.date)).sort((a, b) => a.date.localeCompare(b.date));
    const waterDays = [...new Set(water.filter((x) => inRange(x.day)).map((x) => x.day))];
    const waterAvg = waterDays.length
      ? waterDays.reduce((a, d) => a + water.filter((x) => x.day === d).reduce((s, x) => s + x.ml, 0), 0) / waterDays.length
      : 0;
    // Día LOCAL de inicio (no la fecha UTC del ISO, que de noche ya es "mañana").
    const doneFasts = fasts.filter((f) => f.end && inRange(toDayKey(new Date(f.start))));
    const fastsOk = doneFasts.filter((f) => new Date(f.end!).getTime() - new Date(f.start).getTime() >= f.targetHours * 3_600_000).length;

    return {
      from, today, periodLogs, days, perDay,
      avgKcal: avg((n) => n.calories), avgP: avg((n) => n.protein), avgC: avg((n) => n.carbs), avgF: avg((n) => n.fat),
      onTarget, proteinHit, w, m, waterAvg, waterDays: waterDays.length, doneFasts: doneFasts.length, fastsOk,
    };
  }, [period, logs, weights, measurements, water, fasts, p]);

  const weightChange = r.w.length >= 2 ? r.w[r.w.length - 1].weightKg - r.w[0].weightKg : null;
  const measureChanges = MEASUREMENT_FIELDS.map((f) => {
    const vals = r.m.filter((x) => x.values[f.key] !== undefined);
    return vals.length >= 2 ? { f, delta: vals[vals.length - 1].values[f.key]! - vals[0].values[f.key]! } : null;
  }).filter(Boolean) as { f: (typeof MEASUREMENT_FIELDS)[number]; delta: number }[];

  const summaryText = () => {
    const lines = [
      `📊 Reporte NutriTrack — últimos ${period} días (${r.from} a ${r.today})`,
      `${p.name || 'Usuario'} · ${goalLabel(p.goal)} · ${protocolLabel(p.protocol)}`,
      `Meta: ${p.targets.calories} kcal · P ${p.targets.protein} g · C ${p.targets.carbs} g · G ${p.targets.fat} g`,
      '',
      '🍽️ Alimentación',
      `Días registrados: ${r.days.length}/${period}`,
      `Promedio diario: ${Math.round(r.avgKcal)} kcal · P ${fmtG(r.avgP)} g · C ${fmtG(r.avgC)} g · G ${fmtG(r.avgF)} g`,
      `Días dentro de la meta (±10%): ${r.onTarget}/${r.days.length}`,
      `Días con proteína cumplida: ${r.proteinHit}/${r.days.length}`,
      '',
      '⚖️ Progreso',
      weightChange !== null
        ? `Peso: ${r.w[0].weightKg} → ${r.w[r.w.length - 1].weightKg} kg (${weightChange > 0 ? '+' : ''}${weightChange.toFixed(1)} kg)`
        : 'Peso: no hay suficientes registros',
      ...measureChanges.map((x) => `${x.f.label}: ${x.delta > 0 ? '+' : ''}${x.delta.toFixed(1)} ${x.f.unit}`),
      '',
      '💧 Hábitos',
      `Agua promedio: ${(r.waterAvg / 1000).toFixed(2)} L/día (${r.waterDays} días registrados)`,
      `Ayunos: ${r.doneFasts} completados, ${r.fastsOk} cumpliendo la meta`,
    ];
    return lines.join('\n');
  };

  const csv = () => {
    const header = 'fecha,comida,alimento,gramos,kcal,proteina,carbohidratos,grasas';
    const rows = [...r.periodLogs]
      .sort((a, b) => a.day.localeCompare(b.day) || a.loggedAt.localeCompare(b.loggedAt))
      .map((l) =>
        [l.day, mealLabel(l.mealType), `"${l.foodName.replace(/"/g, "'")}"`, Math.round(l.quantityGrams),
          Math.round(l.nutrients.calories), fmtG(l.nutrients.protein), fmtG(l.nutrients.carbs), fmtG(l.nutrients.fat)].join(','),
      );
    return [header, ...rows].join('\n');
  };

  return (
    <Screen>
      <Segmented
        options={[
          { value: '7', label: '7 días' },
          { value: '30', label: '30 días' },
          { value: '90', label: '90 días' },
        ]}
        value={period}
        onChange={setPeriod}
      />

      <Card>
        <Label>Alimentación</Label>
        <Stat label="Días registrados" value={`${r.days.length} / ${period}`} />
        <Stat label="Promedio de calorías" value={`${Math.round(r.avgKcal)} kcal`} />
        <Stat label="Proteína promedio" value={`${fmtG(r.avgP)} g`} />
        <Stat label="Carbos / grasas promedio" value={`${fmtG(r.avgC)} g / ${fmtG(r.avgF)} g`} />
        <Stat label="Días en la meta (±10%)" value={`${r.onTarget} / ${r.days.length}`} />
        <Stat label="Días con proteína cumplida" value={`${r.proteinHit} / ${r.days.length}`} />
      </Card>

      <Card>
        <Label>Progreso</Label>
        <Stat
          label="Cambio de peso"
          value={weightChange !== null ? `${weightChange > 0 ? '+' : ''}${weightChange.toFixed(1)} kg` : '—'}
        />
        {measureChanges.map((x) => (
          <Stat key={x.f.key} label={x.f.label} value={`${x.delta > 0 ? '+' : ''}${x.delta.toFixed(1)} ${x.f.unit}`} />
        ))}
      </Card>

      <Card>
        <Label>Hábitos</Label>
        <Stat label="Agua promedio" value={`${(r.waterAvg / 1000).toFixed(2)} L/día`} />
        <Stat label="Ayunos completados" value={`${r.doneFasts} (${r.fastsOk} en meta)`} />
      </Card>

      <Button title="Compartir resumen" onPress={() => Share.share({ message: summaryText() })} />
      <Button
        title="Exportar registros (CSV)"
        variant="secondary"
        disabled={r.periodLogs.length === 0}
        onPress={() => Share.share({ message: csv() })}
      />
      <Text style={{ color: c.subtext, fontSize: 12, textAlign: 'center' }}>
        El CSV se puede pegar en Excel o Google Sheets.
      </Text>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Text style={{ color: c.subtext, fontSize: 15 }}>{label}</Text>
      <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{value}</Text>
    </Row>
  );
}
