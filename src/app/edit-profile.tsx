import React from 'react';
import { router } from 'expo-router';
import { Screen } from '@/components/ui';
import { ProfileForm } from '@/components/ProfileForm';
import { useAppData } from '@/data/AppDataProvider';

export default function EditProfile() {
  const { profile, saveProfile } = useAppData();
  return (
    <Screen>
      <ProfileForm
        initial={profile}
        submitTitle="Guardar"
        onSubmit={(input) => {
          saveProfile(input);
          router.back();
        }}
      />
    </Screen>
  );
}
