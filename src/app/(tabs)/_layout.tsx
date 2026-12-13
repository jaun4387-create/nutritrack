import React from 'react';
import { ColorValue, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useColors } from '@/theme/colors';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const icon =
  (name: IconName) =>
  ({ color, size }: { color: ColorValue; size: number }) => (
    <Ionicons name={name} size={size} color={typeof color === 'string' ? color : undefined} />
  );

function ProfileButton() {
  const c = useColors();
  return (
    <Pressable onPress={() => router.push('/profile')} hitSlop={12} style={{ paddingHorizontal: 16 }} accessibilityLabel="Perfil">
      <Ionicons name="person-circle-outline" size={26} color={c.accent} />
    </Pressable>
  );
}

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.subtext,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
        headerStyle: { backgroundColor: c.background },
        headerTitleStyle: { color: c.text },
        headerShadowVisible: false,
        headerRight: () => <ProfileButton />,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Hoy', tabBarIcon: icon('today-outline') }} />
      <Tabs.Screen name="foods" options={{ title: 'Alimentos', headerTitle: 'Mis Alimentos', tabBarIcon: icon('nutrition-outline') }} />
      <Tabs.Screen name="plan" options={{ title: 'Plan', headerTitle: 'Plan de comidas', tabBarIcon: icon('calendar-outline') }} />
      <Tabs.Screen name="coach" options={{ title: 'Coach', headerTitle: 'Coach IA', tabBarIcon: icon('sparkles-outline') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progreso', tabBarIcon: icon('trending-down-outline') }} />
    </Tabs>
  );
}
