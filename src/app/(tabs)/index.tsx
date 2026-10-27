import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Card, PrimaryButton, ProgressBar, Screen, SectionTitle, ui } from '@/components/ui';
import { formatPhp, percentageUsed, remainingMinor } from '@/features/shopping/calculations';
import { useShop } from '@/features/shopping/ShopContext';
import { colors } from '@/theme';

export default function HomeScreen() {
  const { budgetMinor, spentMinor, estimatedMinor, cart, purchases } = useShop();
  const actualRemaining = remainingMinor(budgetMinor, spentMinor);
  const projectedRemaining = remainingMinor(budgetMinor, spentMinor, estimatedMinor);

  return (
    <Screen>
      <View style={styles.heading}>
        <View>
          <Text style={ui.kicker}>SMART SHOP</Text>
          <Text style={ui.title}>Shop smarter.</Text>
          <Text style={ui.subtitle}>Stay in control of your spending.</Text>
        </View>
        <View style={styles.demoBadge}><Text style={styles.demoText}>DEMO</Text></View>
      </View>
      <Card style={styles.hero}>
        <View style={ui.row}>
          <Text style={styles.heroEyebrow}>OVERALL BUDGET</Text>
          <Text style={styles.editLink} onPress={() => router.push('/budget')}>Edit budget ›</Text>
        </View>
        <Text style={styles.heroAmount}>{formatPhp(actualRemaining)}</Text>
        <Text style={styles.heroHint}>Remaining after completed purchases</Text>
        <ProgressBar fraction={percentageUsed(spentMinor, budgetMinor) / 100} danger={actualRemaining < 0} />
        <View style={ui.row}>
          <Text style={styles.heroHint}>{formatPhp(spentMinor)} spent</Text>
          <Text style={styles.heroHint}>{formatPhp(budgetMinor)} budget</Text>
        </View>
      </Card>
      <View style={styles.duo}>
        <View style={styles.stat}>
          <Text style={styles.statIcon}>🛒</Text>
          <Text style={ui.label}>Active cart</Text>
          <Text style={styles.statValue}>{formatPhp(estimatedMinor)}</Text>
          <Text style={ui.label}>{cart.length} distinct items</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statIcon}>◎</Text>
          <Text style={ui.label}>After planned cart</Text>
          <Text style={[styles.statValue, projectedRemaining < 0 && { color: colors.danger }]}>
            {formatPhp(projectedRemaining)}
          </Text>
          <Text style={ui.label}>{projectedRemaining < 0 ? 'Over budget' : 'Projected remainder'}</Text>
        </View>
      </View>
      <Card>
        <SectionTitle>Ready to shop?</SectionTitle>
        <Text style={ui.subtitle}>Add products to your cart and see the budget impact instantly.</Text>
        <PrimaryButton label="Add a product" onPress={() => router.navigate('/scan')} />
        <PrimaryButton label="View active cart" secondary onPress={() => router.navigate('/cart')} />
      </Card>
      <View style={ui.row}>
        <SectionTitle>Recent purchases</SectionTitle>
        <Text style={styles.editLink} onPress={() => router.navigate('/history')}>View all ›</Text>
      </View>
      {purchases.length === 0 ? (
        <Card>
          <Text style={ui.subtitle}>Nothing purchased yet. Complete a checkout to start your spending history.</Text>
        </Card>
      ) : purchases.slice(0, 2).map((purchase) => (
        <Card key={purchase.id}>
          <View style={ui.row}>
            <View>
              <Text style={styles.purchaseTitle}>Shopping purchase</Text>
              <Text style={ui.label}>{new Date(purchase.purchasedAt).toLocaleDateString()} · {purchase.items.length} items</Text>
            </View>
            <Text style={styles.purchaseTitle}>{formatPhp(purchase.totalMinor)}</Text>
          </View>
        </Card>
      ))}
      <Text style={styles.footer}>Local demo: sample cart and changes reset when the app restarts. Supabase sync comes next.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  demoBadge: { backgroundColor: colors.surfaceMuted, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9 },
  demoText: { fontSize: 10, color: colors.primaryDeep, fontWeight: '900', letterSpacing: 1 },
  hero: { backgroundColor: colors.primaryDeep, borderColor: colors.primaryDeep },
  heroEyebrow: { fontSize: 11, color: '#D4F0E0', fontWeight: '800', letterSpacing: 1.5 },
  heroAmount: { fontSize: 35, fontWeight: '800', color: '#fff', letterSpacing: -1 },
  heroHint: { fontSize: 12, color: '#DAF3E4' },
  editLink: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  duo: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1, padding: 15, backgroundColor: '#fff',
    borderColor: colors.border, borderWidth: 1, borderRadius: 18, gap: 7,
  },
  statIcon: { fontSize: 21 },
  statValue: { fontSize: 19, fontWeight: '800', color: colors.ink },
  purchaseTitle: { fontWeight: '800', color: colors.ink, fontSize: 14 },
  footer: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
