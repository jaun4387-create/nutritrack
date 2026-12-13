import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DayKey } from '@/domain/types';
import { useColors } from '@/theme/colors';
import { addDays, friendlyDay, isToday, toDayKey } from '@/utils/date';

export function DateSelector({ day, onChange }: { day: DayKey; onChange: (d: DayKey) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pressable hitSlop={12} onPress={() => onChange(addDays(day, -1))} accessibilityLabel="Día anterior">
        <Ionicons name="chevron-back" size={24} color={c.accent} />
      </Pressable>
      <Pressable onPress={() => onChange(toDayKey())} accessibilityLabel="Ir a hoy">
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '600', textTransform: 'capitalize' }}>
          {friendlyDay(day)}
        </Text>
        {!isToday(day) && <Text style={{ color: c.accent, fontSize: 12, textAlign: 'center' }}>Toca para ir a hoy</Text>}
      </Pressable>
      <Pressable hitSlop={12} onPress={() => onChange(addDays(day, 1))} accessibilityLabel="Día siguiente">
        <Ionicons name="chevron-forward" size={24} color={c.accent} />
      </Pressable>
    </View>
  );
}
