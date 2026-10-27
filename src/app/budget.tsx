import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, Text, TextInput, View } from 'react-native';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, parsePhpToMinor } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';

export default function BudgetScreen() {
  const ui = useUI();
  const { budgetMinor, setBudgetMinor, cloudMode, busy, loading } = useShop();
  const [amount, setAmount] = useState((budgetMinor / 100).toFixed(2));

  async function save() {
    const parsed = parsePhpToMinor(amount);
    if (parsed === null || parsed <= 0) {
      Alert.alert('Invalid budget', 'Enter a budget greater than zero, with up to two decimal places.');
      return;
    }
    try {
      await setBudgetMinor(parsed);
      router.back();
    } catch (problem) {
      Alert.alert('Could not save budget', problem instanceof Error ? problem.message : 'Please retry.');
    }
  }

  return (
    <Screen>
      <Text style={ui.kicker}>YOUR BUDGET</Text>
      <Text style={ui.title}>Set spending limit</Text>
      <Text style={ui.subtitle}>This version uses one overall budget. Custom spending periods will follow.</Text>
      <Card>
        <SectionTitle>Overall budget</SectionTitle>
        {cloudMode && <Text style={ui.subtitle}>Changes are saved to your Supabase account.</Text>}
        <Text style={ui.label}>Budget amount (₱)</Text>
        <TextInput
          accessibilityLabel="Budget amount in Philippine pesos"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          style={ui.input}
          placeholder="2000.00"
        />
        <View style={ui.row}>
          <Text style={ui.label}>Current limit</Text>
          <Text style={ui.value}>{formatPhp(budgetMinor)}</Text>
        </View>
        <PrimaryButton label={busy ? 'Saving…' : 'Save budget'} disabled={busy || loading}
          onPress={() => { void save(); }} />
        <PrimaryButton label="Cancel" secondary onPress={() => router.back()} />
      </Card>
    </Screen>
  );
}
