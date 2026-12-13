import React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/ui';
import { ProfileForm } from '@/components/ProfileForm';
import { BackupCard } from '@/components/BackupCard';
import { useAppData } from '@/data/AppDataProvider';
import { useColors } from '@/theme/colors';

export default function Onboarding() {
  const { saveProfile } = useAppData();
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <Screen contentContainerStyle={{ padding: 16, paddingTop: insets.top + 24, paddingBottom: 48, gap: 16 }}>
      <View style={{ gap: 6 }}>
        <Text style={{ color: c.text, fontSize: 32, fontWeight: '800' }}>NutriTrack</Text>
        <Text style={{ color: c.subtext, fontSize: 16 }}>
          Cuéntame de ti y calculo tus calorías y macros diarios.
        </Text>
      </View>
      <BackupCard importOnly />
      <ProfileForm submitTitle="Empezar" onSubmit={saveProfile} />
    </Screen>
  );
}
