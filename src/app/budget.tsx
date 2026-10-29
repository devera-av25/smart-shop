import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, parsePhpToMinor } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';

export default function BudgetScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const { budgetMinor, activeTrip, editTrip, busy, loading } = useShop();
  const [name, setName] = useState(activeTrip?.name ?? '');
  const [amount, setAmount] = useState((budgetMinor / 100).toFixed(2));
  const [validationError, setValidationError] = useState<string | null>(null);

  async function save() {
    const parsed = parsePhpToMinor(amount);
    if (parsed === null || parsed <= 0) {
      setValidationError('Enter a positive amount with up to two decimals.');
      return;
    }
    setValidationError(null);
    try {
      if (!activeTrip) throw new Error('No active trip');
      await editTrip(activeTrip.id, name.trim() || null, parsed);
      router.back();
    } catch (problem) {
      setValidationError('Could not save your budget. Check your connection and try again.');
    }
  }

  return (
    <Screen>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()}
        style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <AppIcon name="arrow-left" color={colors.primaryDeep} size={20} />
        <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>Back</Text>
      </Pressable>
      <Text style={ui.title}>Spending limit</Text>
      <Text style={ui.subtitle}>Choose a limit that works for your shopping.</Text>
      <Card>
        <SectionTitle>{activeTrip?.name || 'Current trip'} budget</SectionTitle>
        <Text style={ui.label}>Trip or occasion (optional)</Text>
        <TextInput style={ui.input} value={name} maxLength={80} onChangeText={setName} placeholder="Unnamed trip" placeholderTextColor={colors.muted} />
        <Text style={ui.label}>Budget amount (₱)</Text>
        <TextInput
          accessibilityLabel="Budget amount in Philippine pesos"
          value={amount}
          onChangeText={(value) => { setAmount(value); setValidationError(null); }}
          keyboardType="decimal-pad"
          style={ui.input}
          placeholder="2000.00"
        />
        <View style={ui.row}>
          <Text style={ui.label}>Current limit</Text>
          <Text style={ui.value}>{formatPhp(budgetMinor)}</Text>
        </View>
        {validationError && <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13 }}>{validationError}</Text>}
        <PrimaryButton label={busy ? 'Saving…' : 'Save budget'} disabled={busy || loading || !activeTrip}
          onPress={() => { void save(); }} />
        <PrimaryButton label="Cancel" secondary onPress={() => router.back()} />
      </Card>
    </Screen>
  );
}
