// "Mis Alimentos y Recetas": base de datos local para reutilizar con un toque.

import React, { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { Button, Field, Row, Screen, Segmented } from '@/components/ui';
import { FoodRow, matchesQuery, sortFoods } from '@/components/FoodRow';
import { useAppData } from '@/data/AppDataProvider';
import { useColors } from '@/theme/colors';

type Filter = 'all' | 'favorites' | 'recipes';

export default function Foods() {
  const { foods, toggleFavorite } = useAppData();
  const c = useColors();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const list = useMemo(
    () =>
      sortFoods(foods)
        .filter((f) => (filter === 'favorites' ? f.isFavorite : filter === 'recipes' ? f.isRecipe : true))
        .filter((f) => matchesQuery(f, query)),
    [foods, filter, query],
  );

  return (
    <Screen>
      <Row>
        <Button title="+ Crear" onPress={() => router.push('/food-form')} style={{ flex: 1 }} />
        <Button
          title="📷 Tomar foto"
          variant="secondary"
          onPress={() => router.push({ pathname: '/ai-log', params: { mode: 'camera' } })}
          style={{ flex: 1 }}
        />
      </Row>
      <Field label="Buscar" value={query} onChangeText={setQuery} placeholder="Buscar en mis alimentos" />
      <Segmented
        options={[
          { value: 'all', label: 'Todos' },
          { value: 'favorites', label: 'Favoritos' },
          { value: 'recipes', label: 'Recetas' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {list.map((f) => (
        <FoodRow
          key={f.id}
          food={f}
          onPress={() => router.push({ pathname: '/food-form', params: { id: f.id } })}
          onToggleFavorite={() => toggleFavorite(f.id)}
        />
      ))}
      {list.length === 0 && <Text style={{ color: c.subtext, textAlign: 'center' }}>No hay alimentos aquí todavía.</Text>}
      <Text style={{ color: c.subtext, fontSize: 12, textAlign: 'center' }}>
        Los alimentos iniciales tienen valores aproximados. Tócalos para ajustarlos.
      </Text>
    </Screen>
  );
}
