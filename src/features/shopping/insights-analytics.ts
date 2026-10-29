// Pure, centavo-based reporting helpers; no Supabase calls or React dependencies.
export type InsightsPeriod = '7d' | '30d' | '90d' | 'all';

export type InsightsItem = {
  name: string;
  category: string;
  quantity: number;
  unitPriceMinor: number;
};

export type InsightsPurchase = {
  id: string;
  tripId?: string;
  purchasedAt: string;
  totalMinor: number;
  items: readonly InsightsItem[];
};

export type InsightCategory = { name: string; amountMinor: number; share: number };
export type InsightProduct = {
  key: string; name: string; category: string; amountMinor: number; quantity: number;
};
export type InsightCheckout = {
  id: string; tripId?: string; purchasedAt: string; amountMinor: number;
  matchedItems: readonly InsightsItem[];
};
export type InsightTrendPoint = { key: string; label: string; amountMinor: number };
export type InsightTripSummary = {
  id: string; name: string | null; status: string; budgetMinor: number;
  spentMinor: number; overMinor: number; checkoutCount: number;
};

export type InsightsReport = {
  totalMinor: number;
  previousMinor: number | null;
  changePercent: number | null;
  checkoutCount: number;
  averageCheckoutMinor: number;
  categories: InsightCategory[];
  products: InsightProduct[];
  recentCheckouts: InsightCheckout[];
  trend: InsightTrendPoint[];
  trendCaption: string;
};

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
function shiftDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}
function dayLabel(date: Date): string {
  return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}
function monthLabel(date: Date): string {
  return date.toLocaleDateString('en-PH', { month: 'short', year: '2-digit' });
}

export function getInsightsWindow(period: InsightsPeriod, now: Date = new Date()) {
  const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : null;
  if (days === null) return { start: null, end: null, previousStart: null, previousEnd: null };
  const today = startOfDay(now);
  const start = shiftDays(today, 1 - days);
  const end = shiftDays(today, 1);
  return { start, end, previousStart: shiftDays(start, -days), previousEnd: start };
}

function amountForCategory(purchase: InsightsPurchase, category: string | null): number {
  if (category === null) return purchase.totalMinor;
  return purchase.items
    .filter((item) => item.category === category)
    .reduce((sum, item) => sum + item.quantity * item.unitPriceMinor, 0);
}

function inWindow(date: Date, start: Date | null, end: Date | null): boolean {
  return (!start || date >= start) && (!end || date < end);
}

