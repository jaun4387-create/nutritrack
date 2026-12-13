// Buscador para elegir qué alimento agregar a un tiempo de comida.

import React, { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Field, Row, Screen } from '@/components/ui';
import { FoodRow, matchesQuery, sortFoods } from '@/components/FoodRow';
import { useAppData } from '@/data/AppDataProvider';
import { MealType, mealLabel } from '@/domain/types';
import { useColors } from '@/theme/colors';
import { toDayKey } from '@/utils/date';

export default function AddFood() {
  const params = useLocalSearchParams<{ meal?: MealType; day?: string }>();
  const meal = params.meal || 'snack';
  const day = params.day || toDayKey();
  const { foods } = useAppData();
  const c = useColors();
  const [query, setQuery] = useState('');

  const results = useMemo(() => sortFoods(foods).filter((f) => matchesQuery(f, query)), [foods, query]);

  return (
    <Screen>
      <Text style={{ color: c.subtext }}>Agregando a {mealLabel(meal)}</Text>
      <Row>
        <Button
          title="🖼️ Subir foto"
          onPress={() => router.push({ pathname: '/ai-log', params: { mode: 'gallery', meal, day } })}
          style={{ flex: 1 }}
        />
        <Button
          title="✍️ Describir"
          onPress={() => router.push({ pathname: '/ai-log', params: { mode: 'text', meal, day } })}
          style={{ flex: 1 }}
        />
      </Row>
      {/* Antes era "Escanear código de barras": ahora abre la cámara directo para tirarle la foto al plato. */}
      <Button
        title="📷 Tomar foto"
        variant="secondary"
        onPress={() => router.push({ pathname: '/ai-log', params: { mode: 'camera', meal, day } })}
      />
      <Field label="Buscar" value={query} onChangeText={setQuery} placeholder="Ej. arroz, pollo, huevo..." />

      {results.map((f) => (
        <FoodRow
          key={f.id}
          food={f}
          onPress={() => router.push({ pathname: '/log-food', params: { foodId: f.id, meal, day } })}
        />
      ))}

      {results.length === 0 && (
        <Text style={{ color: c.subtext, textAlign: 'center' }}>No encontré "{query}" en tus alimentos.</Text>
      )}

      <Button
        title="Crear alimento nuevo"
        variant="secondary"
        onPress={() => router.push({ pathname: '/food-form', params: { name: query, meal, day } })}
      />
    </Screen>
  );
}
