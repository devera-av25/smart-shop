import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, parsePhpToMinor } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';

export default function TripsScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const { trips, activeTrip, purchases, createTrip, selectTrip, finishTrip, busy, loading } = useShop();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);

  async function create() {
    const minor = parsePhpToMinor(amount);
    if (!minor || minor > 999999999999) { setError('Enter a positive budget amount.'); return; }
    setError(null);
    try {
      await createTrip(name.trim() || null, minor);
      setName(''); setAmount('');
      router.back();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create trip.'); }
  }

  async function choose(id: string) {
    setError(null);
    try { await selectTrip(id); router.back(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to select trip.'); }
  }

  async function finish() {
    if (!activeTrip) return;
    setError(null);
    try { await finishTrip(activeTrip.id); setConfirmFinish(false); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to finish trip.'); }
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ color: colors.primary, fontWeight: '800' }}>← Back</Text>
      </Pressable>
      <Text style={ui.title}>Shopping trips</Text>
      <Text style={ui.subtitle}>Each trip has its own budget. A trip can include several stores and checkouts. Name or occasion is optional.</Text>
      {error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text>}
      <Card>
        <SectionTitle>Start a new budget</SectionTitle>
        <Text style={ui.label}>Name or occasion (optional)</Text>
        <TextInput style={ui.input} value={name} maxLength={80} onChangeText={setName}
          placeholder="e.g. Sunday errands" placeholderTextColor={colors.muted} accessibilityLabel="Optional trip name" />
        <Text style={ui.label}>Budget (₱)</Text>
        <TextInput style={ui.input} keyboardType="decimal-pad" value={amount} onChangeText={setAmount}
          placeholder="2000.00" placeholderTextColor={colors.muted} accessibilityLabel="New trip budget in pesos" />
        <PrimaryButton label={busy ? 'Creating…' : 'Start trip'} disabled={busy || loading} onPress={() => { void create(); }} />
      </Card>
      {activeTrip && <Card>
        <SectionTitle>Current trip</SectionTitle>
        <Text style={[ui.value, { fontSize: 18 }]}>{activeTrip.name || 'Unnamed shopping trip'}</Text>
        <Text style={ui.label}>Budget: {formatPhp(activeTrip.budgetMinor)}</Text>
        <PrimaryButton secondary label="Edit current budget" onPress={() => router.push('/budget')} />
        {confirmFinish ? <>
          <Text style={ui.subtitle}>Finish this trip? All confirmed checkouts remain in History. Any unpurchased cart items will stay unspent and will no longer appear in your active cart.</Text>
          <PrimaryButton label="Yes, finish trip" disabled={busy} onPress={() => { void finish(); }} />
          <PrimaryButton label="Keep shopping" secondary onPress={() => setConfirmFinish(false)} />
        </> : <PrimaryButton label="Finish this trip" secondary disabled={busy} onPress={() => setConfirmFinish(true)} />}
      </Card>}
      <SectionTitle>Saved trips</SectionTitle>
      {trips.length === 0 && <Card><Text style={ui.subtitle}>Create a budget to begin tracking your shopping.</Text></Card>}
      {trips.map((trip) => {
        const spent = purchases.filter((p) => p.tripId === trip.id).reduce((sum, p) => sum + p.totalMinor, 0);
        const selected = activeTrip?.id === trip.id;
        return <Card key={trip.id}>
          <View style={ui.row}>
            <Text style={{ color: colors.ink, fontWeight: '800', flex: 1 }}>{trip.name || 'Unnamed shopping trip'}</Text>
            <Text style={ui.label}>{trip.status === 'active' ? (selected ? 'CURRENT' : 'ONGOING') : 'FINISHED'}</Text>
          </View>
          <Text style={ui.label}>{new Date(trip.createdAt).toLocaleDateString('en-PH')} · Budget {formatPhp(trip.budgetMinor)}</Text>
          <Text style={{ color: spent > trip.budgetMinor ? colors.danger : colors.ink, fontWeight: '700' }}>
            Actual {formatPhp(spent)} · {spent > trip.budgetMinor ? 'Over by ' + formatPhp(spent - trip.budgetMinor) : 'Remaining ' + formatPhp(trip.budgetMinor - spent)}
          </Text>
          {trip.status === 'active' && !selected && <PrimaryButton label="Continue this trip" secondary disabled={busy || loading}
            onPress={() => { void choose(trip.id); }} />}
        </Card>;
      })}
    </Screen>
  );
}
