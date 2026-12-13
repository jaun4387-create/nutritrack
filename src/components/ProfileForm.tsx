// Formulario de perfil compartido por el Onboarding y "Editar perfil".
// Muestra en vivo la TMB, el gasto diario y las metas que se van a asignar.

import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import {
  ACTIVITY_OPTIONS,
  ActivityLevel,
  GOAL_OPTIONS,
  Goal,
  SEX_OPTIONS,
  Sex,
  UserProfile,
} from '@/domain/types';
import { ageFrom, computePlan } from '@/domain/nutrition';
import { ProfileInput } from '@/data/AppDataProvider';
import { birthDateFromAge } from '@/utils/date';
import { useColors } from '@/theme/colors';
import { Button, Card, Field, Label, OptionList, Row, Segmented, toNumber } from './ui';

export function ProfileForm({
  initial,
  submitTitle,
  onSubmit,
}: {
  initial?: UserProfile | null;
  submitTitle: string;
  onSubmit: (input: ProfileInput) => void;
}) {
  const c = useColors();
  const [name, setName] = useState(initial?.name ?? '');
  const [age, setAge] = useState(initial ? String(ageFrom(initial.birthDate)) : '');
  const [sex, setSex] = useState<Sex>(initial?.sex ?? 'male');
  const [height, setHeight] = useState(initial ? String(initial.heightCm) : '');
  const [weight, setWeight] = useState(initial ? String(initial.weightKg) : '');
  const [targetWeight, setTargetWeight] = useState(initial?.targetWeightKg ? String(initial.targetWeightKg) : '');
  const [activity, setActivity] = useState<ActivityLevel>(initial?.activityLevel ?? 'moderate');
  const [goal, setGoal] = useState<Goal>(initial?.goal ?? 'maintain');

  const ageN = Math.round(toNumber(age));
  const heightN = toNumber(height);
  const weightN = toNumber(weight);
  const valid = ageN >= 13 && ageN <= 100 && heightN >= 100 && heightN <= 250 && weightN >= 30 && weightN <= 300;

  const preview = useMemo(
    () =>
      valid
        ? computePlan({ weightKg: weightN, heightCm: heightN, age: ageN, sex, activityLevel: activity, goal })
        : null,
    [valid, weightN, heightN, ageN, sex, activity, goal],
  );

  const submit = () => {
    if (!valid) return;
    // Si la edad no cambió, conserva la fecha de nacimiento original.
    const birthDate =
      initial && ageFrom(initial.birthDate) === ageN ? initial.birthDate : birthDateFromAge(ageN);
    const tw = toNumber(targetWeight);
    onSubmit({
      name: name.trim(),
      birthDate,
      sex,
      heightCm: heightN,
      weightKg: weightN,
      targetWeightKg: tw > 0 ? tw : undefined,
      activityLevel: activity,
      goal,
    });
  };

  return (
    <View style={{ gap: 16 }}>
      <Card>
        <Field label="Nombre" value={name} onChangeText={setName} placeholder="¿Cómo te llamas?" />
        <Label>Sexo</Label>
        <Segmented options={SEX_OPTIONS} value={sex} onChange={setSex} />
        <Row>
          <Field label="Edad" value={age} onChangeText={setAge} keyboardType="number-pad" suffix="años" />
          <Field label="Altura" value={height} onChangeText={setHeight} keyboardType="decimal-pad" suffix="cm" />
        </Row>
        <Row>
          <Field label="Peso actual" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" suffix="kg" />
          <Field label="Peso meta" value={targetWeight} onChangeText={setTargetWeight} keyboardType="decimal-pad" suffix="kg" placeholder="Opcional" />
        </Row>
      </Card>

      <Label>Nivel de actividad</Label>
      <OptionList
        options={ACTIVITY_OPTIONS.map((a) => ({ value: a.value, label: a.label, detail: a.detail }))}
        value={activity}
        onChange={setActivity}
      />

      <Label>Objetivo</Label>
      <OptionList
        options={GOAL_OPTIONS.map((g) => ({ value: g.value, label: g.label, detail: g.detail }))}
        value={goal}
        onChange={setGoal}
      />

      {preview && (
        <Card>
          <Label>Tu plan diario</Label>
          <Text style={{ color: c.text, fontSize: 28, fontWeight: '700' }}>{preview.targets.calories} kcal</Text>
          <Row style={{ justifyContent: 'space-between' }}>
            <MacroPill label="Proteína" value={preview.targets.protein} color={c.protein} />
            <MacroPill label="Carbos" value={preview.targets.carbs} color={c.carbs} />
            <MacroPill label="Grasas" value={preview.targets.fat} color={c.fat} />
          </Row>
          <Text style={{ color: c.subtext, fontSize: 13 }}>
            TMB {preview.bmr} kcal · Gasto diario {preview.tdee} kcal (Mifflin-St Jeor)
          </Text>
        </Card>
      )}

      <Button title={submitTitle} onPress={submit} disabled={!valid} />
      {!valid && (
        <Text style={{ color: c.subtext, fontSize: 13, textAlign: 'center' }}>
          Completa edad, altura y peso para continuar.
        </Text>
      )}
    </View>
  );
}

function MacroPill({ label, value, color }: { label: string; value: number; color: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ color, fontSize: 20, fontWeight: '700' }}>{value} g</Text>
      <Text style={{ color: c.subtext, fontSize: 12 }}>{label}</Text>
    </View>
  );
}
