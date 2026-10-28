import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon } from '@/components/AppIcon';
import { ProductPhoto } from '@/components/ProductPhoto';
import { Card, Screen, SectionTitle, useUI } from '@/components/ui';
import { formatPhp } from '@/features/shopping/calculations';
import { summarizeTrips } from '@/features/shopping/trip-insights';
import {
  buildInsights, filterInsightPurchases, type InsightsPeriod, type InsightDrilldown,
} from '@/features/shopping/insights-analytics';
import { useShop } from '@/features/shopping/ShopContext';
import { useAppTheme } from '@/theme-provider';
import { type Palette } from '@/theme';

const periods: { value: InsightsPeriod; label: string }[] = [
  { value: '7d', label: '7D' }, { value: '30d', label: '30D' },
  { value: '90d', label: '90D' }, { value: 'all', label: 'All' },
];

export default function InsightsScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const { purchases, trips, loading, error } = useShop();
  const [period, setPeriod] = useState<InsightsPeriod>('30d');
  const [selectedBucket, setSelectedBucket] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [detailModal, setDetailModal] = useState(false);
  const [moreCategories, setMoreCategories] = useState(false);
  const [moreProducts, setMoreProducts] = useState(false);
  const [allTripsOpen, setAllTripsOpen] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<string | null>(null);

  const summary = useMemo(() => buildInsights(purchases, period), [purchases, period]);
  const tripSummaries = useMemo(() => summarizeTrips(trips, purchases), [trips, purchases]);
  const overBudgetTrips = tripSummaries.filter((item) => item.budgetMinor !== null &&
    item.overByMinor > 0);
  const selectedTripInfo = tripSummaries.find((trip) => trip.id === selectedTrip);
  const selectedTripPurchases = purchases.filter((purchase) =>
    purchase.tripId === selectedTrip);
  const drilldown = useMemo(
    () => filterInsightPurchases(summary, selectedCategory, selectedBucket),
    [summary, selectedCategory, selectedBucket],
  );
  const activeBucket = summary.buckets.find((b) => b.id === selectedBucket);
  const maxBucket = Math.max(1, ...summary.buckets.map((b) => b.totalMinor));
  const topCategory = summary.categories[0];
  const change = summary.changePercent;
  const totalForFilter = drilldown.reduce((sum, p) => sum + p.amountMinor, 0);
  const hasFilter = Boolean(selectedCategory || selectedBucket);

  function selectPeriod(value: InsightsPeriod) {
    setPeriod(value);
    setSelectedBucket(null);
    setSelectedCategory(null);
  }
  function chooseCategory(value: string) {
    setSelectedCategory((current) => current === value ? null : value);
    setMoreCategories(false);
  }
  function chooseBucket(value: string) {
    setSelectedBucket((current) => current === value ? null : value);
  }
  function clearFilters() {
    setSelectedBucket(null);
    setSelectedCategory(null);
  }

  function receipt(entry: InsightDrilldown, showItems: boolean) {
    return (
      <View key={entry.purchaseId} style={styles.receiptRow}>
        <View style={styles.receiptHeaderRow}>
          <View style={[styles.receiptIcon, { backgroundColor: colors.surfaceMuted }]}>
            <AppIcon name="receipt-text" size={19} color={colors.primaryDeep} />
          </View>
          <View style={styles.receiptHeaderDetails}>
            <Text style={styles.receiptDate}>
              {new Date(entry.purchasedAt).toLocaleDateString('en-PH', {
                month: 'short', day: 'numeric', year: 'numeric',
              })}
            </Text>
            <Text style={ui.label}>
              {entry.items.length} {entry.items.length === 1 ? 'product' : 'products'}
            </Text>
          </View>
          <Text style={styles.receiptAmount} numberOfLines={1} adjustsFontSizeToFit>
            {formatPhp(entry.amountMinor)}
          </Text>
        </View>
        {showItems && (
          <View style={[styles.receiptItems, { borderTopColor: colors.border }]}>
            {entry.items.map((item) => (
              <View key={item.id} style={styles.receiptLine}>
                <ProductPhoto imagePath={item.imagePath} localUri={item.localUri}
                  label={item.name} size={44} expandable={false} />
                <View style={styles.receiptLineContent}>
                  <Text style={styles.lineName}>{item.name}</Text>
                  <View style={styles.lineMeta}>
                    <Text style={styles.lineQuantity}>
                      Qty {item.quantity} · {formatPhp(item.unitPriceMinor)} each
                    </Text>
                    <Text style={styles.linePrice}>
                      {formatPhp(item.unitPriceMinor * item.quantity)}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={ui.kicker}>YOUR SPENDING</Text>
          <Text style={ui.title}>Insights</Text>
        </View>
        <View style={[styles.headerIcon, { backgroundColor: colors.surfaceMuted }]}>
          <AppIcon name="chart-no-axes-column" size={23} color={colors.primaryDeep} />
        </View>
      </View>

      <View accessibilityRole="radiogroup" style={[styles.periodTabs, {
        backgroundColor: colors.surfaceMuted,
      }]}>
        {periods.map((item) => (
          <Pressable key={item.value} accessibilityRole="radio"
            accessibilityLabel={item.label === 'All' ? 'All time' : 'Last ' + item.label.slice(0, -1) + ' days'}
            accessibilityState={{ checked: period === item.value }}
            style={[styles.periodTab, period === item.value && {
              backgroundColor: colors.surface,
              borderColor: colors.border, borderWidth: 1,
            }]}
            onPress={() => selectPeriod(item.value)}>
            <Text style={[styles.periodText, {
              color: period === item.value ? colors.primaryDeep : colors.muted,
            }]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      {loading && <Text style={ui.subtitle}>Loading your purchases…</Text>}
      {error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>
        Could not load purchases. Try again from Home.
      </Text>}

      <Card style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroTitleStack}>
            <Text style={styles.heroEyebrow}>
              TOTAL SPENT  /  {summary.periodLabel.toUpperCase()}
            </Text>
            <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
              {formatPhp(summary.totalMinor)}
            </Text>
          </View>
          <View style={styles.heroReceipt}>
            <AppIcon name="receipt-text" color={colors.accent} size={25} />
          </View>
        </View>
        <View style={styles.heroDivider} />
        <View style={styles.heroBottom}>
          <View style={styles.tripBadge}>
            <AppIcon name="shopping-bag" color={colors.accent} size={16} />
            <Text style={styles.tripCount}>
              {summary.purchaseCount} {summary.purchaseCount === 1 ? 'checkout' : 'checkouts'}
            </Text>
          </View>
          {change === null ? (
            <Text style={styles.changeNeutral}>
              {period === 'all' ? 'All completed purchases' : 'Not enough earlier data to compare'}
            </Text>
          ) : (
            <View style={styles.changeRow}>
              <AppIcon name={change > 0 ? 'trending-up' : change < 0 ? 'trending-down' : 'minus'}
                color={change > 0 ? colors.warning : colors.accent} size={16} />
              <Text style={[styles.changeText, {
                color: change > 0 ? colors.warning : colors.heroText,
              }]}>
                {Math.abs(change).toFixed(1)}% {change > 0 ? 'higher' : change < 0 ? 'lower' : 'unchanged'} vs previous
              </Text>
            </View>
          )}
        </View>
      </Card>

      {tripSummaries.length > 0 && (
        <Card>
          <View style={styles.sectionHeader}>
            <SectionTitle>Shopping trips</SectionTitle>
            <Pressable accessibilityRole="button" accessibilityLabel="Explore all shopping trips"
              style={styles.smallButton} onPress={() => setAllTripsOpen(true)}>
              <Text style={styles.link}>See all</Text>
              <AppIcon name="arrow-up-right" color={colors.primaryDeep} size={16} />
            </Pressable>
          </View>
          <Text style={ui.label}>
            {overBudgetTrips.length
              ? overBudgetTrips.length + ' trip(s) above their limit'
              : 'Compare budgets for each shopping occasion'}
          </Text>
          {tripSummaries.slice(0, 3).map((trip) => (
            <Pressable key={trip.id} accessibilityRole="button"
              accessibilityLabel={trip.label + ', spent ' + formatPhp(trip.spentMinor) +
                (trip.overByMinor ? ', over budget by ' + formatPhp(trip.overByMinor) : '')}
              onPress={() => { setSelectedTrip(trip.id); setAllTripsOpen(true); }}
              style={[styles.tripRow, { borderTopColor: colors.border }]}>
              <View style={[styles.tripIcon, { backgroundColor: colors.surfaceMuted }]}>
                <AppIcon name="shopping-bag" color={colors.primaryDeep} size={20} />
              </View>
              <View style={styles.tripRowDetails}>
                <Text style={styles.tripName} numberOfLines={2}>{trip.label}</Text>
                <Text style={ui.label}>
                  {new Date(trip.createdAt).toLocaleDateString('en-PH', { month:'short',day:'numeric' })}
                  {' · '}{trip.checkouts} checkouts
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 3 }}>
                <Text style={styles.tripAmount}>{formatPhp(trip.spentMinor)}</Text>
                <Text style={[styles.tripDelta, trip.overByMinor > 0 && {
                  color: colors.danger,
                }]}>
                  {trip.budgetMinor === null ? 'No recorded limit' :
                    trip.overByMinor > 0 ? 'Over ' + formatPhp(trip.overByMinor) :
                    'Limit ' + formatPhp(trip.budgetMinor)}
                </Text>
              </View>
            </Pressable>
          ))}
        </Card>
      )}

      {summary.purchaseCount === 0 ? (
        <Card>
          <View style={styles.emptyPanel}>
            <AppIcon name="chart-no-axes-column" size={27} color={colors.muted} />
            <Text style={styles.emptyTitle}>No purchases in this period</Text>
            <Text style={[ui.subtitle, { textAlign: 'center' }]}>
              Completed shopping trips will appear here. Try another period to explore older purchases.
            </Text>
          </View>
        </Card>
      ) : (
        <>
          <Card>
            <View style={styles.sectionHeader}>
              <SectionTitle>Spending trend</SectionTitle>
              <Text style={styles.chartHint}>TAP A BAR</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chartScroll}>
              {summary.buckets.map((bucket) => {
                const active = selectedBucket === bucket.id;
                const height = Math.max(4, Math.round(bucket.totalMinor / maxBucket * 88));
                return (
                  <Pressable key={bucket.id} accessibilityRole="button"
                    accessibilityLabel={bucket.label + ': ' + formatPhp(bucket.totalMinor) +
                      ', ' + bucket.purchaseCount + ' trips. Tap to filter.'}
                    accessibilityState={{ selected: active }}
                    onPress={() => chooseBucket(bucket.id)}
                    style={[styles.chartColumn, active && {
                      backgroundColor: colors.surfaceMuted,
                    }]}>
                    <View style={styles.barArea}>
                      <View style={[styles.chartBar, {
                        height,
                        backgroundColor: active ? colors.primaryDeep :
                          bucket.totalMinor > 0 ? colors.primary : colors.track,
                      }]} />
                    </View>
                    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.86}
                      style={[styles.chartLabel, {
                        color: active ? colors.primaryDeep : colors.muted,
                      }]}>{bucket.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {activeBucket && (
              <View style={[styles.selectedHint, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={styles.selectedText}>
                  {activeBucket.label} · {formatPhp(activeBucket.totalMinor)} · {activeBucket.purchaseCount} trips
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Clear selected time period"
                  onPress={() => setSelectedBucket(null)} style={styles.clearSmall}>
                  <AppIcon name="x" size={17} color={colors.primaryDeep} />
                </Pressable>
              </View>
            )}
          </Card>

          <Card>
            <View style={styles.sectionHeader}>
              <SectionTitle>Where it went</SectionTitle>
              {summary.categories.length > 3 && (
                <Pressable accessibilityRole="button" accessibilityLabel="Show all spending categories"
                  onPress={() => setMoreCategories(true)} style={styles.smallButton}>
                  <Text style={styles.link}>See all</Text>
                  <AppIcon name="arrow-up-right" size={15} color={colors.primaryDeep} />
                </Pressable>
              )}
            </View>
            {summary.categories.slice(0, 3).map((category) => (
              <Pressable key={category.name} accessibilityRole="button"
                accessibilityLabel={'Filter to ' + category.name + ', ' + formatPhp(category.totalMinor)}
                accessibilityState={{ selected: selectedCategory === category.name }}
                onPress={() => chooseCategory(category.name)}
                style={[styles.categoryRow, selectedCategory === category.name && {
                  backgroundColor: colors.surfaceMuted,
                }]}>
                <View style={styles.categoryTextRow}>
                  <Text style={styles.categoryName}>{category.name}
                    <Text style={styles.categoryPercent}>  · {Math.round(category.share * 100)}%</Text>
                  </Text>
                  <Text style={styles.categoryAmount}>{formatPhp(category.totalMinor)}</Text>
                </View>
                <View style={[styles.track, { backgroundColor: colors.track }]}>
                  <View style={[styles.fill, {
                    width: ((category.share * 100) + '%') as `${number}%`,
                    backgroundColor: selectedCategory === category.name ? colors.accent : colors.primary,
                  }]} />
                </View>

              </Pressable>
            ))}
          </Card>

          {topCategory && (
            <Card style={styles.topProducts}>
              <View style={styles.sectionHeader}>
                <SectionTitle>Most bought</SectionTitle>
                {summary.products.length > 3 && (
                  <Pressable accessibilityRole="button" accessibilityLabel="Show all products"
                    onPress={() => setMoreProducts(true)} style={styles.smallButton}>
                    <Text style={styles.link}>See all</Text>
                    <AppIcon name="arrow-up-right" size={15} color={colors.primaryDeep} />
                  </Pressable>
                )}
              </View>
              {summary.products.slice(0, 3).map((product, i) => (
                <View key={product.key} style={styles.productRow}>
                  <View style={[styles.rank, { backgroundColor: colors.surfaceMuted }]}>
                    <Text style={styles.rankText}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.productName}>{product.name}</Text>
                    <Text style={ui.label}>{product.quantity} units purchased</Text>
                  </View>
                  <Text style={styles.productAmount}>{formatPhp(product.totalMinor)}</Text>
                </View>
              ))}
            </Card>
          )}
        </>
      )}

      {summary.purchaseCount > 0 && (
        <Card>
          <View style={styles.sectionHeader}>
            <SectionTitle>{hasFilter ? 'Matching purchases' : 'Recent purchases'}</SectionTitle>
            {hasFilter && (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear purchase filters"
                onPress={clearFilters} style={styles.smallButton}>
                <AppIcon name="x" size={15} color={colors.primaryDeep} />
                <Text style={styles.link}>Clear</Text>
              </Pressable>
            )}
          </View>
          {hasFilter && (
            <Text style={ui.label}>
              {selectedCategory ?? 'All categories'}
              {activeBucket ? ' · ' + activeBucket.label : ''} · {formatPhp(totalForFilter)}
            </Text>
          )}
          {drilldown.length === 0 ? (
            <Text style={ui.subtitle}>No purchases match these filters. Clear one to see more.</Text>
          ) : (
            <>
              {drilldown.slice(0, 3).map((entry) => receipt(entry, false))}
              <Pressable accessibilityRole="button" accessibilityLabel="Open purchase details"
                onPress={() => setDetailModal(true)} style={styles.viewDetails}>
                <Text style={styles.link}>View {drilldown.length} {drilldown.length === 1 ? 'purchase' : 'purchases'}</Text>
                <AppIcon name="arrow-up-right" size={17} color={colors.primaryDeep} />
              </Pressable>
            </>
          )}
        </Card>
      )}

      <Modal visible={allTripsOpen} transparent animationType="slide"
        onRequestClose={() => { setAllTripsOpen(false); setSelectedTrip(null); }}>
        <View style={styles.overlay}>
          <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.background }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={ui.kicker}>SHOPPING OCCASIONS</Text>
                <Text style={styles.sheetTitle}>
                  {selectedTripInfo?.label || 'Your trips'}
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close trip details"
                onPress={() => { setAllTripsOpen(false); setSelectedTrip(null); }}
                style={styles.closeButton}>
                <AppIcon name="x" size={22} color={colors.primaryDeep} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalContent}>
              {selectedTripInfo ? (
                <>
                  <Pressable accessibilityRole="button" onPress={() => setSelectedTrip(null)}
                    style={styles.smallButton}>
                    <AppIcon name="arrow-left" color={colors.primaryDeep} size={18}/>
                    <Text style={styles.link}>All trips</Text>
                  </Pressable>
                  <Card>
                    <Text style={ui.label}>ACTUALLY SPENT</Text>
                    <Text style={[styles.tripBigAmount, { color: colors.ink }]}
                      numberOfLines={1} adjustsFontSizeToFit>
                      {formatPhp(selectedTripInfo.spentMinor)}
                    </Text>
                    <Text style={ui.label}>
                      {selectedTripInfo.budgetMinor === null ? 'No budget recorded for this trip' :
                        'Planned limit ' + formatPhp(selectedTripInfo.budgetMinor)}
                    </Text>
                    {selectedTripInfo.budgetMinor !== null && (
                      <Text style={{ color: selectedTripInfo.overByMinor ? colors.danger : colors.primaryDeep,
                        fontWeight: '900' }}>
                        {selectedTripInfo.overByMinor ?
                          formatPhp(selectedTripInfo.overByMinor) + ' over limit' :
                          formatPhp(selectedTripInfo.remainingMinor ?? 0) + ' remaining'}
                      </Text>
                    )}
                  </Card>
                  {selectedTripPurchases.length === 0 ? (
                    <Card><Text style={ui.subtitle}>No completed purchases for this trip yet.</Text></Card>
                  ) : selectedTripPurchases.map((purchase) => (
                    <Card key={purchase.id}>
                      {receipt({
                        purchaseId: purchase.id, purchasedAt: purchase.purchasedAt,
                        amountMinor: purchase.totalMinor, items: purchase.items,
                      }, true)}
                    </Card>
                  ))}
                </>
              ) : tripSummaries.map((trip) => (
                <Pressable key={trip.id} accessibilityRole="button"
                  accessibilityLabel={'Open trip ' + trip.label}
                  style={[styles.optionRow, { backgroundColor: colors.surface }]}
                  onPress={() => setSelectedTrip(trip.id)}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.tripName}>{trip.label}</Text>
                    <Text style={ui.label}>
                      {new Date(trip.createdAt).toLocaleDateString('en-PH')}
                      {' · '}{trip.checkouts} checkouts · {trip.status}
                    </Text>
                    {trip.overByMinor > 0 &&
                      <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '800' }}>
                        {formatPhp(trip.overByMinor)} over budget
                      </Text>}
                  </View>
                  <Text style={styles.tripAmount}>{formatPhp(trip.spentMinor)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>

      <Modal visible={detailModal} transparent animationType="slide"
        onRequestClose={() => setDetailModal(false)}>
        <View style={styles.overlay}>
          <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.background }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <View style={styles.sheetHeadingContent}>
                <Text style={ui.kicker}>COMPLETED PURCHASES</Text>
                <Text style={styles.sheetTitle} numberOfLines={1} adjustsFontSizeToFit>
                  {formatPhp(totalForFilter)}
                </Text>
                <Text style={ui.label}>{drilldown.length} matching shopping trips</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close purchase details"
                onPress={() => setDetailModal(false)} style={styles.closeButton}>
                <AppIcon name="x" color={colors.primaryDeep} size={22} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalContent}>
              {drilldown.map((entry) => (
                <Card key={entry.purchaseId}>
                  {receipt(entry, true)}
                </Card>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>

      <Modal visible={moreCategories || moreProducts} transparent animationType="slide"
        onRequestClose={() => { setMoreCategories(false); setMoreProducts(false); }}>
        <View style={styles.overlay}>
          <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.background }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Text style={styles.sheetTitle}>{moreCategories ? 'All categories' : 'Most bought products'}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close list"
                onPress={() => { setMoreCategories(false); setMoreProducts(false); }}
                style={styles.closeButton}>
                <AppIcon name="x" color={colors.primaryDeep} size={22} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalContent}>
              {moreCategories ? summary.categories.map((cat) => (
                <Pressable key={cat.name} accessibilityRole="button"
                  accessibilityLabel={'Filter to category ' + cat.name}
                  onPress={() => chooseCategory(cat.name)}
                  style={[styles.optionRow, { backgroundColor: colors.surface }]}>
                  <Text style={styles.categoryName}>{cat.name}</Text>
                  <Text style={styles.categoryAmount}>{formatPhp(cat.totalMinor)}</Text>
                </Pressable>
              )) : summary.products.map((product) => (
                <View key={product.key} style={[styles.optionRow, { backgroundColor: colors.surface }]}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={ui.label}>{product.quantity} units purchased</Text>
                  </View>
                  <Text style={styles.productAmount}>{formatPhp(product.totalMinor)}</Text>
                </View>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </Screen>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  tripBigAmount: { fontSize: 28, fontWeight: '900', lineHeight: 37 },
  tripRow: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 64,
    borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8 },
  tripIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center',
    justifyContent: 'center' },
  tripRowDetails: { flex: 1, gap: 4, minWidth: 0 },
  tripName: { color: colors.ink, fontWeight: '800', fontSize: 13 },
  tripAmount: { color: colors.primaryDeep, fontWeight: '900', fontSize: 13 },
  tripDelta: { color: colors.muted, fontSize: 11, fontWeight: '800' },
  header: { flexDirection: 'row', alignItems: 'center' },
  headerIcon: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  periodTabs: { flexDirection: 'row', borderRadius: 15, padding: 4, gap: 4 },
  periodTab: { minHeight: 43, flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: 12 },
  periodText: { fontWeight: '900', fontSize: 13 },
  // Receipt-inspired, deliberately distinct from the white data cards.
  hero: { padding: 16, gap: 10, backgroundColor: colors.hero, borderColor: colors.hero },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroTitleStack: { flex: 1, gap: 7, minWidth: 0 },
  heroEyebrow: { color: colors.heroMuted, fontSize: 10, fontWeight: '900', letterSpacing: 1.1 },
  heroAmount: { color: colors.heroText, fontWeight: '900', fontSize: 32, lineHeight: 42, letterSpacing: -1.1 },
  heroReceipt: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center',
    borderRadius: 14, backgroundColor: '#FFFFFF18' },
  heroDivider: { borderBottomWidth: 1, borderStyle: 'dashed', borderColor: '#78937C66' },
  heroBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  tripBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tripCount: { color: colors.heroText, fontSize: 12, fontWeight: '800' },
  changeRow: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  changeText: { fontWeight: '800', fontSize: 11 },
  changeNeutral: { color: colors.heroMuted, fontSize: 11, flexShrink: 1 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  chartHint: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  // The default month/day labels need real text width and side breathing room.
  chartScroll: { gap: 4, paddingVertical: 6, paddingHorizontal: 8 },
  chartColumn: { width: 56, minHeight: 123, padding: 2, borderRadius: 10, alignItems: 'center',
    justifyContent: 'flex-end', gap: 7 },
  barArea: { height: 89, width: 30, justifyContent: 'flex-end', alignItems: 'center' },
  chartBar: { width: 25, borderTopLeftRadius: 7, borderTopRightRadius: 7 },
  chartLabel: { fontSize: 10, fontWeight: '700', width: 56, textAlign: 'center' },
  selectedHint: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingLeft: 10 },
  selectedText: { color: colors.primaryDeep, fontSize: 12, fontWeight: '700', flex: 1 },
  clearSmall: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  categoryRow: { borderRadius: 12, minHeight: 54, paddingVertical: 6, paddingHorizontal: 8, gap: 5 },
  categoryTextRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  categoryName: { flex: 1, color: colors.ink, fontSize: 13, fontWeight: '800' },
  categoryAmount: { color: colors.primaryDeep, fontSize: 13, fontWeight: '800' },
  categoryPercent: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  track: { height: 6, borderRadius: 6, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 6 },
  topProducts: { gap: 4 },
  productRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 10 },
  rank: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rankText: { color: colors.primaryDeep, fontWeight: '900' },
  productName: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  productAmount: { color: colors.primaryDeep, fontSize: 12, fontWeight: '800' },
  smallButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  link: { color: colors.primaryDeep, fontSize: 12, fontWeight: '800' },
  // Receipt header and item details are independent vertical rows. This avoids
  // React Native flex-wrap squeezing peso amounts against long product names.
  receiptRow: { gap: 10 },
  receiptHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  receiptHeaderDetails: { flex: 1, minWidth: 0, gap: 3 },
  receiptIcon: { width: 37, height: 37, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  receiptDate: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  receiptAmount: { color: colors.primaryDeep, fontSize: 13, fontWeight: '900', flexShrink: 1,
    textAlign: 'right', lineHeight: 21, minWidth: 74 },
  receiptItems: { borderTopWidth: 1, paddingTop: 10, gap: 13 },
  receiptLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 48 },
  receiptLineContent: { flex: 1, minWidth: 0, gap: 5 },
  lineName: { color: colors.ink, fontSize: 13, lineHeight: 19, fontWeight: '700',
    flexShrink: 1 },
  // Item amount has its own line below the (possibly wrapped) product name.
  // On narrow screens or with large fonts it wraps below the quantity label.
  lineMeta: { flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', flexWrap: 'wrap', columnGap: 10, rowGap: 3 },
  lineQuantity: { color: colors.muted, fontSize: 12, lineHeight: 18, flexShrink: 1 },
  linePrice: { color: colors.primaryDeep, fontSize: 13, lineHeight: 20, fontWeight: '900',
    textAlign: 'right', minHeight: 20 },
  viewDetails: { flexDirection: 'row', minHeight: 44, justifyContent: 'center', alignItems: 'center', gap: 7 },
  emptyPanel: { paddingVertical: 12, alignItems: 'center', gap: 9 },
  emptyTitle: { color: colors.ink, fontWeight: '900', fontSize: 16 },
  overlay: { flex: 1, backgroundColor: '#06140C9C', justifyContent: 'flex-end' },
  sheet: { maxHeight: '83%', minHeight: '35%', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    overflow: 'hidden' },
  sheetHeader: { paddingHorizontal: 17, paddingTop: 15, paddingBottom: 14,
    borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  sheetHeadingContent: { flex: 1, minWidth: 0, gap: 3, paddingVertical: 2 },
  // Never set flex:1 on the total Text: it collapses its line height in the
  // column and clips the amount against the matching-trip label on Android.
  sheetTitle: { fontSize: 26, lineHeight: 35, fontWeight: '900', color: colors.ink,
    flexShrink: 1, includeFontPadding: true },
  closeButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  modalContent: { padding: 14, paddingBottom: 28, gap: 9 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 55,
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14 },
});
