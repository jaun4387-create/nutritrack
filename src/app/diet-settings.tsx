// Protocolo de dieta, exclusiones/alergias, preferencias y meta de agua.

import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Field, Label, OptionList, Row, Screen, toNumber } from '@/components/ui';
import { useAppData } from '@/data/AppDataProvider';
import { PROTOCOL_OPTIONS, Protocol } from '@/domain/types';
import { computePlan, ageFrom } from '@/domain/nutrition';
import { useColors } from '@/theme/colors';

const SUGGESTED = ['maní', 'mariscos', 'lactosa', 'gluten', 'cerdo', 'huevo', 'pescado', 'soya', 'azúcar añadida'];

export default function DietSettings() {
  const c = useColors();
  const { profile, saveDietSettings } = useAppData();
  const p = profile!;
  const [protocol, setProtocol] = useState<Protocol>(p.protocol ?? 'balanced');
  const [exclusions, setExclusions] = useState<string[]>(p.exclusions ?? []);
  const [newExclusion, setNewExclusion] = useState('');
  const [preferences, setPreferences] = useState(p.preferences ?? '');
  const [water, setWater] = useState(String(p.waterGoalMl ?? 2500));

  const preview = useMemo(
    () =>
      computePlan({
        weightKg: p.weightKg,
        heightCm: p.heightCm,
        age: ageFrom(p.birthDate),
        sex: p.sex,
        activityLevel: p.activityLevel,
        goal: p.goal,
        protocol,
      }).targets,
    [p, protocol],
  );

  const addExclusion = (raw: string) => {
    const v = raw.trim().toLowerCase();
    if (v && !exclusions.includes(v)) setExclusions([...exclusions, v]);
    setNewExclusion('');
  };

  const save = () => {
    saveDietSettings({
      protocol,
      exclusions,
      preferences: preferences.trim(),
      waterGoalMl: Math.max(Math.round(toNumber(water)), 500),
    });
    router.back();
  };

  return (
    <Screen>
      <Label>Protocolo de dieta</Label>
      <OptionList options={PROTOCOL_OPTIONS} value={protocol} onChange={setProtocol} />
      <Card>
        <Text style={{ color: c.subtext, fontSize: 13 }}>Con este protocolo tus metas serían:</Text>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>
          {preview.calories} kcal · P {preview.protein} g · C {preview.carbs} g · G {preview.fat} g
        </Text>
        {p.usesCustomTargets && (
          <Text style={{ color: c.carbs, fontSize: 12 }}>
            Tienes metas personalizadas: no cambiarán. Para usar el protocolo, ve a "Ajustar metas" → "Volver al cálculo automático".
          </Text>
        )}
      </Card>

      <Label>Alergias y alimentos que no comes</Label>
      <Card>
        <Row style={{ flexWrap: 'wrap', gap: 6 }}>
          {exclusions.map((e) => (
            <Pressable
              key={e}
              onPress={() => setExclusions(exclusions.filter((x) => x !== e))}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.danger, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 }}
            >
              <Text style={{ color: '#fff', fontSize: 13, fontWeight: '600' }}>{e}</Text>
              <Ionicons name="close" size={14} color="#fff" />
            </Pressable>
          ))}
          {exclusions.length === 0 && <Text style={{ color: c.subtext }}>Ninguna por ahora.</Text>}
        </Row>
        <Row>
          <View style={{ flex: 1, backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12 }}>
            <TextInput
              value={newExclusion}
              onChangeText={setNewExclusion}
              onSubmitEditing={() => addExclusion(newExclusion)}
              placeholder="Escribe y presiona agregar"
              placeholderTextColor={c.subtext}
              returnKeyType="done"
              style={{ color: c.text, fontSize: 16, paddingVertical: 11 }}
            />
          </View>
          <Button title="Agregar" variant="secondary" onPress={() => addExclusion(newExclusion)} />
        </Row>
        <Row style={{ flexWrap: 'wrap', gap: 6 }}>
          {SUGGESTED.filter((s) => !exclusions.includes(s)).map((s) => (
            <Pressable key={s} onPress={() => addExclusion(s)} style={{ backgroundColor: c.input, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Text style={{ color: c.subtext, fontSize: 13 }}>+ {s}</Text>
            </Pressable>
          ))}
        </Row>
      </Card>

      <Label>Preferencias para la IA</Label>
      <Card>
        <View style={{ backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12 }}>
          <TextInput
            value={preferences}
            onChangeText={setPreferences}
            placeholder="Ej. me encanta la comida dominicana, cocino poco entre semana, no me gusta el brócoli"
            placeholderTextColor={c.subtext}
            multiline
            style={{ color: c.text, fontSize: 15, paddingVertical: 11, minHeight: 80, textAlignVertical: 'top' }}
          />
        </View>
        <Text style={{ color: c.subtext, fontSize: 12 }}>Los menús, recetas y consejos de la IA tomarán esto en cuenta.</Text>
      </Card>

      <Label>Hidratación</Label>
      <Card>
        <Field label="Meta de agua diaria" value={water} onChangeText={setWater} keyboardType="number-pad" suffix="ml" />
        <Text style={{ color: c.subtext, fontSize: 12 }}>
          Recomendado para ti: ~{Math.round((p.weightKg * 35) / 50) * 50} ml (35 ml por kg).
        </Text>
      </Card>

      <Button title="Guardar" onPress={save} />
    </Screen>
  );
}
