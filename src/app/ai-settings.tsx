// Configurar la API key de Claude. Se guarda cifrada en el Keychain del iPhone.

import React, { useEffect, useState } from 'react';
import { Linking, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Label, Screen } from '@/components/ui';
import { clearApiKey, getApiKey, maskKey, setApiKey } from '@/services/aiKeyStore';
import { AI_MODEL } from '@/services/aiFoodParser';
import { useColors } from '@/theme/colors';

export default function AISettings() {
  const c = useColors();
  const [saved, setSaved] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getApiKey().then((k) => {
      setSaved(k);
      setLoaded(true);
    });
  }, []);

  const looksValid = draft.trim().startsWith('sk-ant-') && draft.trim().length > 30;

  const save = async () => {
    await setApiKey(draft);
    setSaved(draft.trim());
    setDraft('');
    router.back();
  };

  const remove = async () => {
    await clearApiKey();
    setSaved(null);
  };

  if (!loaded) return <Screen>{null}</Screen>;

  return (
    <Screen>
      <Card>
        <Label>Estado</Label>
        <Text style={{ color: saved ? c.accent : c.subtext, fontSize: 16, fontWeight: '600' }}>
          {saved ? `Conectada (${maskKey(saved)})` : 'Sin conectar'}
        </Text>
        <Text style={{ color: c.subtext, fontSize: 13 }}>Modelo: Claude Opus 5.5 ({AI_MODEL})</Text>
      </Card>

      <Card>
        <Label>{saved ? 'Reemplazar clave' : 'Pega tu API key'}</Label>
        <View style={{ backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12 }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="sk-ant-..."
            placeholderTextColor={c.subtext}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            style={{ color: c.text, fontSize: 16, paddingVertical: 12 }}
          />
        </View>
        {draft.length > 0 && !looksValid && (
          <Text style={{ color: c.carbs, fontSize: 13 }}>Las claves de Claude empiezan con "sk-ant-".</Text>
        )}
        <Button title="Guardar clave" onPress={save} disabled={!looksValid} />
        {saved && <Button title="Borrar clave" variant="danger" onPress={remove} />}
      </Card>

      <Card>
        <Label>Cómo conseguirla</Label>
        <Text style={{ color: c.text, fontSize: 14, lineHeight: 20 }}>
          1. Entra a la consola de Claude y crea una cuenta.{'\n'}
          2. Agrega saldo en Billing (con $5 te dura bastante).{'\n'}
          3. Ve a API Keys → Create Key, cópiala y pégala aquí.
        </Text>
        <Button
          title="Abrir console.anthropic.com"
          variant="secondary"
          onPress={() => Linking.openURL('https://console.anthropic.com/settings/keys')}
        />
        <Text style={{ color: c.subtext, fontSize: 12 }}>
          La clave se guarda cifrada solo en este teléfono. Cada análisis cuesta unos centavos de tu saldo.
        </Text>
      </Card>
    </Screen>
  );
}
