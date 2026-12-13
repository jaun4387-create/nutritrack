// Coach con IA: Food Insights ("¿esto encaja en mi día?"), recetas con los macros que faltan
// y comparador de alimentos lado a lado.

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Label, Row, Screen, Segmented } from '@/components/ui';
import { useAppData } from '@/data/AppDataProvider';
import { Nutrients, suggestedMeal } from '@/domain/types';
import { fmtG, fmtKcal, subtract, totalOf } from '@/domain/nutrition';
import { FoodComparison, FoodInsight, Recipe, askFoodInsight, compareFoods, recipesForRemaining } from '@/services/aiCoach';
import { AIError } from '@/services/claude';
import { getApiKey } from '@/services/aiKeyStore';
import { useColors } from '@/theme/colors';
import { toDayKey } from '@/utils/date';

type Tool = 'ask' | 'recipes' | 'compare';

export default function Coach() {
  const c = useColors();
  const [tool, setTool] = useState<Tool>('ask');
  const [hasKey, setHasKey] = useState<boolean | null>(null);

  React.useEffect(() => {
    getApiKey().then((k) => setHasKey(!!k));
  }, []);

  if (hasKey === false) {
    return (
      <Screen>
        <Card>
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>Conecta la IA primero</Text>
          <Text style={{ color: c.subtext }}>El coach usa tu API key de Claude. Solo se configura una vez.</Text>
          <Button title="Configurar IA" onPress={() => router.push('/ai-settings')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Segmented
        options={[
          { value: 'ask', label: '💡 Preguntar' },
          { value: 'recipes', label: '🍳 Recetas' },
          { value: 'compare', label: '⚖️ Comparar' },
        ]}
        value={tool}
        onChange={setTool}
      />
      {tool === 'ask' && <AskTool />}
      {tool === 'recipes' && <RecipesTool />}
      {tool === 'compare' && <CompareTool />}
    </Screen>
  );
}

// ---------- Utilidades de UI ----------

function useToday() {
  const { logs, profile } = useAppData();
  const today = toDayKey();
  const consumed = useMemo(() => totalOf(logs.filter((l) => l.day === today)), [logs, today]);
  const remaining = subtract(profile!.targets, consumed);
  return { consumed, remaining, today };
}

function Input(props: { value: string; onChangeText: (t: string) => void; placeholder: string; multiline?: boolean }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12 }}>
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={c.subtext}
        multiline={props.multiline}
        style={{ color: c.text, fontSize: 15, paddingVertical: 11, minHeight: props.multiline ? 64 : undefined, textAlignVertical: 'top' }}
      />
    </View>
  );
}

function MacroLine({ n, bold }: { n: Nutrients; bold?: boolean }) {
  const c = useColors();
  return (
    <Text style={{ color: bold ? c.text : c.subtext, fontSize: bold ? 15 : 13, fontWeight: bold ? '600' : '400' }}>
      {fmtKcal(n.calories)} kcal · P {fmtG(n.protein)} g · C {fmtG(n.carbs)} g · G {fmtG(n.fat)} g
    </Text>
  );
}

function Loading({ text }: { text: string }) {
  const c = useColors();
  return (
    <Row style={{ justifyContent: 'center' }}>
      <ActivityIndicator color={c.accent} />
      <Text style={{ color: c.subtext }}>{text}</Text>
    </Row>
  );
}

const errorText = (e: unknown) => (e instanceof AIError ? e.message : 'Algo salió mal. Intenta de nuevo.');

// ---------- Food Insights ----------

