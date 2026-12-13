import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Label, Row, Screen } from '@/components/ui';
import { BackupCard } from '@/components/BackupCard';
import { useAppData } from '@/data/AppDataProvider';
import { useExtras } from '@/data/ExtrasProvider';
import { activityLabel, goalLabel, protocolLabel } from '@/domain/types';
import { ageFrom } from '@/domain/nutrition';
import { useColors } from '@/theme/colors';

export default function Profile() {
  const { profile, resetAll } = useAppData();
  const { resetExtras } = useExtras();
  const c = useColors();
  const [confirmReset, setConfirmReset] = useState(false);
  if (!profile) return null;

  return (
    <Screen>
      <Card>
        <Text style={{ color: c.text, fontSize: 24, fontWeight: '700' }}>{profile.name || 'Mi perfil'}</Text>
        <Info label="Edad" value={`${ageFrom(profile.birthDate)} años`} />
        <Info label="Altura" value={`${profile.heightCm} cm`} />
        <Info label="Peso" value={`${profile.weightKg} kg`} />
        <Info label="Actividad" value={activityLabel(profile.activityLevel)} />
        <Info label="Objetivo" value={goalLabel(profile.goal)} />
        <Button title="Editar perfil" variant="secondary" onPress={() => router.push('/edit-profile')} />
      </Card>

      <Card>
        <Label>Metas diarias {profile.usesCustomTargets ? '(personalizadas)' : '(automáticas)'}</Label>
        <Info label="Calorías" value={`${profile.targets.calories} kcal`} />
        <Info label="Proteína" value={`${profile.targets.protein} g`} color={c.protein} />
        <Info label="Carbohidratos" value={`${profile.targets.carbs} g`} color={c.carbs} />
        <Info label="Grasas" value={`${profile.targets.fat} g`} color={c.fat} />
        <Text style={{ color: c.subtext, fontSize: 13 }}>
          TMB {profile.bmr} kcal · Gasto diario {profile.tdee} kcal
        </Text>
        <Button title="Ajustar metas" variant="secondary" onPress={() => router.push('/targets')} />
      </Card>

      <Card style={{ gap: 0 }}>
        <LinkRow icon="nutrition-outline" title="Dieta y exclusiones" detail={`${protocolLabel(profile.protocol)}${profile.exclusions?.length ? ` · sin ${profile.exclusions.join(', ')}` : ''}`} onPress={() => router.push('/diet-settings')} />
        <LinkRow icon="body-outline" title="Medidas corporales" detail="Grasa %, cintura, brazos…" onPress={() => router.push('/measurements')} />
        <LinkRow icon="timer-outline" title="Ayuno intermitente" detail="Temporizador e historial" onPress={() => router.push('/fasting')} />
        <LinkRow icon="document-text-outline" title="Reportes" detail="Resumen y exportar CSV" onPress={() => router.push('/report')} />
        <LinkRow icon="sparkles-outline" title="Inteligencia artificial" detail="Tu API key de Claude" onPress={() => router.push('/ai-settings')} />
      </Card>

      <BackupCard />

      {!confirmReset ? (
        <Button title="Borrar todos mis datos" variant="danger" onPress={() => setConfirmReset(true)} />
      ) : (
        <Card>
          <Text style={{ color: c.text }}>
            Esto borra tu perfil, diario, pesos, medidas, agua, ayunos, plan y alimentos creados. No se puede deshacer.
          </Text>
          <Button
            title="Sí, borrar todo"
            variant="danger"
            onPress={async () => {
              await resetExtras();
              await resetAll();
            }}
          />
          <Button title="Cancelar" variant="secondary" onPress={() => setConfirmReset(false)} />
        </Card>
      )}
    </Screen>
  );
}

function LinkRow(props: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; detail: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={props.onPress} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <Row style={{ paddingVertical: 12 }}>
        <Ionicons name={props.icon} size={22} color={c.accent} />
        <Row style={{ flex: 1, justifyContent: 'space-between' }}>
          <Text style={{ color: c.text, fontSize: 16 }}>{props.title}</Text>
          <Text style={{ color: c.subtext, fontSize: 13, flexShrink: 1, textAlign: 'right' }} numberOfLines={1}>
            {props.detail}
          </Text>
        </Row>
        <Ionicons name="chevron-forward" size={16} color={c.subtext} />
      </Row>
    </Pressable>
  );
}

function Info({ label, value, color }: { label: string; value: string; color?: string }) {
  const c = useColors();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Text style={{ color: c.subtext, fontSize: 16 }}>{label}</Text>
      <Text style={{ color: color ?? c.text, fontSize: 16, fontWeight: '600' }}>{value}</Text>
    </Row>
  );
}
