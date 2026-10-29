import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { LoadingPlaceholder, InlineLoader } from '@/components/LoadingStates';
import { ProductPhoto } from '@/components/ProductPhoto';
import { Card, PrimaryButton, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp } from '@/features/shopping/calculations';
import { fetchReceiptPage, type Cursor, type Receipt } from '@/features/shopping/shopping-queries';
import { useShop } from '@/features/shopping/ShopContext';
import { useAuth } from '@/features/auth/AuthContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

const PAGE_SIZE = 15;

export default function HistoryScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { session } = useAuth();
  const { purchases, cloudMode, loading } = useShop();
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [next, setNext] = useState<Cursor | null>(null);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const userId = session?.user.id ?? null;
  const visibleReceipts = !cloudMode || (userId !== null && loadedUserId === userId) ? receipts : [];
  const visibleNext = !cloudMode || loadedUserId === userId ? next : null;

  useFocusEffect(useCallback(() => {
    let current = true;
    const seq = ++requestId.current;
    setExpanded([]);
    setListLoading(true);
    setError(null);
    if (!cloudMode) {
      setLoadedUserId(userId);
      setReceipts(purchases.map((p) => ({
        id: p.id, tripId: p.tripId || '', tripName: null,
        purchasedAt: p.purchasedAt, amountMinor: p.totalMinor, matchedItems: p.items,
      })));
      setNext(null);
      setListLoading(false);
    } else if (userId) {
      void fetchReceiptPage(null, 'all', null, null, PAGE_SIZE).then((page) => {
        if (!current || requestId.current !== seq) return;
        setReceipts(page.receipts);
        setNext(page.next);
        setLoadedUserId(userId);
      }).catch((problem) => {
        if (current && requestId.current === seq) {
          setError(problem instanceof Error ? problem.message : 'Could not load history');
        }
      }).finally(() => {
        if (current && requestId.current === seq) setListLoading(false);
      });
    } else {
      setReceipts([]);
      setNext(null);
      setLoadedUserId(null);
      setListLoading(false);
    }
    return () => { current = false; requestId.current++; };
  }, [cloudMode, userId, purchases]));

  async function loadMore() {
    if (!visibleNext || listLoading || !cloudMode || loadedUserId !== userId) return;
    const seq = requestId.current;
    setListLoading(true);
    try {
      const page = await fetchReceiptPage(null, 'all', null, visibleNext, PAGE_SIZE);
      if (requestId.current !== seq) return;
      setReceipts((old) => [...old, ...page.receipts]);
      setNext(page.next);
    } catch (problem) {
      if (requestId.current === seq) setError(problem instanceof Error ? problem.message : 'Could not load older purchases');
    } finally {
      if (requestId.current === seq) setListLoading(false);
    }
  }

  function toggle(id: string) {
    setExpanded((current) => current.includes(id)
      ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <Screen>
      <Text style={ui.title}>History</Text>
      <Text style={ui.subtitle}>Confirmed checkouts · Most recent first · Load older purchases when needed</Text>
      {(loading || listLoading) && visibleReceipts.length === 0 && !error && <LoadingPlaceholder variant="rows" rows={3} />}
      {error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text>}
      {visibleReceipts.length === 0 && !listLoading && !loading && !error ? (
        <Card>
          <SectionTitle>No purchases yet</SectionTitle>
          <Text style={ui.subtitle}>Your completed checkouts will appear here.</Text>
        </Card>
      ) : visibleReceipts.map((purchase) => {
        const isExpanded = expanded.includes(purchase.id);
        return (
          <Card key={purchase.id} style={styles.purchaseCard}>
            <Pressable accessibilityRole="button" accessibilityLabel={
              (isExpanded ? 'Collapse' : 'Expand') + ' purchase from ' +
              new Date(purchase.purchasedAt).toLocaleDateString()
            } accessibilityState={{ expanded: isExpanded }} onPress={() => toggle(purchase.id)}
              style={styles.purchaseHeader}>
              <View style={[styles.receiptIcon, { backgroundColor: colors.surfaceMuted }]}>
                <AppIcon name="receipt-text" size={22} color={colors.primaryDeep} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.date}>{new Date(purchase.purchasedAt).toLocaleDateString('en-PH',
                  { year: 'numeric', month: 'short', day: 'numeric' })}</Text>
                <Text style={ui.label} numberOfLines={1}>
                  {purchase.tripName || 'Unnamed trip'} · {purchase.matchedItems.length} products
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={styles.total}>{formatPhp(purchase.amountMinor)}</Text>
                <AppIcon name={isExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </View>
            </Pressable>
            {isExpanded && (
              <View style={[styles.itemList, { borderTopColor: colors.border }]}>
                {purchase.matchedItems.map((item) => (
                  <View style={[styles.item, { borderBottomColor: colors.border }]} key={item.id}>
                    <ProductPhoto imagePath={item.imagePath} localUri={item.localUri}
                      label={item.name} size={45} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={ui.label}>Qty {item.quantity} · {formatPhp(item.unitPriceMinor)} each</Text>
                    </View>
                    <Text style={styles.itemTotal}>{formatPhp(item.quantity * item.unitPriceMinor)}</Text>
                  </View>
                ))}
              </View>
            )}
          </Card>
        );
      })}
      {visibleNext && <PrimaryButton label="Load older purchases" secondary
        disabled={listLoading} onPress={() => { void loadMore(); }} />}
      {listLoading && visibleReceipts.length > 0 && <InlineLoader label="Loading older checkouts" />}
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  purchaseCard: { padding: 12, gap: 0 },
  purchaseHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  receiptIcon: { height: 45, width: 45, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  date: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  total: { color: colors.primaryDeep, fontSize: 16, fontWeight: '900' },
  itemList: { marginTop: 12, borderTopWidth: 1, paddingTop: 7, gap: 2 },
  item: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 6 },
  itemName: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  itemTotal: { color: colors.ink, fontSize: 13, fontWeight: '800' },
});