function AskTool() {
  const c = useColors();
  const { profile, logCustom } = useAppData();
  const { consumed, remaining, today } = useToday();
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<FoodInsight | null>(null);
  const [logged, setLogged] = useState<string[]>([]);

  const ask = async () => {
    setLoading(true);
    setError('');
    setResult(null);
    setLogged([]);
    try {
      setResult(await askFoodInsight(profile!, consumed, q));
    } catch (e) {
      setError(errorText(e));
    }
    setLoading(false);
  };

  const log = (name: string, grams: number, n: Nutrients) => {
    logCustom({ name, grams, nutrients: n, mealType: suggestedMeal(), day: today, source: 'aiEstimate' });
    setLogged((l) => [...l, name]);
  };

  const verdictColor = result?.verdict === 'encaja' ? c.accent : result?.verdict === 'con moderación' ? c.carbs : c.danger;

  return (
    <>
      <Card>
        <Label>Te quedan hoy</Label>
        <MacroLine n={remaining} bold />
        <Input value={q} onChangeText={setQ} placeholder="Ej. ¿me conviene una pizza de pepperoni en la cena?" multiline />
        <Button title="Preguntar al coach" onPress={ask} disabled={loading || q.trim().length < 3} />
      </Card>
      {loading && <Loading text="Analizando cómo encaja en tu día…" />}
      {error ? <Text style={{ color: c.danger, textAlign: 'center' }}>{error}</Text> : null}

      {result && (
        <>
          <Card>
            <View style={{ alignSelf: 'flex-start', backgroundColor: verdictColor, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ color: '#000', fontWeight: '700', textTransform: 'capitalize' }}>{result.verdict}</Text>
            </View>
            <Text style={{ color: c.text, fontSize: 15, lineHeight: 21 }}>{result.summary}</Text>
            <View style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 8, gap: 4 }}>
              <Text style={{ color: c.text, fontWeight: '600' }}>
                {result.estimate.name} ({result.estimate.grams} g)
              </Text>
              <MacroLine n={result.estimate.nutrients} />
              <Text style={{ color: c.subtext, fontSize: 13 }}>
                Si te lo comes te quedarían {fmtKcal(remaining.calories - result.estimate.nutrients.calories)} kcal y{' '}
                {fmtG(remaining.protein - result.estimate.nutrients.protein)} g de proteína.
              </Text>
            </View>
            <Button
              title={logged.includes(result.estimate.name) ? '✓ Agregado' : 'Agregar al diario'}
              variant="secondary"
              disabled={logged.includes(result.estimate.name)}
              onPress={() => log(result.estimate.name, result.estimate.grams, result.estimate.nutrients)}
            />
          </Card>

          {result.alternatives.length > 0 && <Label>Mejores opciones</Label>}
          {result.alternatives.map((a) => (
            <Card key={a.name} style={{ gap: 6 }}>
              <Text style={{ color: c.text, fontWeight: '700' }}>
                {a.name} ({a.grams} g)
              </Text>
              <Text style={{ color: c.subtext, fontSize: 13 }}>{a.why}</Text>
              <MacroLine n={a.nutrients} />
              <Button
                title={logged.includes(a.name) ? '✓ Agregado' : 'Agregar al diario'}
                variant="secondary"
                disabled={logged.includes(a.name)}
                onPress={() => log(a.name, a.grams, a.nutrients)}
              />
            </Card>
          ))}
        </>
      )}
    </>
  );
}

// ---------- Recetas con los macros restantes ----------