export function buildSpendingInsights(
  purchases: readonly InsightsPurchase[],
  tripId: string | null,
  period: InsightsPeriod,
  category: string | null = null,
  now: Date = new Date(),
): InsightsReport {
  const window = getInsightsWindow(period, now);
  const scoped = purchases.filter((purchase) => tripId === null || purchase.tripId === tripId);
  const dated = scoped.map((purchase) => ({ purchase, date: new Date(purchase.purchasedAt) }))
    .filter(({ date }) => !Number.isNaN(date.getTime()));
  const current = dated.filter(({ date }) => inWindow(date, window.start, window.end));
  const previous = window.previousStart
    ? dated.filter(({ date }) => inWindow(date, window.previousStart, window.previousEnd))
    : [];

  const recentCheckouts = current.map(({ purchase }) => ({
    id: purchase.id, tripId: purchase.tripId, purchasedAt: purchase.purchasedAt,
    amountMinor: amountForCategory(purchase, category),
    matchedItems: purchase.items.filter((item) => category === null || item.category === category),
  })).filter((entry) => entry.amountMinor > 0)
    .sort((a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime());
  const totalMinor = recentCheckouts.reduce((sum, row) => sum + row.amountMinor, 0);
  const previousMinor = window.previousStart
    ? previous.reduce((sum, { purchase }) => sum + amountForCategory(purchase, category), 0)
    : null;
  const changePercent = previousMinor === null || previousMinor === 0
    ? null : Math.round(((totalMinor - previousMinor) / previousMinor) * 100);

  // Category shares always use all confirmed item snapshots in the selected
  // period/scope, even when a category is selected for the drill-down.
  const categoryMap = new Map<string, number>();
  const productMap = new Map<string, InsightProduct>();
  for (const { purchase } of current) {
    for (const item of purchase.items) {
      const cost = item.unitPriceMinor * item.quantity;
      if (cost <= 0) continue;
      categoryMap.set(item.category, (categoryMap.get(item.category) ?? 0) + cost);
      if (category !== null && category !== item.category) continue;
      const key = item.name.trim().toLocaleLowerCase() + '|' + item.category.toLocaleLowerCase();
      const existing = productMap.get(key);
      if (existing) {
        existing.amountMinor += cost;
        existing.quantity += item.quantity;
      } else {
        productMap.set(key, {
          key, name: item.name, category: item.category,
          amountMinor: cost, quantity: item.quantity,
        });
      }
    }
  }
  const overallCategoryTotal = [...categoryMap.values()].reduce((sum, value) => sum + value, 0);
  const categories = [...categoryMap.entries()].map(([name, amountMinor]) => ({
    name, amountMinor,
    share: overallCategoryTotal > 0 ? amountMinor / overallCategoryTotal : 0,
  })).sort((a, b) => b.amountMinor - a.amountMinor || a.name.localeCompare(b.name));
  const products = [...productMap.values()]
    .sort((a, b) => b.amountMinor - a.amountMinor || a.name.localeCompare(b.name));

  // A compact column chart: 7 daily bins, six 5-day/15-day bins, or the
  // last six calendar months. "All" totals still include older purchases.
  const trend: InsightTrendPoint[] = [];
  if (period === 'all') {
    const today = startOfDay(now);
    for (let offset = 5; offset >= 0; offset--) {
      const start = new Date(today.getFullYear(), today.getMonth() - offset, 1);
      const end = new Date(today.getFullYear(), today.getMonth() - offset + 1, 1);
      const amountMinor = dated.filter(({ date }) => inWindow(date, start, end))
        .reduce((sum, { purchase }) => sum + amountForCategory(purchase, category), 0);
      trend.push({ key: start.toISOString(), label: monthLabel(start), amountMinor });
    }
  } else {
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
    const size = period === '7d' ? 1 : period === '30d' ? 5 : 15;
    const start = window.start!;
    for (let i = 0; i < days / size; i++) {
      const binStart = shiftDays(start, i * size);
      const binEnd = shiftDays(binStart, size);
      const amountMinor = current.filter(({ date }) => inWindow(date, binStart, binEnd))
        .reduce((sum, { purchase }) => sum + amountForCategory(purchase, category), 0);
      trend.push({
        key: binStart.toISOString(),
        label: period === '7d' ? binStart.toLocaleDateString('en-PH', { weekday: 'short' }) : dayLabel(binStart),
        amountMinor,
      });
    }
  }

  return {
    totalMinor, previousMinor, changePercent, checkoutCount: recentCheckouts.length,
    averageCheckoutMinor: recentCheckouts.length ? Math.round(totalMinor / recentCheckouts.length) : 0,
    categories, products, recentCheckouts, trend,
    trendCaption: period === 'all' ? 'Last 6 months · All-time totals above include older purchases'
      : period === '7d' ? 'Daily confirmed spending' : period === '30d' ? 'Five-day spending groups' : '15-day spending groups',
  };
}

export function summarizeTripBudgets(
  trips: readonly { id: string; name: string | null; status: string; budgetMinor: number }[],
  purchases: readonly InsightsPurchase[],
): InsightTripSummary[] {
  const totals = new Map<string, { spentMinor: number; checkoutCount: number }>();
  for (const purchase of purchases) {
    if (!purchase.tripId) continue;
    const current = totals.get(purchase.tripId) ?? { spentMinor: 0, checkoutCount: 0 };
    current.spentMinor += purchase.totalMinor;
    current.checkoutCount += 1;
    totals.set(purchase.tripId, current);
  }
  return trips.map((trip) => {
    const totalsForTrip = totals.get(trip.id) ?? { spentMinor: 0, checkoutCount: 0 };
    return {
      id: trip.id, name: trip.name, status: trip.status,
      budgetMinor: trip.budgetMinor,
      spentMinor: totalsForTrip.spentMinor, checkoutCount: totalsForTrip.checkoutCount,
      overMinor: Math.max(0, totalsForTrip.spentMinor - trip.budgetMinor),
    };
  });
}
