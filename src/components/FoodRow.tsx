import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FoodItem } from '@/domain/types';
import { fmtG, fmtKcal } from '@/domain/nutrition';
import { useColors } from '@/theme/colors';

export function FoodRow({
  food,
  onPress,
  onToggleFavorite,
}: {
  food: FoodItem;
  onPress: () => void;
  onToggleFavorite?: () => void;
}) {
  const c = useColors();
  const n = food.perServing;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: c.card,
        borderRadius: 14,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
            {food.name}
          </Text>
          {food.isRecipe && <Ionicons name="book-outline" size={14} color={c.subtext} />}
        </View>
        <Text style={{ color: c.subtext, fontSize: 12 }} numberOfLines={1}>
          {food.brand ? `${food.brand} · ` : ''}
          {food.servingName} ({fmtG(food.servingGrams)} g) · P {fmtG(n.protein)} · C {fmtG(n.carbs)} · G {fmtG(n.fat)}
        </Text>
      </View>
      <Text style={{ color: c.text, fontWeight: '700' }}>{fmtKcal(n.calories)} kcal</Text>
      {onToggleFavorite && (
        <Pressable hitSlop={10} onPress={onToggleFavorite} accessibilityLabel="Favorito">
          <Ionicons name={food.isFavorite ? 'star' : 'star-outline'} size={20} color={food.isFavorite ? c.carbs : c.subtext} />
        </Pressable>
      )}
    </Pressable>
  );
}

/** Orden: favoritos, luego más usados/recientes, luego alfabético. */
export function sortFoods(foods: FoodItem[]): FoodItem[] {
  return [...foods].sort((a, b) => {
    if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
    if (a.useCount !== b.useCount) return b.useCount - a.useCount;
    return a.name.localeCompare(b.name, 'es');
  });
}

/** Búsqueda sin importar acentos ni mayúsculas. */
export function matchesQuery(food: FoodItem, query: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const q = norm(query.trim());
  if (!q) return true;
  return norm(`${food.name} ${food.brand ?? ''}`).includes(q);
}
