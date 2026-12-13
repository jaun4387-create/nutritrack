import React, { useCallback, useState } from 'react';
import { ReloadContext } from '@/data/reload';
import { ActivityIndicator, View } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppDataProvider, useAppData } from '@/data/AppDataProvider';
import { ExtrasProvider, useExtras } from '@/data/ExtrasProvider';
import { useColors, useIsDark } from '@/theme/colors';

function RootNavigator() {
  const { ready, profile } = useAppData();
  const { ready: extrasReady } = useExtras();
  const c = useColors();
  const isDark = useIsDark();

  if (!ready || !extrasReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background }}>
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }

  const base = isDark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: c.accent, background: c.background, card: c.card, text: c.text, border: c.border },
  };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerTintColor: c.accent, headerTitleStyle: { color: c.text } }}>
        <Stack.Protected guard={!profile}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!profile}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="add-food" options={{ presentation: 'modal', title: 'Agregar alimento' }} />
          <Stack.Screen name="log-food" options={{ presentation: 'modal', title: 'Cantidad' }} />
          <Stack.Screen name="food-form" options={{ presentation: 'modal', title: 'Alimento' }} />
          <Stack.Screen name="ai-log" options={{ presentation: 'modal', title: 'Registrar con IA' }} />
          <Stack.Screen name="ai-settings" options={{ presentation: 'modal', title: 'Inteligencia artificial' }} />
          <Stack.Screen name="add-weight" options={{ presentation: 'modal', title: 'Registrar peso' }} />
          <Stack.Screen name="targets" options={{ presentation: 'modal', title: 'Metas diarias' }} />
          <Stack.Screen name="edit-profile" options={{ presentation: 'modal', title: 'Editar perfil' }} />
          <Stack.Screen name="profile" options={{ title: 'Perfil', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="diet-settings" options={{ presentation: 'modal', title: 'Dieta y exclusiones' }} />
          <Stack.Screen name="measurements" options={{ title: 'Medidas corporales', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="fasting" options={{ title: 'Ayuno intermitente', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="report" options={{ title: 'Reporte', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="shopping" options={{ title: 'Lista de compras', headerBackTitle: 'Atrás' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  // Al importar un respaldo se cambia la key y los datos se vuelven a cargar desde cero.
  const [generation, setGeneration] = useState(0);
  const reload = useCallback(() => setGeneration((g) => g + 1), []);
  return (
    <ReloadContext.Provider value={reload}>
      <AppDataProvider key={generation}>
        <ExtrasProvider>
          <RootNavigator />
        </ExtrasProvider>
      </AppDataProvider>
    </ReloadContext.Provider>
  );
}
