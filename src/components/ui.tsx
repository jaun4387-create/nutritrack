// Componentes base reutilizables (estilo iOS minimalista).

import React from 'react';
import {
  KeyboardTypeOptions,
  Pressable,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { useColors } from '@/theme/colors';

export function Screen({ children, ...rest }: ScrollViewProps & { children: React.ReactNode }) {
  const c = useColors();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 16 }}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card }, style]}>{children}</View>;
}

export function Title({ children }: { children: React.ReactNode }) {
  const c = useColors();
  return <Text style={[styles.title, { color: c.text }]}>{children}</Text>;
}

export function Label({ children, style }: { children: React.ReactNode; style?: object }) {
  const c = useColors();
  return <Text style={[styles.label, { color: c.subtext }, style]}>{children}</Text>;
}

export function Body({ children, style }: { children: React.ReactNode; style?: object }) {
  const c = useColors();
  return <Text style={[{ color: c.text, fontSize: 16 }, style]}>{children}</Text>;
}

export function Field(props: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  suffix?: string;
  autoFocus?: boolean;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Label>{props.label}</Label>
      <View style={[styles.inputWrap, { backgroundColor: c.input }]}>
        <TextInput
          value={props.value}
          onChangeText={props.onChangeText}
          placeholder={props.placeholder}
          placeholderTextColor={c.subtext}
          keyboardType={props.keyboardType}
          autoFocus={props.autoFocus}
          style={[styles.input, { color: c.text }]}
        />
        {props.suffix ? <Text style={{ color: c.subtext, fontSize: 15 }}>{props.suffix}</Text> : null}
      </View>
    </View>
  );
}

export function Segmented<T extends string>(props: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <View style={[styles.segment, { backgroundColor: c.input }]}>
      {props.options.map((o) => {
        const active = o.value === props.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => props.onChange(o.value)}
            style={[styles.segmentItem, active && { backgroundColor: c.card }]}
          >
            <Text style={{ color: active ? c.text : c.subtext, fontWeight: active ? '600' : '400', fontSize: 14 }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Lista de opciones con título y detalle (para nivel de actividad y objetivo). */
export function OptionList<T extends string>(props: {
  options: { value: T; label: string; detail?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      {props.options.map((o) => {
        const active = o.value === props.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => props.onChange(o.value)}
            style={[
              styles.option,
              { backgroundColor: c.card, borderColor: active ? c.accent : c.border },
            ]}
          >
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{o.label}</Text>
            {o.detail ? <Text style={{ color: c.subtext, fontSize: 13, marginTop: 2 }}>{o.detail}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button(props: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const v = props.variant ?? 'primary';
  const bg = v === 'primary' ? c.accent : c.input;
  const fg = v === 'primary' ? c.accentText : v === 'danger' ? c.danger : c.text;
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: props.disabled ? 0.4 : pressed ? 0.75 : 1 },
        props.style,
      ]}
    >
      <Text style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{props.title}</Text>
    </Pressable>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>;
}

/** Convierte texto con coma o punto a número (acepta "1,5"). */
export const toNumber = (t: string) => {
  const n = parseFloat(t.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, gap: 12 },
  title: { fontSize: 20, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.3 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingHorizontal: 12, gap: 6 },
  input: { flex: 1, fontSize: 17, paddingVertical: 12, minWidth: 0 },
  segment: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  option: { borderWidth: 2, borderRadius: 14, padding: 14 },
  button: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
});
