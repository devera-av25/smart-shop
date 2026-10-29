import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProductPhoto } from '@/components/ProductPhoto';
import { AppIcon } from '@/components/AppIcon';
import { LoadingPlaceholder, InlineLoader } from '@/components/LoadingStates';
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
  const { budgetMinor, spentMinor, estimatedMinor, cart, recentTripPurchases, activeTrip, cloudMode, loading, refreshing, ready, error, refresh } = useShop();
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
        {refreshing && <InlineLoader label="Refreshing your budget" />}
        <Pressable accessibilityRole="button" accessibilityLabel="Appearance settings" onPress={() => router.push('/settings')}
          style={styles.settingsButton}>
          <AppIcon name="settings-2" size={21} color={colors.primary} />
        </Pressable>
      </View>

      <Text style={[ui.title, { fontSize: 27 }]}>Your spending</Text>
      {!ready ? (error ? <Card>
        <Text style={{ color: colors.danger, fontWeight: '800' }}>Couldn't load shopping data</Text>
        <PrimaryButton label="Try again" secondary onPress={() => { void refresh(); }} />
      </Card> : <LoadingPlaceholder variant="home" />) : <>
      <Pressable accessibilityRole="button" onPress={() => router.push('/trips')} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, padding: 13, borderRadius: 16, gap: 3 }}>
        <Text style={{ color: colors.primaryDeep, fontWeight: '800' }}>{activeTrip?.name || (activeTrip ? 'Unnamed shopping trip' : 'No active trip')}  ↗</Text>
        <Text style={ui.label}>Manage budgets, occasions and shopping trips</Text>
      </Pressable>

      {error && <Card>
        <Text style={{ color: colors.danger, fontWeight: '800' }}>Couldn't load shopping data</Text>
        <Text style={ui.subtitle}>Check your connection and try again.</Text>
        <PrimaryButton label="Try again" secondary onPress={() => { void refresh(); }} />
      </Card>}
      <View style={styles.hero}>
        <View style={styles.heroHeader}>
          <Text style={styles.heroEyebrow}>YOUR BUDGET HEADROOM</Text>
          <View style={styles.statusPill}>
            <View style={[styles.statusDot, over && { backgroundColor: colors.danger }]} />
            <Text style={styles.statusLabel}>{!budget.hasBudget ? 'SET BUDGET' : over ? 'OVER LIMIT' : 'ACTUAL ON TRACK'}</Text>
          </View>
        </View>
        <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
          {budget.hasBudget ? formatPhp(actualRemaining) : '—'}
        </Text>
        <Text style={styles.heroHint}>
          {budget.hasBudget ? 'Available after completed purchases only' : 'Start a shopping trip to set its budget'}
        </Text>
        <View style={styles.heroRule} />
        <ProgressBar fraction={budget.hasBudget ? percentageUsed(spentMinor, budgetMinor) / 100 : 0} danger={over} onHero />
        <View style={styles.heroBottom}>
          <View>
            <Text style={styles.heroMiniLabel}>COMPLETED SPENDING</Text>
            <Text style={styles.heroMiniAmount}>{formatPhp(spentMinor)}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit trip budget"
            onPress={() => router.push(activeTrip ? '/budget' : '/trips')} style={styles.budgetEdit}>
            <Text style={styles.budgetEditText}>Limit {formatPhp(budgetMinor)}</Text>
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

      {budget.status === 'over-budget' && (
        <Pressable accessibilityRole="button" accessibilityLabel="Review budget warning in cart"
          onPress={() => router.navigate('/cart')} style={[styles.budgetNotice, { borderColor: colors.danger }]}>
          <Text style={{ color: colors.danger, fontWeight: '800' }}>
            Your completed purchases and cart exceed this trip's budget by {formatPhp(budget.overByMinor)}.
          </Text>
          <Text style={ui.label}>Cart is still planned spending. Review items before checkout</Text>
        </Pressable>
      )}
      {(budget.status === 'near-limit' || budget.status === 'at-limit') && (
        <Pressable accessibilityRole="button" accessibilityLabel="Review planned cart spending"
          onPress={() => router.navigate('/cart')} style={[styles.budgetNotice, { borderColor: colors.border }]}>
          <Text style={{ color: colors.warning, fontWeight: '800' }}>
            {budget.status === 'at-limit'
              ? 'Your completed purchases and planned cart use the full budget.'
              : 'Planned spending is at least 80% of this trip budget.'}
          </Text>
          <Text style={ui.label}>Your cart is an estimate until checkout. Review cart</Text>
        </Pressable>
      )}
      <View style={styles.actionPanel}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.actionTag}>THE SMART MOVE</Text>
          <Text style={styles.actionTitle}>Add it. Count it. Own it.</Text>
          <Text style={styles.actionDescription}>See the impact before you pay.</Text>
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

      {recentTripPurchases.length === 0 ? (
        <Card>
          <View style={styles.emptyRow}>
            <AppIcon name="shopping-bag" color={colors.primary} size={32} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.emptyTitle}>A clean slate.</Text>
              <Text style={ui.subtitle}>Check out your first cart to start tracking actual spending.</Text>
            </View>
          </View>
        </Card>
      ) : recentTripPurchases.map((purchase) => (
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

      <Text style={styles.footer}>Recent checkouts for this trip. See History for all your trips.</Text>
      </>}
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  budgetNotice: { padding: 14, gap: 5, borderWidth: 1, borderRadius: 17, backgroundColor: colors.surface },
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