function RecipesTool() {
  const c = useColors();
  const { profile, logCustom, addFood } = useAppData();
  const { remaining, today } = useToday();
  const [available, setAvailable] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, 'eaten' | 'saved' | 'both'>>({});

  const left: Nutrients = {
    calories: Math.max(remaining.calories, 0),
    protein: Math.max(remaining.protein, 0),
    carbs: Math.max(remaining.carbs, 0),
    fat: Math.max(remaining.fat, 0),
  };

  const suggest = async () => {
    setLoading(true);
    setError('');
    setRecipes([]);
    setDone({});
    try {
      setRecipes(await recipesForRemaining(profile!, left, available));
    } catch (e) {
      setError(errorText(e));
    }
    setLoading(false);
  };

  const mark = (name: string, what: 'eaten' | 'saved') =>
    setDone((d) => ({ ...d, [name]: d[name] && d[name] !== what ? 'both' : what }));

  return (
    <>
      <Card>
        <Label>Para cerrar el día te faltan</Label>
        <MacroLine n={left} bold />
        {left.calories < 100 && <Text style={{ color: c.carbs, fontSize: 13 }}>Ya casi llegas a tu meta: te sugeriré algo ligero.</Text>}
        <Input value={available} onChangeText={setAvailable} placeholder="Opcional: lo que tienes en la nevera (ej. huevos, plátano, queso)" multiline />
        <Button title="Sugerir recetas" onPress={suggest} disabled={loading} />
      </Card>
      {loading && <Loading text="Buscando recetas que cuadren…" />}
      {error ? <Text style={{ color: c.danger, textAlign: 'center' }}>{error}</Text> : null}

      {recipes.map((r) => {
        const state = done[r.name];
        const isOpen = open === r.name;
        return (
          <Card key={r.name} style={{ gap: 8 }}>
            <Pressable onPress={() => setOpen(isOpen ? null : r.name)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700', flex: 1 }}>{r.name}</Text>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={c.subtext} />
              </Row>
              <Text style={{ color: c.subtext, fontSize: 12 }}>⏱ {r.prepMinutes} min</Text>
            </Pressable>
            <MacroLine n={r.nutrients} />
            {isOpen && (
              <View style={{ gap: 6 }}>
                <Text style={{ color: c.text, fontWeight: '600' }}>Ingredientes</Text>
                {r.ingredients.map((i) => (
                  <Text key={i.name} style={{ color: c.subtext }}>
                    • {i.name} — {i.grams} g
                  </Text>
                ))}
                <Text style={{ color: c.text, fontWeight: '600', marginTop: 4 }}>Preparación</Text>
                {r.steps.map((s, i) => (
                  <Text key={i} style={{ color: c.subtext, lineHeight: 20 }}>
                    {i + 1}. {s}
                  </Text>
                ))}
              </View>
            )}
            <Row>
              <Button
                title={state === 'eaten' || state === 'both' ? '✓ En el diario' : 'Me la comí'}
                disabled={state === 'eaten' || state === 'both'}
                onPress={() => {
                  logCustom({ name: r.name, grams: Math.round(r.totalGrams) || 1, nutrients: r.nutrients, mealType: suggestedMeal(), day: today, source: 'recipe' });
                  mark(r.name, 'eaten');
                }}
                style={{ flex: 1 }}
              />
              <Button
                title={state === 'saved' || state === 'both' ? '✓ Guardada' : 'Guardar receta'}
                variant="secondary"
                disabled={state === 'saved' || state === 'both'}
                onPress={() => {
                  addFood({
                    name: r.name,
                    servingName: '1 porción',
                    servingGrams: Math.round(r.totalGrams) || 100,
                    perServing: r.nutrients,
                    source: 'recipe',
                    isRecipe: true,
                    isFavorite: false,
                  });
                  mark(r.name, 'saved');
                }}
                style={{ flex: 1 }}
              />
            </Row>
          </Card>
        );
      })}
    </>
  );
}

// ---------- Comparador ----------

function CompareTool() {
  const c = useColors();
  const { profile } = useAppData();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<FoodComparison | null>(null);

  const run = async () => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      setResult(await compareFoods(profile!, a, b));
    } catch (e) {
      setError(errorText(e));
    }
    setLoading(false);
  };

  const density = (n: Nutrients) => (n.calories > 0 ? (n.protein / n.calories) * 100 : 0);

  const rows: { label: string; get: (x: FoodComparison['a']) => number; fmt: (v: number) => string; better: 'high' | 'low' | null }[] = [
    { label: 'Porción', get: (x) => x.grams, fmt: (v) => `${v} g`, better: null },
    { label: 'Calorías', get: (x) => x.nutrients.calories, fmt: (v) => fmtKcal(v), better: profile?.goal === 'gainMuscle' ? null : 'low' },
    { label: 'Proteína', get: (x) => x.nutrients.protein, fmt: (v) => `${fmtG(v)} g`, better: 'high' },
    { label: 'Carbohidratos', get: (x) => x.nutrients.carbs, fmt: (v) => `${fmtG(v)} g`, better: null },
    { label: 'Grasas', get: (x) => x.nutrients.fat, fmt: (v) => `${fmtG(v)} g`, better: null },
    { label: 'Fibra', get: (x) => x.fiber, fmt: (v) => `${fmtG(v)} g`, better: 'high' },
    { label: 'Azúcar', get: (x) => x.sugar, fmt: (v) => `${fmtG(v)} g`, better: 'low' },
    { label: 'Proteína / 100 kcal', get: (x) => density(x.nutrients), fmt: (v) => `${fmtG(v)} g`, better: 'high' },
    { label: 'Calidad (1–10)', get: (x) => x.qualityScore, fmt: (v) => `${v}`, better: 'high' },
  ];

  return (
    <>
      <Card>
        <Input value={a} onChangeText={setA} placeholder="Alimento A (ej. yogurt griego natural)" />
        <Input value={b} onChangeText={setB} placeholder="Alimento B (ej. yogurt de fresa azucarado)" />
        <Button title="Comparar" onPress={run} disabled={loading || a.trim().length < 2 || b.trim().length < 2} />
      </Card>
      {loading && <Loading text="Comparando…" />}
      {error ? <Text style={{ color: c.danger, textAlign: 'center' }}>{error}</Text> : null}

      {result && (
        <>
          <Card style={{ gap: 0 }}>
            <Row style={{ paddingBottom: 8 }}>
              <Text style={{ flex: 1.2 }} />
              {(['a', 'b'] as const).map((k) => (
                <Text
                  key={k}
                  style={{ flex: 1, color: result.winner === k ? c.accent : c.text, fontWeight: '700', textAlign: 'center' }}
                  numberOfLines={2}
                >
                  {result.winner === k ? '🏆 ' : ''}
                  {result[k].name}
                </Text>
              ))}
            </Row>
            {rows.map((row) => {
              const va = row.get(result.a);
              const vb = row.get(result.b);
              const best = row.better === 'high' ? (va > vb ? 'a' : vb > va ? 'b' : null) : row.better === 'low' ? (va < vb ? 'a' : vb < va ? 'b' : null) : null;
              return (
                <Row key={row.label} style={{ paddingVertical: 7, borderTopWidth: 1, borderTopColor: c.border }}>
                  <Text style={{ flex: 1.2, color: c.subtext, fontSize: 13 }}>{row.label}</Text>
                  <Text style={{ flex: 1, textAlign: 'center', color: best === 'a' ? c.accent : c.text, fontWeight: best === 'a' ? '700' : '400' }}>{row.fmt(va)}</Text>
                  <Text style={{ flex: 1, textAlign: 'center', color: best === 'b' ? c.accent : c.text, fontWeight: best === 'b' ? '700' : '400' }}>{row.fmt(vb)}</Text>
                </Row>
              );
            })}
          </Card>
          <Card>
            <Text style={{ color: c.text, lineHeight: 21 }}>{result.verdict}</Text>
          </Card>
          {(['a', 'b'] as const).map((k) => (
            <Card key={k} style={{ gap: 4 }}>
              <Text style={{ color: c.text, fontWeight: '700' }}>{result[k].name}</Text>
              {result[k].pros.map((p) => (
                <Text key={p} style={{ color: c.accent, fontSize: 13 }}>+ {p}</Text>
              ))}
              {result[k].cons.map((p) => (
                <Text key={p} style={{ color: c.danger, fontSize: 13 }}>− {p}</Text>
              ))}
            </Card>
          ))}
        </>
      )}
    </>
  );
}
