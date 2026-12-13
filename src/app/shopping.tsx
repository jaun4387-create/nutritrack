// Lista de compras automática a partir del menú: agrupa ingredientes por categoría de supermercado.

import React, { useMemo, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Label, Row, Screen, Segmented } from '@/components/ui';
import { useExtras } from '@/data/ExtrasProvider';
import { SHOPPING_CATEGORIES, ShoppingCategory } from '@/domain/types';
import { useColors } from '@/theme/colors';
import { toDayKey } from '@/utils/date';

type Scope = 'all' | 'pending';

const norm = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const qty = (g: number) => (g >= 1000 ? `${(g / 1000).toFixed(g >= 10000 ? 0 : 1)} kg` : `${Math.round(g)} g`);

interface Line {
  key: string;
  name: string;
  grams: number;
  category: ShoppingCategory;
}

export default function Shopping() {
  const c = useColors();
  const { plan, shoppingChecked, toggleShopping, clearShoppingChecks } = useExtras();
  const [scope, setScope] = useState<Scope>('pending');

  const grouped = useMemo(() => {
    const map = new Map<string, Line>();
    const today = toDayKey();
    plan?.days
      .filter((d) => scope === 'all' || d.day >= today)
      .forEach((d) =>
        d.meals
          .filter((m) => scope === 'all' || !m.eaten)
          .forEach((m) =>
            m.items.forEach((it) => {
              const key = norm(it.name);
              const prev = map.get(key);
              if (prev) prev.grams += it.grams;
              else map.set(key, { key, name: it.name, grams: it.grams, category: it.category });
            }),
          ),
      );
    return SHOPPING_CATEGORIES.map((cat) => ({
      category: cat,
      lines: [...map.values()].filter((l) => l.category === cat).sort((a, b) => a.name.localeCompare(b.name, 'es')),
    })).filter((g) => g.lines.length > 0);
  }, [plan, scope]);

  const total = grouped.reduce((a, g) => a + g.lines.length, 0);
  const checked = grouped.reduce((a, g) => a + g.lines.filter((l) => shoppingChecked[l.key]).length, 0);

  const share = () => {
    const text = grouped
      .map((g) => `*${g.category}*\n${g.lines.map((l) => `${shoppingChecked[l.key] ? '✅' : '▫️'} ${l.name} — ${qty(l.grams)}`).join('\n')}`)
      .join('\n\n');
    Share.share({ message: `🛒 Lista de compras (NutriTrack)\n\n${text}` });
  };

  if (!plan) {
    return (
      <Screen>
        <Card>
          <Text style={{ color: c.text }}>Primero genera un menú en la pestaña Plan.</Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Segmented
        options={[
          { value: 'pending', label: 'Lo que falta por comer' },
          { value: 'all', label: 'Todo el plan' },
        ]}
        value={scope}
        onChange={setScope}
      />
      <Text style={{ color: c.subtext }}>
        {checked} de {total} productos marcados. Las cantidades son de comida cocida/servida; compra un poco más de lo crudo.
      </Text>

      {grouped.map((g) => (
        <View key={g.category} style={{ gap: 6 }}>
          <Label>{g.category}</Label>
          <Card style={{ gap: 0 }}>
            {g.lines.map((l, i) => {
              const done = !!shoppingChecked[l.key];
              return (
                <Pressable key={l.key} onPress={() => toggleShopping(l.key)}>
                  <Row style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                    <Ionicons name={done ? 'checkbox' : 'square-outline'} size={22} color={done ? c.accent : c.subtext} />
                    <Text style={{ color: done ? c.subtext : c.text, flex: 1, fontSize: 15, textDecorationLine: done ? 'line-through' : 'none' }}>
                      {l.name}
                    </Text>
                    <Text style={{ color: c.subtext }}>{qty(l.grams)}</Text>
                  </Row>
                </Pressable>
              );
            })}
          </Card>
        </View>
      ))}

      <Button title="Compartir lista (WhatsApp, Notas…)" onPress={share} />
      {checked > 0 && <Button title="Desmarcar todo" variant="secondary" onPress={clearShoppingChecks} />}
    </Screen>
  );
}
