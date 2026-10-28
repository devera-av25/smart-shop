import { StyleSheet, Text, View } from 'react-native';
import { Card, ProgressBar, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, percentageUsed } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

export default function InsightsScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { purchases, spentMinor, budgetMinor, estimatedMinor, activeTrip, trips, cloudMode, loading, error } = useShop();
  const spendingByCategory = new Map<string, number>();
  for (const purchase of purchases.filter((p) => p.tripId === activeTrip?.id)) {
    for (const item of purchase.items) {
      spendingByCategory.set(item.category,
        (spendingByCategory.get(item.category) ?? 0) + item.quantity * item.unitPriceMinor);
    }
  }
  const categories = [...spendingByCategory.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <Screen>
      <Text style={ui.kicker}>SPENDING OVERVIEW</Text>
      <Text style={ui.title}>Insights</Text>
      <Text style={ui.subtitle}>{activeTrip ? activeTrip.name || 'Current unnamed trip' : 'No active trip'} · Actual purchases are separate from planned spending.</Text>
      {loading && <Text style={ui.subtitle}>Loading spending insights…</Text>}
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      <Card>
        <Text style={ui.label}>Actual spending for this trip</Text>
        <Text style={styles.bigNumber}>{formatPhp(spentMinor)}</Text>
        <ProgressBar fraction={percentageUsed(spentMinor, budgetMinor) / 100} danger={spentMinor > budgetMinor && budgetMinor > 0} />
        <Text style={ui.label}>Planned cart: {formatPhp(estimatedMinor)} · Potential total: {formatPhp(spentMinor + estimatedMinor)}</Text>
        {budgetMinor > 0 && spentMinor + estimatedMinor > budgetMinor && <Text style={{ color: colors.danger, fontWeight: '800' }}>Potential overrun: {formatPhp(spentMinor + estimatedMinor - budgetMinor)} (checkout still allowed)</Text>}
        <View style={ui.row}>
          <Text style={ui.label}>Trip budget used</Text>
          <Text style={styles.bold}>{Math.round(percentageUsed(spentMinor, budgetMinor))}%</Text>
        </View>
      </Card>
      <SectionTitle>Budget comparisons by trip</SectionTitle>
      {trips.map((trip) => { const spent = purchases.filter((p) => p.tripId === trip.id).reduce((sum, p) => sum + p.totalMinor, 0); return <Card key={trip.id}>
        <View style={ui.row}><Text style={styles.bold}>{trip.name || 'Unnamed trip'}</Text><Text style={ui.label}>{trip.status}</Text></View>
        <Text style={ui.label}>Budget {formatPhp(trip.budgetMinor)} · Actual {formatPhp(spent)}</Text>
        {spent > trip.budgetMinor && <Text style={{ color: colors.danger, fontWeight: '800' }}>Over budget by {formatPhp(spent - trip.budgetMinor)}</Text>}
      </Card>; })}
      <SectionTitle>Current trip · by category</SectionTitle>
      {categories.length === 0 ? (
        <Card><Text style={ui.subtitle}>No spending recorded yet. Complete a purchase to see a category breakdown.</Text></Card>
      ) : categories.map(([category, amount]) => (
        <Card key={category}>
          <View style={ui.row}>
            <Text style={styles.bold}>{category}</Text>
            <Text style={styles.bold}>{formatPhp(amount)}</Text>
          </View>
          <ProgressBar fraction={spentMinor ? amount / spentMinor : 0} />
        </Card>
      ))}
      <Text style={styles.note}>Actuals include only confirmed checkouts. Cart estimates are not recorded as purchases.</Text>
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  bigNumber: { color: colors.ink, fontWeight: '900', fontSize: 32 },
  bold: { color: colors.ink, fontWeight: '800', fontSize: 14 },
  note: { color: colors.muted, textAlign: 'center', fontSize: 12, lineHeight: 19 },
});
