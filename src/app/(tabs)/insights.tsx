import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { Card, ProgressBar, Screen, useUI } from '@/components/ui';
import { formatPhp } from '@/features/shopping/calculations';
import {
  buildSpendingInsights, summarizeTripBudgets, type InsightsPeriod,
} from '@/features/shopping/insights-analytics';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

const periods: { id: InsightsPeriod; label: string }[] = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: 'all', label: 'All time' },
];

function compactPesos(minor: number): string {
  const pesos = minor / 100;
  if (pesos >= 1000000) return '₱' + (pesos / 1000000).toFixed(1) + 'm';
  if (pesos >= 1000) return '₱' + (pesos / 1000).toFixed(pesos >= 10000 ? 0 : 1) + 'k';
  return '₱' + Math.round(pesos).toLocaleString('en-PH');
}

export default function InsightsScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { purchases, trips, activeTrip, estimatedMinor, loading, error, refresh } = useShop();
  const [period, setPeriod] = useState<InsightsPeriod>('30d');
  // "current" follows a newly selected active trip, including after hydration.
  const [scope, setScope] = useState('current');
  const [category, setCategory] = useState<string | null>(null);
  const [showMoreProducts, setShowMoreProducts] = useState(false);
  const [showMoreCheckouts, setShowMoreCheckouts] = useState(false);
  const [expandedCheckout, setExpandedCheckout] = useState<string | null>(null);

  const effectiveScope = scope === 'current' && !activeTrip ? 'all' : scope;
  const selectedTripId = effectiveScope === 'all' ? null
    : effectiveScope === 'current' ? activeTrip?.id ?? null
    : trips.some((trip) => trip.id === scope) ? scope : null;
  const selectedTrip = trips.find((trip) => trip.id === selectedTripId) ?? null;
  const scopeLabel = selectedTrip?.name || (selectedTrip ? 'Unnamed trip' : 'All trips');
  const report = useMemo(
    () => buildSpendingInsights(purchases, selectedTripId, period, category),
    [purchases, selectedTripId, period, category],
  );
  const budgets = useMemo(() => summarizeTripBudgets(trips, purchases), [trips, purchases]);
  const tripSummary = budgets.find((trip) => trip.id === selectedTripId);
  const hasLiveCart = Boolean(activeTrip && selectedTripId === activeTrip.id);
  const plannedMinor = hasLiveCart ? estimatedMinor : 0;
  const lifetimeSpent = tripSummary?.spentMinor ?? 0;
  const lifetimeRemaining = (selectedTrip?.budgetMinor ?? 0) - lifetimeSpent;
  const projectedRemaining = lifetimeRemaining - plannedMinor;
  const highest = Math.max(1, ...report.trend.map((point) => point.amountMinor));
  const visibleProducts = report.products.slice(0, showMoreProducts ? 10 : 3);
  const visibleCheckouts = report.recentCheckouts.slice(0, showMoreCheckouts ? 10 : 3);

  function switchScope(next: string) {
    setScope(next === activeTrip?.id ? 'current' : next);
    setCategory(null);
    setShowMoreProducts(false);
    setShowMoreCheckouts(false);
    setExpandedCheckout(null);
  }

  const comparison = report.previousMinor === null
    ? 'Across all recorded checkouts'
    : report.previousMinor === 0
      ? report.totalMinor > 0 ? 'No spending in the previous period' : 'No spending in either period'
      : (report.changePercent! > 0 ? '+' : '') + report.changePercent + '% vs previous ' +
        (period === '7d' ? '7 days' : period === '30d' ? '30 days' : '90 days');

  return (
    <Screen>
      <View style={styles.heading}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={ui.kicker}>SPENDING INTELLIGENCE</Text>
          <Text style={ui.title}>Insights</Text>
          <Text style={ui.subtitle}>See your spending patterns and budget impact.</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh spending insights"
          onPress={() => { void refresh(); }} style={styles.refresh}>
          <AppIcon name="refresh-cw" color={colors.primaryDeep} size={20} />
        </Pressable>
      </View>

      {loading && <Text style={ui.subtitle}>Loading your latest purchases…</Text>}
      {error && <Card>
        <Text style={[styles.strong, { color: colors.danger }]}>Couldn't refresh insights</Text>
        <Text style={ui.subtitle}>Check your connection and try again.</Text>
        <Pressable accessibilityRole="button" onPress={() => { void refresh(); }}>
          <Text style={styles.link}>Try again</Text>
        </Pressable>
      </Card>}

      <View style={styles.filterSection}>
        <Text style={styles.tinyHeading}>VIEW SPENDING FOR</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: effectiveScope === 'all' }}
            onPress={() => switchScope('all')}
            style={[styles.chip, effectiveScope === 'all' && styles.chipSelected]}>
            <Text style={[styles.chipText, effectiveScope === 'all' && styles.chipSelectedText]}>All trips</Text>
          </Pressable>
          {activeTrip && <Pressable accessibilityRole="button"
            accessibilityState={{ selected: scope === 'current' }}
            onPress={() => switchScope('current')}
            style={[styles.chip, scope === 'current' && styles.chipSelected]}>
            <Text numberOfLines={1} style={[styles.chipText, scope === 'current' && styles.chipSelectedText]}>
              Current · {activeTrip.name || 'Unnamed'}
            </Text>
          </Pressable>}
          {trips.filter((trip) => trip.id !== activeTrip?.id).map((trip) => (
            <Pressable accessibilityRole="button" key={trip.id}
              accessibilityState={{ selected: scope === trip.id }}
              onPress={() => switchScope(trip.id)}
              style={[styles.chip, scope === trip.id && styles.chipSelected]}>
              <Text numberOfLines={1} style={[styles.chipText, scope === trip.id && styles.chipSelectedText]}>
                {trip.name || 'Unnamed'} {trip.status !== 'active' ? '· Past' : ''}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.periodRow}>
          {periods.map((choice) => (
            <Pressable key={choice.id} accessibilityRole="button"
              accessibilityState={{ selected: period === choice.id }}
              onPress={() => { setPeriod(choice.id); setExpandedCheckout(null); }}
              style={[styles.periodButton, period === choice.id && styles.periodSelected]}>
              <Text style={[styles.periodText, period === choice.id && styles.periodSelectedText]}>
                {choice.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Card style={styles.hero}>
        <View style={styles.titleRow}>
          <Text style={styles.tinyHeading}>{category ? category.toUpperCase() + ' SPENDING' : 'CONFIRMED SPENDING'}</Text>
          {category && <Pressable accessibilityRole="button" accessibilityLabel="Clear category filter"
            onPress={() => setCategory(null)}>
            <Text style={styles.link}>Clear filter ×</Text>
          </Pressable>}
        </View>
        <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
          {formatPhp(report.totalMinor)}
        </Text>
        <Text style={styles.subtitle}>{scopeLabel} · {comparison}</Text>
        <View style={styles.metrics}>
          <View style={styles.metricCell}>
            <Text style={styles.metricValue}>{report.checkoutCount}</Text>
            <Text style={ui.label}>Checkouts</Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={styles.metricValue}>{formatPhp(report.averageCheckoutMinor)}</Text>
            <Text style={ui.label}>{category ? 'Avg. matching share' : 'Avg. checkout'}</Text>
          </View>
        </View>
      </Card>

      {selectedTrip && tripSummary && (
        <Card>
          <View style={styles.titleRow}>
            <Text style={styles.sectionTitle}>Budget health</Text>
            <Text style={styles.smallMuted}>Full trip · all categories</Text>
          </View>
          <View style={styles.titleRow}>
            <Text style={styles.smallMuted}>Budget {formatPhp(selectedTrip.budgetMinor)}</Text>
            <Text style={[styles.strong, { color: lifetimeRemaining < 0 ? colors.danger : colors.primaryDeep }]}>
              {lifetimeRemaining >= 0 ? formatPhp(lifetimeRemaining) + ' left' : formatPhp(-lifetimeRemaining) + ' over'}
            </Text>
          </View>
          <ProgressBar fraction={selectedTrip.budgetMinor > 0
            ? lifetimeSpent / selectedTrip.budgetMinor : 0} danger={lifetimeSpent > selectedTrip.budgetMinor} />
          <View style={styles.titleRow}>
            <Text style={ui.label}>Already spent</Text>
            <Text style={styles.strong}>{formatPhp(lifetimeSpent)}</Text>
          </View>
          {hasLiveCart && <>
            <View style={styles.titleRow}>
              <Text style={ui.label}>In cart (not spent yet)</Text>
              <Text style={styles.strong}>{formatPhp(plannedMinor)}</Text>
            </View>
            <View style={styles.titleRow}>
              <Text style={ui.label}>If you check out now</Text>
              <Text style={[styles.strong, { color: projectedRemaining < 0 ? colors.danger : colors.primaryDeep }]}>
                {projectedRemaining < 0
                  ? formatPhp(-projectedRemaining) + ' over'
                  : formatPhp(projectedRemaining) + ' remaining'}
              </Text>
            </View>
            {projectedRemaining < 0 && <Text style={styles.warning}>
              Your planned checkout would go over this trip's budget. You can still buy these items.
            </Text>}
          </>}
        </Card>
      )}

      <Card>
        <View style={styles.titleRow}>
          <Text style={styles.sectionTitle}>Spending trend</Text>
          <AppIcon name="chart-no-axes-column" color={colors.primary} size={19} />
        </View>
        <Text style={ui.label}>{report.trendCaption}</Text>
        {report.trend.every((point) => point.amountMinor === 0) ? (
          <Text style={styles.empty}>No confirmed spending in the displayed chart period yet.</Text>
        ) : (
          <View style={styles.chart}>
            {report.trend.map((point) => (
              <View key={point.key} style={styles.chartColumn}
                accessible accessibilityLabel={point.label + ': ' + formatPhp(point.amountMinor)}>
                <Text numberOfLines={1} style={styles.barValue}>
                  {point.amountMinor ? compactPesos(point.amountMinor) : ' '}
                </Text>
                <View style={styles.chartBarSpace}>
                  <View style={[styles.chartBar, {
                    backgroundColor: point.amountMinor ? colors.primary : colors.track,
                    height: point.amountMinor ? Math.max(5, 82 * point.amountMinor / highest) : 3,
                  }]} />
                </View>
                <Text numberOfLines={1} style={styles.chartLabel}>{point.label}</Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card>
        <View style={styles.titleRow}>
          <Text style={styles.sectionTitle}>Where your money went</Text>
          <Text style={styles.smallMuted}>Tap to explore</Text>
        </View>
        {report.categories.length === 0 ? (
          <Text style={styles.empty}>Your category breakdown will appear after a completed checkout.</Text>
        ) : report.categories.map((entry) => (
          <Pressable key={entry.name} accessibilityRole="button"
            accessibilityLabel={'Filter ' + entry.name + ' spending'}
            accessibilityState={{ selected: category === entry.name }}
            onPress={() => { setCategory(category === entry.name ? null : entry.name); setExpandedCheckout(null); }}
            style={[styles.categoryRow, category === entry.name && styles.categorySelected]}>
            <View style={styles.titleRow}>
              <Text style={styles.strong} numberOfLines={1}>{entry.name}</Text>
              <Text style={styles.strong}>{formatPhp(entry.amountMinor)}</Text>
            </View>
            <View style={styles.titleRow}>
              <View style={styles.categoryTrack}>
                <View style={[styles.categoryFill, {
                  width: (entry.share * 100 + '%') as `${number}%`,
                  backgroundColor: category === entry.name ? colors.accent : colors.primary,
                }]} />
              </View>
              <Text style={styles.smallMuted}>{Math.round(entry.share * 100)}%</Text>
            </View>
          </Pressable>
        ))}
      </Card>

      <Card>
        <View style={styles.titleRow}>
          <Text style={styles.sectionTitle}>Most purchased products</Text>
          <Text style={styles.smallMuted}>By amount</Text>
        </View>
        {report.products.length === 0 ? (
          <Text style={styles.empty}>Product rankings appear after confirmed purchases.</Text>
        ) : <>
          {visibleProducts.map((product, index) => (
            <View style={styles.productRow} key={product.key}>
              <View style={styles.rank}><Text style={styles.rankText}>{index + 1}</Text></View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.strong} numberOfLines={1}>{product.name}</Text>
                <Text style={ui.label}>{product.category} · {product.quantity} units</Text>
              </View>
              <Text style={styles.strong}>{formatPhp(product.amountMinor)}</Text>
            </View>
          ))}
          {report.products.length > 3 && <Pressable accessibilityRole="button"
            onPress={() => setShowMoreProducts(!showMoreProducts)}>
            <Text style={styles.link}>{showMoreProducts ? 'Show fewer products' : 'Show more products'}</Text>
          </Pressable>}
        </>}
      </Card>

      <Card>
        <View style={styles.titleRow}>
          <Text style={styles.sectionTitle}>Recent checkouts</Text>
          <Text style={styles.smallMuted}>{category ? 'Matching category share' : 'Completed purchases'}</Text>
        </View>
        {report.recentCheckouts.length === 0 ? (
          <Text style={styles.empty}>No matching completed purchases in this period.</Text>
        ) : <>
          {visibleCheckouts.map((checkout) => {
            const open = expandedCheckout === checkout.id;
            const tripName = trips.find((trip) => trip.id === checkout.tripId)?.name || 'Unnamed trip';
            return (
              <View key={checkout.id} style={styles.checkoutWrapper}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
                  accessibilityLabel={'Checkout ' + formatPhp(checkout.amountMinor) + ' · ' + tripName}
                  onPress={() => setExpandedCheckout(open ? null : checkout.id)}
                  style={styles.checkoutRow}>
                  <AppIcon name="receipt-text" color={colors.primaryDeep} size={20} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.strong}>{new Date(checkout.purchasedAt).toLocaleDateString('en-PH',
                      { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
                    <Text numberOfLines={1} style={ui.label}>{tripName}</Text>
                  </View>
                  <Text style={styles.strong}>{formatPhp(checkout.amountMinor)}</Text>
                  <AppIcon name={open ? 'chevron-up' : 'chevron-down'} color={colors.muted} size={17} />
                </Pressable>
                {open && checkout.matchedItems.map((item, index) => (
                  <View key={index} style={styles.checkoutItem}>
                    <Text style={ui.label} numberOfLines={2}>{item.name} × {item.quantity}</Text>
                    <Text style={styles.smallMuted}>{formatPhp(item.quantity * item.unitPriceMinor)}</Text>
                  </View>
                ))}
              </View>
            );
          })}
          {report.recentCheckouts.length > 3 && <Pressable accessibilityRole="button"
            onPress={() => setShowMoreCheckouts(!showMoreCheckouts)}>
            <Text style={styles.link}>{showMoreCheckouts ? 'Show fewer checkouts' : 'Show more checkouts'}</Text>
          </Pressable>}
        </>}
      </Card>

      <Card>
        <View style={styles.titleRow}>
          <Text style={styles.sectionTitle}>Trips vs budgets</Text>
          <Text style={styles.smallMuted}>Lifetime actual</Text>
        </View>
        {budgets.length === 0 ? <Text style={styles.empty}>Start a trip to track its budget performance.</Text>
          : budgets.map((trip) => (
            <Pressable key={trip.id} accessibilityRole="button"
              accessibilityLabel={'Explore ' + (trip.name || 'Unnamed trip')}
              onPress={() => switchScope(trip.id)} style={styles.tripRow}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} style={styles.strong}>{trip.name || 'Unnamed trip'}</Text>
                <Text style={ui.label}>{formatPhp(trip.spentMinor)} of {formatPhp(trip.budgetMinor)} · {trip.checkoutCount} checkouts</Text>
                {trip.overMinor > 0 && <Text style={[styles.smallMuted, { color: colors.danger }]}>
                  Over by {formatPhp(trip.overMinor)}
                </Text>}
              </View>
              <AppIcon name="chevron-right" size={17} color={colors.primary} />
            </Pressable>
          ))}
      </Card>
      <Text style={styles.footer}>Actual spending comes only from completed checkouts. Cart totals are estimates and are never counted as purchases.</Text>
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  refresh: { width: 42, height: 42, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  filterSection: { gap: 9 },
  tinyHeading: { color: colors.muted, fontWeight: '900', fontSize: 10, letterSpacing: 1 },
  chips: { gap: 7, paddingRight: 10 },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
    paddingHorizontal: 13, paddingVertical: 9, borderRadius: 22, maxWidth: 180 },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.surfaceMuted },
  chipText: { color: colors.muted, fontWeight: '800', fontSize: 12 },
  chipSelectedText: { color: colors.primaryDeep },
  periodRow: { flexDirection: 'row', backgroundColor: colors.surfaceMuted,
    borderRadius: 13, padding: 3, gap: 2 },
  periodButton: { flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, borderRadius: 10 },
  periodSelected: { backgroundColor: colors.surface },
  periodText: { color: colors.muted, fontWeight: '800', fontSize: 12 },
  periodSelectedText: { color: colors.ink },
  hero: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  amount: { fontSize: 32, fontWeight: '900', letterSpacing: -1, color: colors.ink },
  subtitle: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  metrics: { flexDirection: 'row', gap: 14, marginTop: 8 },
  metricCell: { flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: 12, padding: 11, gap: 4 },
  metricValue: { fontSize: 17, fontWeight: '900', color: colors.ink },
  sectionTitle: { fontWeight: '900', fontSize: 16, color: colors.ink },
  strong: { fontWeight: '800', fontSize: 13, color: colors.ink },
  smallMuted: { fontSize: 11, color: colors.muted },
  link: { color: colors.primaryDeep, fontWeight: '800', fontSize: 12, paddingVertical: 5 },
  warning: { color: colors.danger, fontWeight: '700', fontSize: 12, lineHeight: 17 },
  chart: { flexDirection: 'row', height: 130, gap: 5, justifyContent: 'space-between' },
  chartColumn: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', minWidth: 0, gap: 4 },
  chartBarSpace: { height: 85, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  chartBar: { borderTopLeftRadius: 6, borderTopRightRadius: 6, width: '68%', minWidth: 8 },
  barValue: { color: colors.muted, fontSize: 9, fontWeight: '700' },
  chartLabel: { color: colors.muted, fontSize: 9, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 13, lineHeight: 19, paddingVertical: 10 },
  categoryRow: { borderRadius: 12, padding: 10, gap: 7 },
  categorySelected: { backgroundColor: colors.surfaceMuted },
  categoryTrack: { flex: 1, height: 8, backgroundColor: colors.track, borderRadius: 6, overflow: 'hidden' },
  categoryFill: { height: '100%', borderRadius: 6 },
  productRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9 },
  rank: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center',
    borderRadius: 9, backgroundColor: colors.surfaceMuted },
  rankText: { color: colors.primaryDeep, fontSize: 11, fontWeight: '900' },
  checkoutWrapper: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  checkoutRow: { minHeight: 58, flexDirection: 'row', gap: 8, alignItems: 'center' },
  checkoutItem: { flexDirection: 'row', justifyContent: 'space-between', gap: 9,
    paddingLeft: 28, paddingVertical: 5 },
  tripRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 8 },
  footer: { color: colors.muted, fontSize: 11, lineHeight: 17, textAlign: 'center' },
});
