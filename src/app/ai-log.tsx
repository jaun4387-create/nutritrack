// Registro con IA: foto del plato o descripción en texto → lista editable → diario.
// Params: ?mode=camera|gallery|text&meal&day
//   camera  → abre la cámara al entrar y analiza la foto apenas la tomas
//   gallery → abre la galería al entrar y analiza la foto elegida
//   text    → describir con texto

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Label, Row, Screen, Segmented, toNumber } from '@/components/ui';
import { useAppData } from '@/data/AppDataProvider';
import { MEAL_TYPES, MealType, Nutrients } from '@/domain/types';
import { fmtG, fmtKcal, scale, sum } from '@/domain/nutrition';
import { AIError, ParsedFood, analyzeFoodPhoto, analyzeFoodText } from '@/services/aiFoodParser';
import { getApiKey } from '@/services/aiKeyStore';
import { useColors } from '@/theme/colors';
import { toDayKey } from '@/utils/date';

type Mode = 'photo' | 'text';
type Status = 'idle' | 'analyzing' | 'done' | 'error';

interface Photo {
  uri: string;
  base64: string;
}

interface EditableItem {
  key: string;
  include: boolean;
  name: string;
  grams: string;
  base: ParsedFood; // estimación original para reescalar al cambiar gramos
}

const MAX_SIDE = 1280; // suficiente para que la IA vea bien el plato, liviano para subir

