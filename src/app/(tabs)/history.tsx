import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { ProductPhoto } from '@/components/ProductPhoto';
import { Card, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

export default function HistoryScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { purchases, trips, loading, error } = useShop();
  const [expanded, setExpanded] = useState<string[]>([]);

  function toggle(id: string) {
    setExpanded((current) => current.includes(id)
      ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <Screen>
      <Text style={ui.title}>History</Text>
      <Text style={ui.subtitle}>Completed shopping trips · {purchases.length}</Text>
      {loading && <Text style={ui.subtitle}>Loading your purchases…</Text>}
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      {purchases.length === 0 && !loading && !error ? (
        <Card>
          <SectionTitle>No purchases yet</SectionTitle>
          <Text style={ui.subtitle}>Your completed shopping trips will appear here.</Text>
        </Card>
      ) : purchases.map((purchase) => {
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
                <Text style={ui.label}>
                  {trips.find((trip) => trip.id === purchase.tripId)?.label
                    ? trips.find((trip) => trip.id === purchase.tripId)?.label + ' · ' : ''}
                  {purchase.items.length} products
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={styles.total}>{formatPhp(purchase.totalMinor)}</Text>
                <AppIcon name={isExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </View>
            </Pressable>
            {isExpanded && (
              <View style={[styles.itemList, { borderTopColor: colors.border }]}>
                {purchase.items.map((item) => (
                  <View style={[styles.item, { borderBottomColor: colors.border }]} key={item.id}>
                    <ProductPhoto imagePath={item.imagePath} localUri={item.localUri}
                      label={item.name} size={45} />
                    <View style={styles.itemDetails}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <View style={styles.itemMeta}>
                        <Text style={styles.itemQuantity}>
                          Qty {item.quantity} · {formatPhp(item.unitPriceMinor)} each
                        </Text>
                        <Text style={styles.itemTotal}>
                          {formatPhp(item.quantity * item.unitPriceMinor)}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card>
        );
      })}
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
  item: { minHeight: 60, flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8 },
  itemDetails: { flex: 1, minWidth: 0, gap: 4 },
  itemName: { color: colors.ink, fontSize: 13, fontWeight: '700', lineHeight: 19 },
  // Keep the amount below its potentially multi-line product name, matching
  // the Insights purchase sheet. Narrow screens may wrap the meta row.
  itemMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    flexWrap: 'wrap', columnGap: 10, rowGap: 3 },
  itemQuantity: { color: colors.muted, fontSize: 12, lineHeight: 18, flexShrink: 1 },
  itemTotal: { color: colors.primaryDeep, fontSize: 13, fontWeight: '900',
    lineHeight: 20, textAlign: 'right' },
});
