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
  const { purchases, spentMinor, budgetMinor, cloudMode, loading, error } = useShop();
  const spendingByCategory = new Map<string, number>();
  for (const purchase of purchases) {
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
      <Text style={ui.subtitle}>Actual spending from confirmed purchases only.</Text>
      {loading && <Text style={ui.subtitle}>Loading spending insights…</Text>}
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      <Card>
        <Text style={ui.label}>{cloudMode ? 'Total recorded spending' : 'Total spent this demo session'}</Text>
        <Text style={styles.bigNumber}>{formatPhp(spentMinor)}</Text>
        <ProgressBar fraction={percentageUsed(spentMinor, budgetMinor) / 100} danger={spentMinor > budgetMinor} />
        <View style={ui.row}>
          <Text style={ui.label}>Overall budget used</Text>
          <Text style={styles.bold}>{Math.round(percentageUsed(spentMinor, budgetMinor))}%</Text>
        </View>
      </Card>
      <SectionTitle>By category</SectionTitle>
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
      <Text style={styles.note}>{cloudMode ? 'Transactions are saved to Supabase; date filters and budget periods are planned next.' : 'Demo data resets on app restart. Date filters will follow.'}</Text>
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  bigNumber: { color: colors.ink, fontWeight: '900', fontSize: 32 },
  bold: { color: colors.ink, fontWeight: '800', fontSize: 14 },
  note: { color: colors.muted, textAlign: 'center', fontSize: 12, lineHeight: 19 },
});
