import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, parsePhpToMinor } from '@/features/shopping/calculations';
import { fetchTripPage, type Cursor, type TripSummary } from '@/features/shopping/shopping-queries';
import { useShop } from '@/features/shopping/ShopContext';
import { useAuth } from '@/features/auth/AuthContext';
import { useAppTheme } from '@/theme-provider';

const PAGE_SIZE = 15;

export default function TripsScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const { session } = useAuth();
  const { trips, activeTrip, purchases, createTrip, selectTrip, finishTrip, busy, loading, cloudMode } = useShop();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'completed'>('all');
  const [results, setResults] = useState<TripSummary[]>([]);
  const [next, setNext] = useState<Cursor | null>(null);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [listBusy, setListBusy] = useState(false);
  const runId = useRef(0);
  const userId = session?.user.id ?? null;
  const ownsResults = !cloudMode || (userId !== null && loadedUserId === userId);
  const visibleResults = ownsResults ? results : [];
  const visibleNext = ownsResults ? next : null;

  useFocusEffect(useCallback(() => {
    let current = true;
    const request = ++runId.current;
    setListBusy(true);
    setError(null);
    if (!cloudMode) {
      const values = trips.filter((t) => (status === 'all' || t.status === status) &&
        (!search || (t.name || '').toLowerCase().includes(search.toLowerCase())));
      setLoadedUserId(userId);
      setResults(values.map((t) => ({
        ...t, spentMinor: purchases.filter((p) => p.tripId === t.id)
          .reduce((sum, p) => sum + p.totalMinor, 0),
        checkoutCount: purchases.filter((p) => p.tripId === t.id).length,
      })));
      setNext(null);
      setListBusy(false);
    } else if (userId) {
      void fetchTripPage(search, status, null, PAGE_SIZE).then((page) => {
        if (!current || request !== runId.current) return;
        setResults(page.trips);
        setNext(page.next);
        setLoadedUserId(userId);
      }).catch((problem) => {
        if (current && request === runId.current) {
          setError(problem instanceof Error ? problem.message : 'Could not load trips');
        }
      }).finally(() => {
        if (current && request === runId.current) setListBusy(false);
      });
    } else {
      setResults([]);
      setNext(null);
      setLoadedUserId(null);
      setListBusy(false);
    }
    return () => { current = false; runId.current++; };
  }, [cloudMode, userId, activeTrip?.id, search, status, trips, purchases]));

  async function more() {
    if (!visibleNext || listBusy || !cloudMode || !ownsResults) return;
    const current = runId.current;
    setListBusy(true);
    try {
      const page = await fetchTripPage(search, status, visibleNext, PAGE_SIZE);
      if (current !== runId.current) return;
      setResults((old) => [...old, ...page.trips]);
      setNext(page.next);
    } catch (problem) {
      if (current === runId.current) setError(problem instanceof Error ? problem.message : 'Could not load more trips');
    } finally {
      if (current === runId.current) setListBusy(false);
    }
  }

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
      <Text style={ui.subtitle}>Each trip has its own budget. Keep shopping across multiple stores and checkouts.</Text>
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
          <Text style={ui.subtitle}>Finish this trip? Confirmed checkouts remain in History. Unpurchased cart items will stay unspent.</Text>
          <PrimaryButton label="Yes, finish trip" disabled={busy} onPress={() => { void finish(); }} />
          <PrimaryButton label="Keep shopping" secondary onPress={() => setConfirmFinish(false)} />
        </> : <PrimaryButton label="Finish this trip" secondary disabled={busy} onPress={() => setConfirmFinish(true)} />}
      </Card>}
      <SectionTitle>Find a saved trip</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput accessibilityLabel="Search trips by name" value={query} onChangeText={setQuery}
          onSubmitEditing={() => setSearch(query.trim())} returnKeyType="search"
          placeholder="Search trip or occasion" placeholderTextColor={colors.muted}
          style={[ui.input, { flex: 1 }]} />
        <Pressable accessibilityRole="button" onPress={() => setSearch(query.trim())}
          style={{ justifyContent: 'center', paddingHorizontal: 14, backgroundColor: colors.surfaceMuted, borderRadius: 13 }}>
          <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>Search</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['all', 'active', 'completed'] as const).map((choice) => (
          <Pressable key={choice} accessibilityRole="button" accessibilityState={{ selected: status === choice }}
            onPress={() => setStatus(choice)}
            style={{ padding: 10, borderRadius: 12, backgroundColor: status === choice ? colors.primary : colors.surface }}>
            <Text style={{ color: status === choice ? colors.onPrimary : colors.ink, fontWeight: '700' }}>
              {choice === 'all' ? 'All' : choice === 'active' ? 'Ongoing' : 'Finished'}
            </Text>
          </Pressable>
        ))}
      </View>
      {listBusy && visibleResults.length === 0 && <Text style={ui.subtitle}>Loading saved trips…</Text>}
      {!listBusy && results.length === 0 && <Card><Text style={ui.subtitle}>No matching trips. Try another search or start a new budget.</Text></Card>}
      {visibleResults.map((trip) => {
        const selected = activeTrip?.id === trip.id;
        return <Card key={trip.id}>
          <View style={ui.row}>
            <Text style={{ color: colors.ink, fontWeight: '800', flex: 1 }} numberOfLines={1}>{trip.name || 'Unnamed shopping trip'}</Text>
            <Text style={ui.label}>{trip.status === 'active' ? (selected ? 'CURRENT' : 'ONGOING') : 'FINISHED'}</Text>
          </View>
          <Text style={ui.label}>{new Date(trip.createdAt).toLocaleDateString('en-PH')} · Budget {formatPhp(trip.budgetMinor)}</Text>
          <Text style={{ color: trip.spentMinor > trip.budgetMinor ? colors.danger : colors.ink, fontWeight: '700' }}>
            Actual {formatPhp(trip.spentMinor)} · {trip.spentMinor > trip.budgetMinor
              ? 'Over by ' + formatPhp(trip.spentMinor - trip.budgetMinor)
              : 'Remaining ' + formatPhp(trip.budgetMinor - trip.spentMinor)}
          </Text>
          {trip.status === 'active' && !selected && <PrimaryButton label="Continue this trip" secondary disabled={busy || loading}
            onPress={() => { void choose(trip.id); }} />}
        </Card>;
      })}
      {visibleNext && <PrimaryButton label={listBusy ? 'Loading…' : 'Load more trips'} secondary disabled={listBusy}
        onPress={() => { void more(); }} />}
    </Screen>
  );
}
