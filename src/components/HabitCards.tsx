// Tarjetas de hábitos para el dashboard: agua y ayuno intermitente.

import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card, Row } from './ui';
import { useAppData } from '@/data/AppDataProvider';
import { useExtras } from '@/data/ExtrasProvider';
import { DayKey } from '@/domain/types';
import { progress } from '@/domain/nutrition';
import { useColors } from '@/theme/colors';
import { isToday } from '@/utils/date';

export function WaterCard({ day }: { day: DayKey }) {
  const c = useColors();
  const { profile } = useAppData();
  const { water, addWater, undoWater } = useExtras();
  const goal = profile?.waterGoalMl ?? 2500;
  const total = water.filter((w) => w.day === day).reduce((a, w) => a + w.ml, 0);
  const p = Math.min(progress(total, goal), 1);
  const glasses = Math.round(total / 250);

  return (
    <Card style={{ gap: 10 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ gap: 8 }}>
          <Ionicons name="water" size={20} color={c.fat} />
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Agua</Text>
        </Row>
        <Text style={{ color: c.subtext, fontSize: 14 }}>
          {(total / 1000).toFixed(2)} / {(goal / 1000).toFixed(1)} L · {glasses} {glasses === 1 ? 'vaso' : 'vasos'}
        </Text>
      </Row>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.track, overflow: 'hidden' }}>
        <View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: c.fat }} />
      </View>
      <Row style={{ gap: 8 }}>
        {[250, 500].map((ml) => (
          <Pressable
            key={ml}
            onPress={() => addWater(ml, day)}
            style={({ pressed }) => ({ flex: 1, backgroundColor: c.input, borderRadius: 10, paddingVertical: 10, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}
          >
            <Text style={{ color: c.fat, fontWeight: '700' }}>+{ml} ml</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => undoWater(day)}
          disabled={total === 0}
          style={({ pressed }) => ({ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: c.input, opacity: total === 0 ? 0.4 : pressed ? 0.6 : 1 })}
          accessibilityLabel="Deshacer último vaso"
        >
          <Ionicons name="arrow-undo" size={18} color={c.subtext} />
        </Pressable>
      </Row>
    </Card>
  );
}

/** "3 h 25 min" a partir de milisegundos. */
export function formatDuration(ms: number): string {
  const totalMin = Math.max(Math.floor(ms / 60000), 0);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

/** Re-renderiza cada `ms` (para relojes en vivo). */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function FastingCard({ day }: { day: DayKey }) {
  const c = useColors();
  const { activeFast } = useExtras();
  const now = useNow();
  if (!isToday(day)) return null;

  const elapsed = activeFast ? now - new Date(activeFast.start).getTime() : 0;
  const target = activeFast ? activeFast.targetHours * 3_600_000 : 0;
  const p = activeFast ? Math.min(elapsed / target, 1) : 0;

  return (
    <Pressable onPress={() => router.push('/fasting')}>
      <Card style={{ gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row style={{ gap: 8 }}>
            <Ionicons name="timer-outline" size={20} color={c.carbs} />
            <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Ayuno</Text>
          </Row>
          {activeFast ? (
            <Text style={{ color: p >= 1 ? c.accent : c.subtext, fontSize: 14 }}>
              {formatDuration(elapsed)} / {activeFast.targetHours} h
            </Text>
          ) : (
            <Row style={{ gap: 4 }}>
              <Text style={{ color: c.accent, fontSize: 14, fontWeight: '600' }}>Empezar</Text>
              <Ionicons name="chevron-forward" size={16} color={c.accent} />
            </Row>
          )}
        </Row>
        {activeFast && (
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.track, overflow: 'hidden' }}>
            <View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: p >= 1 ? c.accent : c.carbs }} />
          </View>
        )}
      </Card>
    </Pressable>
  );
}