export default function AILog() {
  const params = useLocalSearchParams<{ mode?: string; meal?: MealType; day?: string }>();
  const { logCustom, addFood } = useAppData();
  const c = useColors();

  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [mode, setMode] = useState<Mode>(params.mode === 'text' ? 'text' : 'photo');
  const [meal, setMeal] = useState<MealType>(params.meal || 'snack');
  const day = params.day || toDayKey();

  const [photo, setPhoto] = useState<Photo | null>(null);
  const [note, setNote] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [items, setItems] = useState<EditableItem[]>([]);
  const [aiNotes, setAiNotes] = useState('');
  const [saveAsFood, setSaveAsFood] = useState(false);
  const [recipeName, setRecipeName] = useState('');
  const [recipeSaved, setRecipeSaved] = useState(false);

  useEffect(() => {
    getApiKey().then(async (k) => {
      setHasKey(!!k);
      if (!k) return;
      // Botón "Tomar foto" / "Subir foto": abre cámara o galería directo y analiza.
      if (params.mode === 'camera' || params.mode === 'gallery') {
        const p = await pickPhoto(params.mode === 'camera');
        if (p) analyze(p);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Foto ----------

  const pickPhoto = async (fromCamera: boolean): Promise<Photo | null> => {
    setError('');
    if (fromCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setError('Necesito permiso de cámara. Actívalo en Ajustes → Expo Go → Cámara.');
        return null;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets?.length) return null;

    const asset = result.assets[0];
    // Reduce la foto antes de enviarla (más rápido y barato, sin perder detalle útil).
    const ctx = ImageManipulator.manipulate(asset.uri);
    if (asset.width >= asset.height && asset.width > MAX_SIDE) ctx.resize({ width: MAX_SIDE });
    else if (asset.height > asset.width && asset.height > MAX_SIDE) ctx.resize({ height: MAX_SIDE });
    const rendered = await ctx.renderAsync();
    const saved = await rendered.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
    if (!saved.base64) {
      setError('No pude procesar la foto. Intenta con otra.');
      return null;
    }
    const p = { uri: saved.uri, base64: saved.base64 };
    setPhoto(p);
    setItems([]);
    setStatus('idle');
    return p;
  };

  // ---------- Análisis ----------

  const analyze = async (photoArg?: Photo) => {
    const usePhoto = photoArg ?? photo;
    setStatus('analyzing');
    setError('');
    try {
      const result =
        mode === 'photo' && usePhoto ? await analyzeFoodPhoto(usePhoto.base64, note) : await analyzeFoodText(text);
      setItems(
        result.items.map((it, i) => ({
          key: `${i}-${it.name}`,
          include: true,
          name: it.name,
          grams: String(it.grams),
          base: it,
        })),
      );
      setAiNotes(result.notes);
      setStatus('done');
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Algo salió mal. Intenta de nuevo.');
      setStatus('error');
    }
  };

  const nutrientsOf = (it: EditableItem): Nutrients => {
    const g = toNumber(it.grams);
    return it.base.grams > 0 ? scale(it.base.nutrients, g / it.base.grams) : it.base.nutrients;
  };

  const update = (key: string, patch: Partial<EditableItem>) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  const selected = items.filter((it) => it.include && toNumber(it.grams) > 0 && it.name.trim());
  const total = sum(selected.map(nutrientsOf));

  const save = () => {
    selected.forEach((it) =>
      logCustom({
        name: it.name,
        grams: toNumber(it.grams),
        nutrients: nutrientsOf(it),
        mealType: meal,
        day,
        saveAsFood,
        source: 'aiEstimate',
      }),
    );
    router.dismissAll();
  };

  const canAnalyze = status !== 'analyzing' && (mode === 'photo' ? !!photo : text.trim().length >= 3);

  // ---------- UI ----------

  if (hasKey === null) return <Screen>{null}</Screen>;

  if (!hasKey) {
    return (
      <Screen>
        <Card>
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>Conecta la IA primero</Text>
          <Text style={{ color: c.subtext }}>
            Para analizar fotos y descripciones necesitas tu API key de Claude. Solo se configura una vez.
          </Text>
          <Button title="Configurar IA" onPress={() => router.replace('/ai-settings')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Segmented
        options={[
          { value: 'photo', label: '📷 Foto' },
          { value: 'text', label: '✍️ Describir' },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setItems([]);
          setStatus('idle');
          setError('');
        }}
      />

      {mode === 'photo' ? (
        <Card>
          {photo ? (
            <Image source={{ uri: photo.uri }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12 }} resizeMode="cover" />
          ) : (
            <View style={{ alignItems: 'center', paddingVertical: 24, gap: 8 }}>
              <Ionicons name="camera-outline" size={44} color={c.subtext} />
              <Text style={{ color: c.subtext, textAlign: 'center' }}>Tómale una foto a tu plato desde arriba</Text>
            </View>
          )}
          <Row>
            <Button title={photo ? 'Otra foto' : 'Tomar foto'} onPress={() => pickPhoto(true)} style={{ flex: 1 }} />
            <Button title="Galería" variant="secondary" onPress={() => pickPhoto(false)} style={{ flex: 1 }} />
          </Row>
          <View style={{ backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12 }}>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Detalle opcional: ej. me comí la mitad"
              placeholderTextColor={c.subtext}
              style={{ color: c.text, fontSize: 15, paddingVertical: 12 }}
            />
          </View>
        </Card>
      ) : (
        <Card>
          <Label>¿Qué comiste?</Label>
          <View style={{ backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12 }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Ej. un plato de moro con pollo guisado, ensalada y un jugo de chinola"
              placeholderTextColor={c.subtext}
              multiline
              style={{ color: c.text, fontSize: 16, paddingVertical: 12, minHeight: 90, textAlignVertical: 'top' }}
            />
          </View>
        </Card>
      )}

      <Button
        title={status === 'analyzing' ? 'Analizando...' : items.length ? 'Volver a analizar' : 'Analizar con IA'}
        onPress={() => analyze()}
        disabled={!canAnalyze}
      />
      {status === 'analyzing' && (
        <Row style={{ justifyContent: 'center' }}>
          <ActivityIndicator color={c.accent} />
          <Text style={{ color: c.subtext }}>La IA está calculando porciones y macros...</Text>
        </Row>
      )}
      {error ? <Text style={{ color: c.danger, textAlign: 'center' }}>{error}</Text> : null}

      {status === 'done' && items.length === 0 && (
        <Card>
          <Text style={{ color: c.text }}>No identifiqué comida.</Text>
          {aiNotes ? <Text style={{ color: c.subtext }}>{aiNotes}</Text> : null}
        </Card>
      )}

      {items.length > 0 && (
        <>
          <Label>Revisa y ajusta antes de guardar</Label>
          {items.map((it) => {
            const n = nutrientsOf(it);
            return (
              <Card key={it.key} style={{ gap: 8, opacity: it.include ? 1 : 0.5 }}>
                <Row>
                  <Pressable onPress={() => update(it.key, { include: !it.include })} hitSlop={8} accessibilityLabel="Incluir">
                    <Ionicons name={it.include ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={it.include ? c.accent : c.subtext} />
                  </Pressable>
                  <TextInput
                    value={it.name}
                    onChangeText={(v) => update(it.key, { name: v })}
                    style={{ flex: 1, color: c.text, fontSize: 16, fontWeight: '600', paddingVertical: 4 }}
                  />
                  {it.base.confidence !== 'alta' && (
                    <Text style={{ color: it.base.confidence === 'baja' ? c.danger : c.carbs, fontSize: 11 }}>
                      {it.base.confidence === 'baja' ? 'dudoso' : 'estimado'}
                    </Text>
                  )}
                </Row>
                <Row>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.input, borderRadius: 8, paddingHorizontal: 10, width: 110 }}>
                    <TextInput
                      value={it.grams}
                      onChangeText={(v) => update(it.key, { grams: v })}
                      keyboardType="decimal-pad"
                      style={{ flex: 1, color: c.text, fontSize: 15, paddingVertical: 8 }}
                    />
                    <Text style={{ color: c.subtext }}>g</Text>
                  </View>
                  <Text style={{ color: c.text, fontWeight: '700' }}>{fmtKcal(n.calories)} kcal</Text>
                  <Text style={{ color: c.subtext, fontSize: 12, flex: 1, textAlign: 'right' }}>
                    P {fmtG(n.protein)} · C {fmtG(n.carbs)} · G {fmtG(n.fat)}
                  </Text>
                </Row>
              </Card>
            );
          })}

          {aiNotes ? <Text style={{ color: c.subtext, fontSize: 13 }}>💡 {aiNotes}</Text> : null}

          <Card>
            <Label>Total seleccionado</Label>
            <Text style={{ color: c.text, fontSize: 26, fontWeight: '700' }}>{fmtKcal(total.calories)} kcal</Text>
            <Text style={{ color: c.subtext }}>
              Proteína {fmtG(total.protein)} g · Carbos {fmtG(total.carbs)} g · Grasas {fmtG(total.fat)} g
            </Text>
          </Card>

          <Label>Tiempo de comida</Label>
          <Segmented options={MEAL_TYPES.map((m) => ({ value: m.value, label: m.label }))} value={meal} onChange={setMeal} />

          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: c.text, fontSize: 15, flex: 1 }}>Guardar también en Mis Alimentos</Text>
            <Switch value={saveAsFood} onValueChange={setSaveAsFood} trackColor={{ true: c.accent }} />
          </Row>

          <Button
            title={`Agregar ${selected.length} ${selected.length === 1 ? 'alimento' : 'alimentos'} al diario`}
            onPress={save}
            disabled={selected.length === 0}
          />
          <Text style={{ color: c.subtext, fontSize: 12, textAlign: 'center' }}>
            Son estimaciones de la IA. Ajusta los gramos si conoces la porción real.
          </Text>

          {/* Guardar el plato completo como una receta reutilizable */}
          <Card>
            <Label>Guardar como receta</Label>
            <View style={{ backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12 }}>
              <TextInput
                value={recipeName}
                onChangeText={setRecipeName}
                placeholder="Nombre (ej. Moro de mamá con pollo)"
                placeholderTextColor={c.subtext}
                style={{ color: c.text, fontSize: 15, paddingVertical: 11 }}
              />
            </View>
            <Button
              title={recipeSaved ? '✓ Receta guardada en Mis Alimentos' : 'Guardar plato como 1 receta'}
              variant="secondary"
              disabled={recipeSaved || !recipeName.trim() || selected.length === 0}
              onPress={() => {
                addFood({
                  name: recipeName.trim(),
                  servingName: '1 plato',
                  servingGrams: selected.reduce((a, it) => a + toNumber(it.grams), 0),
                  perServing: total,
                  source: 'recipe',
                  isRecipe: true,
                  isFavorite: false,
                });
                setRecipeSaved(true);
              }}
            />
          </Card>
        </>
      )}
    </Screen>
  );
}
