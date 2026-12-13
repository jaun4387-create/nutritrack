// Anillo de calorías y barras de macros (equivalente al Gauge de SwiftUI).

import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useColors } from '@/theme/colors';
import { fmtG, progress } from '@/domain/nutrition';

export function CalorieRing({ consumed, target, size = 170 }: { consumed: number; target: number; size?: number }) {
  const c = useColors();
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = Math.min(progress(consumed, target), 1);
  const over = consumed > target && target > 0;
  const remaining = Math.round(target - consumed);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? c.danger : c.calories}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={circ * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={{ color: c.text, fontSize: 34, fontWeight: '700' }}>{Math.abs(remaining)}</Text>
      <Text style={{ color: c.subtext, fontSize: 13 }}>{over ? 'kcal de más' : 'kcal restantes'}</Text>
    </View>
  );
}

export function MacroBar(props: { label: string; consumed: number; target: number; color: string }) {
  const c = useColors();
  const p = Math.min(progress(props.consumed, props.target), 1);
  const over = props.consumed > props.target && props.target > 0;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>{props.label}</Text>
        <Text style={{ color: over ? c.danger : c.subtext, fontSize: 13 }}>
          {fmtG(props.consumed)} / {fmtG(props.target)} g
        </Text>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.track, overflow: 'hidden' }}>
        <View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: props.color, borderRadius: 4 }} />
      </View>
    </View>
  );
}
