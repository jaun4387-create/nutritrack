// Gráficas de línea con SVG: evolución de peso, medidas corporales, % de grasa, etc.

import React, { useState } from 'react';
import { LayoutChangeEvent, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { WeightEntry } from '@/domain/types';
import { useColors } from '@/theme/colors';
import { fromDayKey, shortDay } from '@/utils/date';

export interface ChartPoint {
  id: string;
  date: string; // DayKey
  value: number;
}

export function LineChart({
  points,
  goal,
  color,
  emptyText = 'Necesitas al menos 2 registros para ver la gráfica.',
  height = 200,
}: {
  points: ChartPoint[];
  goal?: number;
  color?: string;
  emptyText?: string;
  height?: number;
}) {
  const c = useColors();
  const window = useWindowDimensions();
  // Ancho inicial estimado (pantalla − márgenes); onLayout lo ajusta.
  const [measured, setMeasured] = useState(0);
  const width = measured || Math.max(window.width - 64, 200);
  const pad = { top: 16, right: 12, bottom: 24, left: 40 };
  const stroke = color ?? c.fat;

  const data = [...points].sort((a, b) => a.date.localeCompare(b.date));

  if (data.length < 2) {
    return (
      <View style={{ height: 100, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: c.subtext, textAlign: 'center' }}>{emptyText}</Text>
      </View>
    );
  }

  const values = data.map((d) => d.value).concat(goal ? [goal] : []);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max - min < 2) {
    min -= 1;
    max += 1;
  }
  const t0 = fromDayKey(data[0].date).getTime();
  const t1 = fromDayKey(data[data.length - 1].date).getTime();
  const plotW = Math.max(width - pad.left - pad.right, 1);
  const plotH = height - pad.top - pad.bottom;

  const x = (key: string) => pad.left + ((fromDayKey(key).getTime() - t0) / Math.max(t1 - t0, 1)) * plotW;
  const y = (v: number) => pad.top + (1 - (v - min) / (max - min)) * plotH;

  const path = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(d.date)},${y(d.value)}`).join(' ');
  const ticks = [min, (min + max) / 2, max];

  return (
    <View onLayout={(e: LayoutChangeEvent) => setMeasured(e.nativeEvent.layout.width)} style={{ height }}>
      <Svg width={width} height={height}>
        {ticks.map((t) => (
          <React.Fragment key={t}>
            <Line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke={c.border} strokeWidth={1} />
            <SvgText x={pad.left - 6} y={y(t) + 4} fontSize={11} fill={c.subtext} textAnchor="end">
              {t.toFixed(1)}
            </SvgText>
          </React.Fragment>
        ))}
        {goal ? (
          <Line x1={pad.left} x2={width - pad.right} y1={y(goal)} y2={y(goal)} stroke={c.accent} strokeDasharray="5 5" strokeWidth={1.5} />
        ) : null}
        <Path d={path} stroke={stroke} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d) => (
          <Circle key={d.id} cx={x(d.date)} cy={y(d.value)} r={3.5} fill={stroke} />
        ))}
        <SvgText x={pad.left} y={height - 6} fontSize={11} fill={c.subtext}>
          {shortDay(data[0].date)}
        </SvgText>
        <SvgText x={width - pad.right} y={height - 6} fontSize={11} fill={c.subtext} textAnchor="end">
          {shortDay(data[data.length - 1].date)}
        </SvgText>
      </Svg>
    </View>
  );
}

export function WeightChart({ entries, goal }: { entries: WeightEntry[]; goal?: number }) {
  return (
    <LineChart
      points={entries.map((e) => ({ id: e.id, date: e.date, value: e.weightKg }))}
      goal={goal}
      emptyText="Registra tu peso al menos 2 días para ver la gráfica."
    />
  );
}
