// Medidas corporales y % de grasa: registro, gráfica por medida e historial.

import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Field, Label, Row, Screen, toNumber } from '@/components/ui';
import { DateSelector } from '@/components/DateSelector';
import { LineChart } from '@/components/WeightChart';
import { useExtras } from '@/data/ExtrasProvider';
import { MEASUREMENT_FIELDS, MeasurementKey } from '@/domain/types';
import { useColors } from '@/theme/colors';
import { friendlyDay, toDayKey } from '@/utils/date';

export default function Measurements() {
  const c = useColors();
  const { measurements, saveMeasurement, deleteMeasurement } = useExtras();
  const [day, setDay] = useState(toDayKey());
  const [selected, setSelected] = useState<MeasurementKey>('waistCm');
  const existing = measurements.find((m) => m.date === day);
  const [draft, setDraft] = useState<Partial<Record<MeasurementKey, string>>>({});

  const sorted = useMemo(() => [...measurements].sort((a, b) => a.date.localeCompare(b.date)), [measurements]);
  const field = MEASUREMENT_FIELDS.find((f) => f.key === selected)!;
  const points = sorted
    .filter((m) => m.values[selected] !== undefined)
    .map((m) => ({ id: m.id, date: m.date, value: m.values[selected]! }));
  const change = points.length >= 2 ? points[points.length - 1].value - points[0].value : null;

  const valueFor = (k: MeasurementKey) => draft[k] ?? (existing?.values[k] !== undefined ? String(existing.values[k]) : '');

  const save = () => {
    const values: Partial<Record<MeasurementKey, number>> = { ...(existing?.values ?? {}) };
    MEASUREMENT_FIELDS.forEach((f) => {
      const raw = draft[f.key];
      if (raw === undefined) return;
      const n = toNumber(raw);
      if (n > 0) values[f.key] = n;
      else delete values[f.key];
    });
    if (Object.keys(values).length === 0) return;
    saveMeasurement({ date: day, values });
    setDraft({});
  };

  return (
    <Screen>
      <Card>
        <Row style={{ flexWrap: 'wrap', gap: 6 }}>
          {MEASUREMENT_FIELDS.map((f) => (
            <Pressable
              key={f.key}
              onPress={() => setSelected(f.key)}
              style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: selected === f.key ? c.accent : c.input }}
            >
              <Text style={{ color: selected === f.key ? c.accentText : c.text, fontSize: 13, fontWeight: '600' }}>{f.label}</Text>
            </Pressable>
          ))}
        </Row>
        <LineChart points={points} color={c.protein} emptyText={`Registra tu ${field.label.toLowerCase()} al menos 2 veces para ver la gráfica.`} />
        {change !== null && (
          <Text style={{ color: c.subtext }}>
            Cambio total: {change > 0 ? '+' : ''}
            {change.toFixed(1)} {field.unit}
          </Text>
        )}
      </Card>

      <Label>Registrar medidas</Label>
      <Card>
        <DateSelector day={day} onChange={(d) => { setDay(d); setDraft({}); }} />
        {[0, 2, 4, 6].map((start) => (
          <Row key={start}>
            {MEASUREMENT_FIELDS.slice(start, start + 2).map((f) => (
              <Field
                key={f.key}
                label={f.label}
                value={valueFor(f.key)}
                onChangeText={(t) => setDraft((d) => ({ ...d, [f.key]: t }))}
                keyboardType="decimal-pad"
                suffix={f.unit}
              />
            ))}
            {start === 6 && <View style={{ flex: 1 }} />}
          </Row>
        ))}
        <Text style={{ color: c.subtext, fontSize: 12 }}>
          Llena solo lo que midas. Mídete en ayunas, con la cinta horizontal y sin apretar.
        </Text>
        <Button title={existing ? 'Actualizar medidas' : 'Guardar medidas'} onPress={save} disabled={Object.keys(draft).length === 0} />
      </Card>

      <Label>Historial</Label>
      <Card style={{ gap: 0 }}>
        {sorted.length === 0 && <Text style={{ color: c.subtext }}>Todavía no hay medidas.</Text>}
        {[...sorted].reverse().map((m, i) => (
          <Row key={m.id} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '600', textTransform: 'capitalize' }}>{friendlyDay(m.date)}</Text>
              <Text style={{ color: c.subtext, fontSize: 12 }}>
                {MEASUREMENT_FIELDS.filter((f) => m.values[f.key] !== undefined)
                  .map((f) => `${f.label} ${m.values[f.key]}${f.unit}`)
                  .join(' · ')}
              </Text>
            </View>
            <Pressable hitSlop={10} onPress={() => deleteMeasurement(m.id)} accessibilityLabel="Borrar medidas">
              <Ionicons name="trash-outline" size={18} color={c.subtext} />
            </Pressable>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}
