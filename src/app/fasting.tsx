// Ayuno intermitente: iniciar/terminar, meta de horas, reloj en vivo e historial.

import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Label, Row, Screen } from '@/components/ui';
import { formatDuration, useNow } from '@/components/HabitCards';
import { useExtras } from '@/data/ExtrasProvider';
import { useColors } from '@/theme/colors';

const PRESETS = [12, 14, 16, 18, 20];

const timeOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function Fasting() {
  const c = useColors();
  const { activeFast, fasts, startFast, endFast, deleteFast } = useExtras();
  const [target, setTarget] = useState(16);
  const now = useNow(1000);

  const elapsed = activeFast ? now - new Date(activeFast.start).getTime() : 0;
  const goalMs = (activeFast?.targetHours ?? target) * 3_600_000;
  const p = activeFast ? Math.min(elapsed / goalMs, 1) : 0;
  const remaining = Math.max(goalMs - elapsed, 0);
  const endsAt = activeFast ? new Date(new Date(activeFast.start).getTime() + goalMs) : null;

  const size = 220;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const done = fasts.filter((f) => f.end).sort((a, b) => b.start.localeCompare(a.start));

  return (
    <Screen>
      <Card style={{ alignItems: 'center', gap: 14 }}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size} style={{ position: 'absolute' }}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.track} strokeWidth={stroke} fill="none" />
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={p >= 1 ? c.accent : c.carbs}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${circ} ${circ}`}
              strokeDashoffset={circ * (1 - p)}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </Svg>
          {activeFast ? (
            <>
              <Text style={{ color: c.text, fontSize: 30, fontWeight: '700' }}>{formatDuration(elapsed)}</Text>
              <Text style={{ color: c.subtext }}>
                {p >= 1 ? '¡Meta cumplida! 🎉' : `Faltan ${formatDuration(remaining)}`}
              </Text>
            </>
          ) : (
            <>
              <Text style={{ color: c.text, fontSize: 34, fontWeight: '700' }}>{target} h</Text>
              <Text style={{ color: c.subtext }}>Listo para empezar</Text>
            </>
          )}
        </View>

        {activeFast ? (
          <View style={{ alignSelf: 'stretch', gap: 8 }}>
            <Text style={{ color: c.subtext, textAlign: 'center' }}>
              Empezaste {timeOf(activeFast.start)} · Termina {endsAt ? timeOf(endsAt.toISOString()) : ''}
            </Text>
            <Button title="Terminar ayuno" onPress={endFast} />
          </View>
        ) : (
          <View style={{ alignSelf: 'stretch', gap: 10 }}>
            <Row style={{ justifyContent: 'center', gap: 8 }}>
              {PRESETS.map((h) => (
                <Pressable
                  key={h}
                  onPress={() => setTarget(h)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 10,
                    backgroundColor: target === h ? c.carbs : c.input,
                  }}
                >
                  <Text style={{ color: target === h ? '#000' : c.text, fontWeight: '600' }}>{h}:{24 - h}</Text>
                </Pressable>
              ))}
            </Row>
            <Button title={`Empezar ayuno de ${target} horas`} onPress={() => startFast(target)} />
          </View>
        )}
      </Card>

      <Label>Historial</Label>
      <Card style={{ gap: 0 }}>
        {done.length === 0 && <Text style={{ color: c.subtext }}>Aún no has completado ayunos.</Text>}
        {done.map((f, i) => {
          const dur = new Date(f.end!).getTime() - new Date(f.start).getTime();
          const ok = dur >= f.targetHours * 3_600_000;
          return (
            <Row key={f.id} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
              <View>
                <Text style={{ color: c.text, fontWeight: '600' }}>
                  {formatDuration(dur)} {ok ? '✅' : ''}
                </Text>
                <Text style={{ color: c.subtext, fontSize: 12 }}>
                  {timeOf(f.start)} → {timeOf(f.end!)} · meta {f.targetHours} h
                </Text>
              </View>
              <Pressable hitSlop={10} onPress={() => deleteFast(f.id)} accessibilityLabel="Borrar ayuno">
                <Ionicons name="trash-outline" size={18} color={c.subtext} />
              </Pressable>
            </Row>
          );
        })}
      </Card>
    </Screen>
  );
}
