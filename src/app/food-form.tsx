// Crear / editar un alimento o receta casera (macros por porción).
// ?id → editar · ?name&meal&day → crear desde el buscador y luego elegir cantidad.

import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Switch, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Field, Label, Row, Screen, toNumber } from '@/components/ui';
import { FoodInput, useAppData } from '@/data/AppDataProvider';
import { MealType } from '@/domain/types';
import { caloriesFromMacros, fmtG, scale } from '@/domain/nutrition';
import { fetchProductByBarcode } from '@/services/openFoodFacts';
import { useColors } from '@/theme/colors';

const str = (n?: number) => (n === undefined ? '' : fmtG(n));

export default function FoodForm() {
  const params = useLocalSearchParams<{
    id?: string;
    name?: string;
    meal?: MealType;
    day?: string;
    barcode?: string;
    autoLookup?: string;
  }>();
  const { foods, addFood, updateFood, deleteFood } = useAppData();
  const c = useColors();
  const editing = params.id ? foods.find((f) => f.id === params.id) : undefined;

  const [name, setName] = useState(editing?.name ?? params.name ?? '');
  const [brand, setBrand] = useState(editing?.brand ?? '');
  const [servingName, setServingName] = useState(editing?.servingName ?? '1 porción');
  const [servingGrams, setServingGrams] = useState(str(editing?.servingGrams ?? 100));
  const [calories, setCalories] = useState(str(editing?.perServing.calories));
  const [protein, setProtein] = useState(str(editing?.perServing.protein));
  const [carbs, setCarbs] = useState(str(editing?.perServing.carbs));
  const [fat, setFat] = useState(str(editing?.perServing.fat));
  const [isRecipe, setIsRecipe] = useState(editing?.isRecipe ?? false);
  const [barcode, setBarcode] = useState(editing?.barcode ?? params.barcode ?? '');
  const [lookup, setLookup] = useState<'idle' | 'loading' | 'notFound' | 'error'>('idle');
  const [fromOFF, setFromOFF] = useState(editing?.source === 'openFoodFacts');

  const macros = { calories: toNumber(calories), protein: toNumber(protein), carbs: toNumber(carbs), fat: toNumber(fat) };
  const macroKcal = caloriesFromMacros(macros);
  const mismatch = macros.calories > 0 && macroKcal > 0 && Math.abs(macroKcal - macros.calories) / macros.calories > 0.15;
  const valid = name.trim().length > 0 && toNumber(servingGrams) > 0 && (macros.calories > 0 || macroKcal > 0);

  const searchBarcode = async (code = barcode) => {
    setLookup('loading');
    try {
      const p = await fetchProductByBarcode(code);
      if (!p) return setLookup('notFound');
      const grams = p.servingGrams ?? 100;
      const perServing = scale(p.per100g, grams / 100);
      setName(p.name);
      setBrand(p.brand ?? '');
      setServingName(p.servingGrams ? '1 porción' : '100 g');
      setServingGrams(fmtG(grams));
      setCalories(fmtG(perServing.calories));
      setProtein(fmtG(perServing.protein));
      setCarbs(fmtG(perServing.carbs));
      setFat(fmtG(perServing.fat));
      setFromOFF(true);
      setLookup('idle');
    } catch {
      setLookup('error');
    }
  };

  // Al llegar desde el escáner, busca el producto automáticamente (una sola vez).
  const autoLooked = useRef(false);
  useEffect(() => {
    if (params.autoLookup === '1' && params.barcode && !editing && !autoLooked.current) {
      autoLooked.current = true;
      searchBarcode(params.barcode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = () => {
    if (!valid) return;
    const input: FoodInput = {
      name: name.trim(),
      brand: brand.trim() || undefined,
      servingName: servingName.trim() || '1 porción',
      servingGrams: toNumber(servingGrams),
      perServing: { ...macros, calories: macros.calories > 0 ? macros.calories : Math.round(macroKcal) },
      source: fromOFF ? 'openFoodFacts' : isRecipe ? 'recipe' : 'manual',
      isRecipe,
      isFavorite: editing?.isFavorite ?? false,
      barcode: barcode.trim() || undefined,
    };
    if (editing) {
      updateFood(editing.id, input);
      router.back();
      return;
    }
    const id = addFood(input);
    if (params.meal) {
      router.replace({ pathname: '/log-food', params: { foodId: id, meal: params.meal, day: params.day ?? '' } });
    } else {
      router.back();
    }
  };

  const remove = () => {
    if (!editing) return;
    deleteFood(editing.id);
    router.back();
  };

  return (
    <Screen>
      <Card>
        <Field
          label="Código de barras (opcional)"
          value={barcode}
          onChangeText={setBarcode}
          keyboardType="number-pad"
          placeholder="Ej. 7501055300075"
        />
        <Button
          title="Buscar código"
          variant="secondary"
          onPress={() => searchBarcode()}
          disabled={barcode.replace(/\D/g, '').length < 6 || lookup === 'loading'}
        />
        {fromOFF && lookup === 'idle' && (
          <Text style={{ color: c.accent, fontSize: 13 }}>
            Datos de Open Food Facts por porción. Revísalos antes de guardar.
          </Text>
        )}
        {lookup === 'loading' && <ActivityIndicator color={c.accent} />}
        {lookup === 'notFound' && <Text style={{ color: c.subtext }}>No encontré ese producto. Llénalo a mano.</Text>}
        {lookup === 'error' && <Text style={{ color: c.danger }}>Sin conexión o error al buscar.</Text>}
      </Card>

      <Card>
        <Field label="Nombre" value={name} onChangeText={setName} placeholder="Ej. Moro de guandules" />
        <Field label="Marca (opcional)" value={brand} onChangeText={setBrand} />
        <Row>
          <Field label="Porción" value={servingName} onChangeText={setServingName} placeholder="1 plato" />
          <Field label="Peso porción" value={servingGrams} onChangeText={setServingGrams} keyboardType="decimal-pad" suffix="g" />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ color: c.text, fontSize: 16 }}>Es una receta casera</Text>
          <Switch value={isRecipe} onValueChange={setIsRecipe} trackColor={{ true: c.accent }} />
        </Row>
      </Card>

      <Card>
        <Label>Valores por porción</Label>
        <Field label="Calorías" value={calories} onChangeText={setCalories} keyboardType="decimal-pad" suffix="kcal" />
        <Row>
          <Field label="Proteína" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" suffix="g" />
          <Field label="Carbos" value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" suffix="g" />
          <Field label="Grasas" value={fat} onChangeText={setFat} keyboardType="decimal-pad" suffix="g" />
        </Row>
        {macroKcal > 0 && (
          <Text style={{ color: mismatch ? c.carbs : c.subtext, fontSize: 13 }}>
            Según los macros serían ~{Math.round(macroKcal)} kcal
            {mismatch ? '. Revisa los valores.' : '.'}
          </Text>
        )}
        {macroKcal > 0 && macros.calories === 0 && (
          <Button title="Usar calorías de los macros" variant="secondary" onPress={() => setCalories(String(Math.round(macroKcal)))} />
        )}
      </Card>

      <Button title={editing ? 'Guardar cambios' : params.meal ? 'Crear y elegir cantidad' : 'Crear alimento'} onPress={save} disabled={!valid} />
      {editing && <Button title="Eliminar alimento" variant="danger" onPress={remove} />}
    </Screen>
  );
}
