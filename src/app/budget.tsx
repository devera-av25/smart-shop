import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, Text, TextInput, View } from 'react-native';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, parsePhpToMinor } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';

export default function BudgetScreen() {
  const ui = useUI();
  const { budgetMinor, setBudgetMinor } = useShop();
  const [amount, setAmount] = useState((budgetMinor / 100).toFixed(2));

  function save() {
    const parsed = parsePhpToMinor(amount);
    if (parsed === null || parsed <= 0) {
      Alert.alert('Invalid budget', 'Enter a budget greater than zero, with up to two decimal places.');
      return;
    }
    setBudgetMinor(parsed);
    router.back();
  }

  return (
    <Screen>
      <Text style={ui.kicker}>YOUR BUDGET</Text>
      <Text style={ui.title}>Set spending limit</Text>
      <Text style={ui.subtitle}>This demonstration uses one overall budget for all checkouts during this app session.</Text>
      <Card>
        <SectionTitle>Overall budget</SectionTitle>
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
        <PrimaryButton label="Save budget" onPress={save} />
        <PrimaryButton label="Cancel" secondary onPress={() => router.back()} />
      </Card>
    </Screen>
  );
}
