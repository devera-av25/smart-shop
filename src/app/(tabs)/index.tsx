import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProductPhoto } from '@/components/ProductPhoto';
import { AppIcon } from '@/components/AppIcon';
import { BrandMark, Card, PrimaryButton, ProgressBar, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp, percentageUsed } from '@/features/shopping/calculations';
import { getBudgetGuidance } from '@/features/shopping/budget-guidance';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

export default function HomeScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { budgetMinor, spentMinor, estimatedMinor, cart, purchases, currentTrip, loading, error, refresh } = useShop();
  const budget = getBudgetGuidance(budgetMinor, spentMinor, estimatedMinor);
  const actualRemaining = budget.actualRemainingMinor;
  const projectedRemaining = budget.projectedRemainingMinor;
  const over = budget.hasBudget && actualRemaining < 0;
  const afterOver = budget.status === 'over-budget';

  return (
    <Screen>
      <View style={styles.masthead}>
        <View style={styles.brand}>
          <BrandMark compact />
          <View>
            <Text style={styles.brandTitle}>smart<Text style={{ color: colors.primary }}>shop</Text></Text>
            <Text style={styles.brandTag}>BETTER BUDGETS, BETTER BUYS.</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Appearance settings" onPress={() => router.push('/settings')}
          style={styles.settingsButton}>
          <AppIcon name="settings-2" size={21} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.tripHeading}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={ui.kicker}>CURRENT SHOPPING TRIP</Text>
          <Text style={[ui.title, { fontSize: 26 }]} numberOfLines={2}>
            {currentTrip?.label || 'Your shopping trip'}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Start another trip"
          onPress={() => router.push('/new-trip')} style={[styles.newTripButton, {
            borderColor: colors.border, backgroundColor: colors.surface,
          }]}>
          <AppIcon name="plus" color={colors.primaryDeep} size={18}/>
          <Text style={{ color: colors.primaryDeep, fontSize: 12, fontWeight: '900' }}>New trip</Text>
        </Pressable>
      </View>

      {loading && <Card><Text style={ui.subtitle}>Loading your shopping data…</Text></Card>}
      {error && <Card>
        <Text style={{ color: colors.danger, fontWeight: '800' }}>Couldn't load shopping data</Text>
        <Text style={ui.subtitle}>Check your connection and try again.</Text>
        <PrimaryButton label="Try again" secondary onPress={() => { void refresh(); }} />
      </Card>}
      <View style={styles.hero}>
        <View style={styles.heroHeader}>
          <Text style={styles.heroEyebrow}>LEFT TO SPEND</Text>
          <View style={styles.statusPill}>
            <View style={[styles.statusDot, over && { backgroundColor: colors.danger }]} />
            <Text style={styles.statusLabel}>{!budget.hasBudget ? 'SET BUDGET' : over ? 'OVER LIMIT' : 'ON BUDGET'}</Text>
          </View>
        </View>
        <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
          {budget.hasBudget ? formatPhp(actualRemaining) : '—'}
        </Text>
        <Text style={styles.heroHint}>
          {budget.hasBudget ? 'After completed checkouts' : 'Set a limit for this trip'}
        </Text>
        <View style={styles.heroRule} />
        <ProgressBar fraction={budget.hasBudget ? percentageUsed(spentMinor, budgetMinor) / 100 : 0} danger={over} onHero />
        <View style={styles.heroBottom}>
          <View>
            <Text style={styles.heroMiniLabel}>SPENT THIS TRIP</Text>
            <Text style={styles.heroMiniAmount}>{formatPhp(spentMinor)}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit this trip's budget"
            onPress={() => router.push('/budget')} style={styles.budgetEdit}>
            <Text style={styles.budgetEditText}>{budget.hasBudget ? 'Limit ' + formatPhp(budgetMinor) : 'Set trip limit'}</Text>
              <AppIcon name="arrow-up-right" color="#173322" size={15} />
          </Pressable>
        </View>
      </View>

      <View style={styles.duo}>
        <View style={styles.stat}>
          <Text style={styles.statMarker}>01  /  IN YOUR CART</Text>
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatPhp(estimatedMinor)}
          </Text>
          <Text style={ui.label}>{cart.length} unique items · Not spent yet</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statMarker}>02  /  AFTER CHECKOUT</Text>
          <Text style={[styles.statValue, afterOver && { color: colors.danger }]} numberOfLines={1} adjustsFontSizeToFit>
            {budget.hasBudget ? formatPhp(projectedRemaining) : '—'}
          </Text>
          <Text style={ui.label}>{!budget.hasBudget ? 'Set a budget first' : afterOver ? 'Planned total exceeds budget' : 'Projected amount left'}</Text>
        </View>
      </View>

      {(budget.status === 'over-budget' || budget.status === 'near-limit' ||
        budget.status === 'at-limit') && (
        <Pressable accessibilityRole="button" accessibilityLabel="Review budget status and cart"
          onPress={() => router.navigate('/cart')} style={styles.budgetNotice}>
          <AppIcon name="alert-circle" color={
            budget.status === 'over-budget' ? colors.danger : colors.warning
          } size={19} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.budgetWarningText, {
              color: budget.status === 'over-budget' ? colors.danger : colors.warning,
            }]}>
              {budget.status === 'over-budget'
                ? formatPhp(budget.overByMinor) + ' over your limit'
                : budget.status === 'at-limit' ? 'Your budget is fully planned' : 'Close to your budget limit'}
            </Text>
            <Text style={ui.label}>Cart totals are estimates · Review cart</Text>
          </View>
          <AppIcon name="chevron-right" color={colors.primaryDeep} size={18} />
        </Pressable>
      )}
      <View style={styles.actionPanel}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.actionTag}>SHOPPING MADE SIMPLE</Text>
          <Text style={styles.actionTitle}>{cart.length ? 'Add another find' : 'Start with your first item'}</Text>
          <Text style={styles.actionDescription}>Camera · Gallery · Manual</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Add a product"
          style={styles.actionButton} onPress={() => router.navigate('/scan')}>
          <AppIcon name="plus" color="#F2FFD1" size={27} />
        </Pressable>
      </View>

      <View style={ui.row}>
        <SectionTitle>Recent spending</SectionTitle>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/history')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 }}>
            <Text style={styles.link}>History</Text>
            <AppIcon name="arrow-up-right" color={colors.primaryDeep} size={16} />
          </View>
        </Pressable>
      </View>

      {purchases.length === 0 ? (
        <Card>
          <View style={styles.emptyRow}>
            <AppIcon name="shopping-bag" color={colors.primary} size={32} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.emptyTitle}>A clean slate.</Text>
              <Text style={ui.subtitle}>Check out your first cart to start tracking actual spending.</Text>
            </View>
          </View>
        </Card>
      ) : purchases.slice(0, 2).map((purchase) => (
        <Card key={purchase.id}>
          <View style={[ui.row, { gap: 12 }]}>
            <ProductPhoto imagePath={purchase.items[0]?.imagePath}
              localUri={purchase.items[0]?.localUri}
              label={purchase.items[0]?.name ?? 'Shopping purchase'} size={54} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.purchaseTitle}>Shopping purchase</Text>
              <Text style={ui.label}>{new Date(purchase.purchasedAt).toLocaleDateString()} · {purchase.items.length} items</Text>
            </View>
            <Text style={styles.purchaseTitle}>{formatPhp(purchase.totalMinor)}</Text>
          </View>
        </Card>
      ))}

 
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  tripHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  newTripButton: { minHeight: 44, borderRadius: 13, borderWidth: 1, paddingHorizontal: 11,
    flexDirection: 'row', gap: 5, alignItems: 'center' },
  budgetNotice: { padding: 11, gap: 10, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderRadius: 14, borderColor: colors.border, backgroundColor: colors.surface },
  budgetWarningText: { fontWeight: '800', fontSize: 13, lineHeight: 19 },
  masthead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  brandTitle: { color: colors.ink, fontSize: 21, fontWeight: '900', letterSpacing: -1.2, lineHeight: 25 },
  brandTag: { color: colors.muted, fontSize: 8, letterSpacing: 1.25, fontWeight: '800' },
  settingsButton: {
    width: 43, height: 43, borderRadius: 15, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  settingsSymbol: { color: colors.primary, fontSize: 24, fontWeight: '700' },
  intro: { gap: 3 },
  hero: { backgroundColor: colors.hero, borderRadius: 23, padding: 17, gap: 9, overflow: 'hidden' },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 },
  heroEyebrow: { color: colors.heroMuted, fontSize: 10, fontWeight: '900', letterSpacing: 1.65 },
  statusPill: {
    backgroundColor: '#355642', paddingHorizontal: 10, paddingVertical: 7,
    borderRadius: 30, flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  statusDot: { width: 6, height: 6, backgroundColor: colors.accent, borderRadius: 3 },
  statusLabel: { color: '#F4FCEB', fontSize: 9, fontWeight: '900', letterSpacing: 0.7 },
  heroAmount: { fontSize: 33, fontWeight: '900', letterSpacing: -1.2, color: colors.heroText, paddingTop: 2 },
  heroHint: { color: colors.heroMuted, fontSize: 12 },
  heroRule: { borderBottomWidth: 1, borderColor: '#4F6A57', borderStyle: 'dashed', marginVertical: 2 },
  heroBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8, paddingTop: 3 },
  heroMiniLabel: { color: colors.heroMuted, fontSize: 9, letterSpacing: 1.2, fontWeight: '800' },
  heroMiniAmount: { color: colors.heroText, fontSize: 17, fontWeight: '800', paddingTop: 4 },
  budgetEdit: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, backgroundColor: colors.accent, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 7 },
  budgetEditText: { color: '#173322', fontWeight: '900', fontSize: 11 },
  duo: { flexDirection: 'row', gap: 9 },
  stat: {
    flex: 1, backgroundColor: colors.surface, borderRadius: 17, padding: 12,
    borderWidth: 1, borderColor: colors.border, gap: 6, minHeight: 112,
  },
  statMarker: { fontSize: 9, fontWeight: '900', letterSpacing: 0.65, color: colors.muted },
  statValue: { fontSize: 22, fontWeight: '900', color: colors.ink, letterSpacing: -0.8 },
  actionPanel: {
    backgroundColor: colors.accent, borderRadius: 19, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  actionTag: { color: '#3A5937', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  actionTitle: { color: '#183520', fontSize: 17, fontWeight: '900', letterSpacing: -0.4 },
  actionDescription: { color: '#425C39', fontSize: 12, fontWeight: '600' },
  actionButton: {
    backgroundColor: '#193B27', width: 52, height: 52, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  actionButtonText: { color: '#F2FFD1', fontSize: 29, fontWeight: '500', lineHeight: 33 },
  link: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emptyIcon: { fontSize: 36, color: colors.primary, width: 38 },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  purchaseTitle: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  footer: { color: colors.muted, fontSize: 10, lineHeight: 17, letterSpacing: 0.3, textAlign: 'center' },
});
