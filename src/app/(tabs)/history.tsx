import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { LoadingPlaceholder, InlineLoader } from '@/components/LoadingStates';
import { SwipeTripPage } from '@/components/SwipeTripPage';
import { ProductPhoto } from '@/components/ProductPhoto';
import { Card, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp } from '@/features/shopping/calculations';
import { useReceiptPager } from '@/features/shopping/useReceiptPager';
import { useShop } from '@/features/shopping/ShopContext';
import { useAuth } from '@/features/auth/AuthContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

export default function HistoryScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { session } = useAuth();
  const { purchases, trips, cloudMode } = useShop();
  const [focused, setFocused] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const userId = session?.user.id ?? null;

  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));

  const pager = useReceiptPager({
    enabled: focused, userId, cloudMode, purchases, trips,
  });
  const visibleReceipts = pager.items;

  function navigate(next: boolean) {
    if (pager.loading) return;
    setExpanded([]);
    if (next) pager.nextPage();
    else pager.previousPage();
  }

  function toggle(id: string) {
    setExpanded((current) => current.includes(id)
      ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <Screen>
      <Text style={ui.title}>History</Text>
      <Text style={ui.subtitle}>Confirmed checkouts · Most recent first · Five per page</Text>
      {(!focused || (focused && !pager.ready && !pager.error && (!cloudMode || userId !== null))) &&
        <LoadingPlaceholder variant="rows" rows={3} />}
      {pager.error && <>
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>{pager.error}</Text>
        <Pressable accessibilityRole="button" disabled={pager.loading} onPress={pager.retry}
          style={{ paddingVertical: 8, alignSelf: 'flex-start' }}>
          <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>Try again</Text>
        </Pressable>
      </>}
      {pager.ready && visibleReceipts.length === 0 && !pager.loading && !pager.error ? (
        <Card>
          <SectionTitle>No purchases yet</SectionTitle>
          <Text style={ui.subtitle}>Your completed checkouts will appear here.</Text>
        </Card>
      ) : (visibleReceipts.length > 0 || pager.hasPrevious) ? (
        <SwipeTripPage page={pager.page} hasPrevious={pager.hasPrevious} hasNext={pager.hasNext}
          loading={pager.loading} onPrevious={() => navigate(false)} onNext={() => navigate(true)}
          itemLabel="checkouts">
          {visibleReceipts.map((purchase) => {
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
        </SwipeTripPage>
      ) : null}
      {pager.loading && visibleReceipts.length > 0 &&
        <InlineLoader label="Changing history page" />}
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
