import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, parsePhpToMinor } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';

export default function NewTripScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const { currentTrip, tripSpentMinor, estimatedMinor, cart, startNewTrip, busy, loading } = useShop();
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [creating, setCreating] = useState(false);

  function review() {
    const parsed = amount.trim() ? parsePhpToMinor(amount) : null;
    if (amount.trim() && (parsed === null || parsed <= 0)) {
      setMessage('Enter a positive amount or leave blank to shop without a limit.');
      return;
    }
    if (cart.length) {
      setMessage('Checkout or remove current cart items first. Nothing will be discarded.');
      return;
    }
    if (label.trim().length > 80) {
      setMessage('Keep the trip name under 80 characters.');
      return;
    }
    setMessage(null);
    setConfirm(true);
  }

  async function create() {
    if (creating || busy) return;
    setCreating(true);
    setConfirm(false);
    const parsed = amount.trim() ? parsePhpToMinor(amount) : null;
    try {
      await startNewTrip(label.trim() || null, parsed);
      router.replace('/');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not start this trip. Try again.');
    } finally {
      setCreating(false);
    }
  }
  return (
    <Screen>
      <Pressable accessibilityRole="button" accessibilityLabel="Back"
        style={styles.back} onPress={() => router.back()}>
        <AppIcon name="arrow-left" color={colors.primaryDeep} size={20} />
        <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>Back</Text>
      </Pressable>
      <Text style={ui.kicker}>FRESH START</Text>
      <Text style={ui.title}>New shopping trip</Text>
      <Text style={ui.subtitle}>
        Give your next occasion its own budget. Previous purchases will stay in History and Insights.
      </Text>
      <Card>
        <SectionTitle>Plan your trip</SectionTitle>
        <Text style={ui.label}>Trip name (optional)</Text>
        <TextInput accessibilityLabel="New shopping trip name" value={label}
          onChangeText={(text) => { setLabel(text); setMessage(null); }} maxLength={80}
          style={ui.input} placeholder="Sunday groceries, Wednesday essentials…"
          placeholderTextColor={colors.placeholder}/>
        <Text style={ui.label}>Spending limit (₱, optional)</Text>
        <TextInput accessibilityLabel="New trip spending limit" value={amount}
          onChangeText={(text) => { setAmount(text); setMessage(null); }}
          keyboardType="decimal-pad" style={ui.input}
          placeholder="e.g. 1500.00" placeholderTextColor={colors.placeholder}/>
        <Text style={ui.label}>Multiple stores? No problem. Keep adding purchases to this trip.</Text>
      </Card>
      {currentTrip && (
        <View style={[styles.previous, { borderColor: colors.border }]}>
          <AppIcon name="receipt-text" color={colors.primaryDeep} size={20}/>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.heading, { color: colors.ink }]}>Current trip will be closed</Text>
            <Text style={ui.label}>
              {currentTrip.label || 'Shopping trip'} · {formatPhp(tripSpentMinor)} spent
            </Text>
            <Text style={ui.label}>Its receipts and budget history will remain saved.</Text>
          </View>
        </View>
      )}
      {cart.length > 0 && <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 13 }}>
        {cart.length} product(s) still in your cart ({formatPhp(estimatedMinor)}).
        Checkout or remove them before starting a new trip.
      </Text>}
      {message && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{message}</Text>}
      {confirm ? (
        <Card>
          <Text style={[styles.heading, { color: colors.ink }]}>Start a fresh trip?</Text>
          <Text style={ui.subtitle}>
            {label.trim() || 'New shopping trip'} · {amount.trim() ? '₱' + amount.trim() : 'No limit'}.
            Your current trip and its purchases stay in History.
          </Text>
          <PrimaryButton label={creating ? 'Starting…' : 'Start new trip'}
            disabled={busy || creating || loading || cart.length > 0}
            onPress={() => { void create(); }} />
          <PrimaryButton secondary label="Keep editing" disabled={creating} onPress={() => setConfirm(false)} />
        </Card>
      ) : (
        <PrimaryButton label="Continue" disabled={busy || creating || loading || cart.length > 0}
          onPress={review} />
      )}
    </Screen>
  );
}
const styles = StyleSheet.create({
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  previous: { borderWidth: 1, borderRadius: 15, minHeight: 65, padding: 12,
    flexDirection: 'row', alignItems: 'center', gap: 12 },
  heading: { fontSize: 15, fontWeight: '900' },
});
