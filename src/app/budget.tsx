import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, parsePhpToMinor } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';

export default function BudgetScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const { currentTrip, updateTripPlan, budgetMinor, busy, loading } = useShop();
  const [label, setLabel] = useState(currentTrip?.label ?? '');
  const [amount, setAmount] = useState(budgetMinor > 0 ? (budgetMinor / 100).toFixed(2) : '');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLabel(currentTrip?.label ?? '');
    setAmount(currentTrip?.budgetMinor ? (currentTrip.budgetMinor / 100).toFixed(2) : '');
  }, [currentTrip?.id]);

  async function save() {
    const parsed = amount.trim() ? parsePhpToMinor(amount) : null;
    if (amount.trim() && (parsed === null || parsed <= 0)) {
      setFeedback('Enter a positive amount or leave it blank for no limit.');
      return;
    }
    if (label.trim().length > 80) { setFeedback('Keep the trip name under 80 characters.'); return; }
    setFeedback(null);
    try {
      await updateTripPlan(label.trim() || null, parsed);
      router.back();
    } catch {
      setFeedback('Could not update this trip. Check your connection and try again.');
    }
  }

  return (
    <Screen>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()}
        style={styles.back}>
        <AppIcon name="arrow-left" color={colors.primaryDeep} size={20} />
        <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>Back</Text>
      </Pressable>
      <Text style={ui.kicker}>CURRENT SHOPPING TRIP</Text>
      <Text style={ui.title}>Your spending plan</Text>
      <Text style={ui.subtitle}>Change the budget anytime. Your purchases stay with this trip.</Text>
      <Card>
        <SectionTitle>Trip details</SectionTitle>
        <Text style={ui.label}>Name (optional)</Text>
        <TextInput accessibilityLabel="Trip name" value={label}
          onChangeText={(value) => { setLabel(value); setFeedback(null); }}
          maxLength={80} placeholder="e.g. Sunday groceries" placeholderTextColor={colors.placeholder}
          style={ui.input} />
        <Text style={ui.label}>Trip budget (₱)</Text>
        <TextInput accessibilityLabel="Trip budget in pesos" value={amount}
          onChangeText={(value) => { setAmount(value); setFeedback(null); }}
          keyboardType="decimal-pad" placeholder="No limit" placeholderTextColor={colors.placeholder}
          style={ui.input} />
        <View style={styles.currentRow}>
          <Text style={ui.label}>Current limit</Text>
          <Text style={[styles.amount, { color: colors.ink }]}>
            {budgetMinor > 0 ? formatPhp(budgetMinor) : 'No limit'}
          </Text>
        </View>
        {feedback && <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13 }}>
          {feedback}
        </Text>}
        <PrimaryButton label={busy ? 'Saving…' : 'Save trip plan'}
          disabled={busy || loading} onPress={() => { void save(); }} />
      </Card>
      <Pressable accessibilityRole="button" accessibilityLabel="Start another shopping trip"
        onPress={() => router.push('/new-trip')} style={[styles.newTrip, { borderColor: colors.border }]}>
        <AppIcon name="plus-circle" color={colors.primaryDeep} size={22} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.newTitle, { color: colors.ink }]}>Start a new trip</Text>
          <Text style={ui.label}>Separate budget and spending · Keep your history</Text>
        </View>
        <AppIcon name="chevron-right" color={colors.muted} size={18} />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 8 },
  currentRow: { minHeight: 42, flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', gap: 10 },
  amount: { fontSize: 17, fontWeight: '900' },
  newTrip: { minHeight: 75, flexDirection: 'row', alignItems: 'center', padding: 13, gap: 11,
    borderWidth: 1, borderRadius: 16 },
  newTitle: { fontSize: 15, fontWeight: '900' },
});
