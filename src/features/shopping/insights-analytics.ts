import { normalizeItemName } from './cart-duplicates.ts';

export type InsightsPeriod = '7d' | '30d' | '90d' | 'all';
export type InsightLine = {
  id: string; name: string; category: string; unitPriceMinor: number; quantity: number;
  imagePath?: string | null; localUri?: string | null;
};
export type InsightPurchase = {
  id: string; purchasedAt: string; totalMinor: number; items: readonly InsightLine[];
};
export type InsightBucket = {
  id: string; label: string; start: number; end: number; totalMinor: number; purchaseCount: number;
};
export type InsightCategory = { name: string; totalMinor: number; quantity: number; share: number };
export type InsightProduct = { key: string; name: string; quantity: number; totalMinor: number };
export type InsightSummary = {
  period: InsightsPeriod; periodLabel: string; start: number; end: number;
  totalMinor: number; purchaseCount: number; previousTotalMinor: number | null;
  changePercent: number | null; categories: InsightCategory[]; products: InsightProduct[];
  buckets: InsightBucket[]; purchases: InsightPurchase[];
};
export type InsightDrilldown = {
  purchaseId: string; purchasedAt: string; amountMinor: number; items: InsightLine[];
};

function localMidnight(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}
function addDays(value: Date, count: number): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate() + count);
}
function addMonths(value: Date, count: number): Date {
  return new Date(value.getFullYear(), value.getMonth() + count, 1);
}
function dayLabel(value: Date): string {
  return value.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}
function periodDays(period: InsightsPeriod): number | null {
  return period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : null;
}

export function buildInsights(
  purchases: readonly InsightPurchase[], period: InsightsPeriod, now = new Date(),
): InsightSummary {
  const today = localMidnight(now);
  const end = addDays(today, 1).getTime();
  const days = periodDays(period);
  const allValid = purchases.filter((entry) => {
    const at = Date.parse(entry.purchasedAt);
    return Number.isFinite(at) && at < end &&
      Number.isSafeInteger(entry.totalMinor) && entry.totalMinor >= 0;
  });
  const earliest = allValid.reduce((min, p) => Math.min(min, Date.parse(p.purchasedAt)), end);
  const start = days === null
    ? earliest === end ? today.getTime() : localMidnight(new Date(earliest)).getTime()
    : addDays(today, 1 - days).getTime();
  const selected = allValid.filter((p) => Date.parse(p.purchasedAt) >= start)
    .sort((a,b) => Date.parse(b.purchasedAt) - Date.parse(a.purchasedAt));
  const totalMinor = selected.reduce((sum,p) => sum + p.totalMinor, 0);
  const priorStart = days === null ? null : addDays(new Date(start), -days).getTime();
  const previous = priorStart === null ? [] : allValid.filter((p) => {
    const at = Date.parse(p.purchasedAt);
    return at >= priorStart && at < start;
  });
  const previousTotalMinor = days === null || previous.length === 0
    ? null : previous.reduce((sum,p) => sum + p.totalMinor, 0);
  const changePercent = previousTotalMinor === null || previousTotalMinor === 0
    ? null : (totalMinor - previousTotalMinor) / previousTotalMinor * 100;

  const categoryMap = new Map<string, { amount: number; quantity: number }>();
  const productMap = new Map<string, InsightProduct>();
  for (const purchase of selected) for (const item of purchase.items) {
    if (!Number.isSafeInteger(item.unitPriceMinor) || item.unitPriceMinor < 0 ||
        !Number.isSafeInteger(item.quantity) || item.quantity < 1) continue;
    const amount = item.unitPriceMinor * item.quantity;
    const category = item.category || 'Other';
    const value = categoryMap.get(category) ?? { amount: 0, quantity: 0 };
    value.amount += amount;
    value.quantity += item.quantity;
    categoryMap.set(category, value);

    const key = normalizeItemName(item.name);
    if (!key) continue;
    const existing = productMap.get(key);
    if (existing) { existing.quantity += item.quantity; existing.totalMinor += amount; }
    else productMap.set(key, { key, name: item.name, quantity: item.quantity, totalMinor: amount });
  }
  const itemTotal = [...categoryMap.values()].reduce((sum, v) => sum + v.amount, 0);
  const categories = [...categoryMap.entries()].map(([name, value]) => ({
    name, totalMinor: value.amount, quantity: value.quantity,
    share: itemTotal > 0 ? value.amount / itemTotal : 0,
  })).sort((a,b) => b.totalMinor - a.totalMinor || a.name.localeCompare(b.name));
  const products = [...productMap.values()]
    .sort((a,b) => b.quantity - a.quantity || b.totalMinor - a.totalMinor ||
      a.name.localeCompare(b.name));

  const ranges: { id: string; label: string; start: number; end: number }[] = [];
  if (days !== null) {
    const width = days === 7 ? 1 : 7;
    for (let n = 0; n < days; n += width) {
      const a = addDays(new Date(start), n);
      const b = addDays(new Date(start), Math.min(days, n + width));
      ranges.push({ id: String(a.getTime()), label: dayLabel(a),
        start: a.getTime(), end: b.getTime() });
    }
  } else {
    const first = new Date(start);
    const months = (today.getFullYear() - first.getFullYear()) * 12 +
      today.getMonth() - first.getMonth();
    if (months <= 15) {
      let cursor = new Date(first.getFullYear(), first.getMonth(), 1);
      while (cursor.getTime() < end) {
        const next = addMonths(cursor, 1);
        ranges.push({
          id: String(cursor.getTime()), start: cursor.getTime(), end: next.getTime(),
          label: cursor.toLocaleDateString('en-PH', { month: 'short' }) +
            (months >= 12 ? ' ' + String(cursor.getFullYear()).slice(-2) : ''),
        });
        cursor = next;
      }
    } else {
      for (let year = first.getFullYear(); year <= today.getFullYear(); year++) {
        const a = new Date(year, 0, 1).getTime();
        ranges.push({ id: String(a), label: String(year), start: a,
          end: new Date(year + 1, 0, 1).getTime() });
      }
    }
  }
  const buckets = ranges.map((range) => {
    const matching = selected.filter((p) => {
      const at = Date.parse(p.purchasedAt);
      return at >= range.start && at < range.end;
    });
    return { ...range, totalMinor: matching.reduce((sum,p) => sum + p.totalMinor, 0),
      purchaseCount: matching.length };
  });
  return { period, periodLabel: days === null ? 'All time' : 'Last ' + days + ' days',
    start, end, totalMinor, purchaseCount: selected.length, previousTotalMinor,
    changePercent, categories, products, buckets, purchases: selected };
}

// Filter only completed purchase lines; category-specific receipt totals are
// line totals rather than the entire receipt amount.
export function filterInsightPurchases(
  summary: InsightSummary, category: string | null = null, bucketId: string | null = null,
): InsightDrilldown[] {
  const bucket = summary.buckets.find((b) => b.id === bucketId);
  return summary.purchases.flatMap((p) => {
    const date = Date.parse(p.purchasedAt);
    if (bucket && (date < bucket.start || date >= bucket.end)) return [];
    const items = category
      ? p.items.filter((item) => (item.category || 'Other') === category)
      : [...p.items];
    if (category && items.length === 0) return [];
    return [{ purchaseId: p.id, purchasedAt: p.purchasedAt,
      amountMinor: category
        ? items.reduce((sum,item) => sum + item.quantity * item.unitPriceMinor, 0)
        : p.totalMinor, items }];
  });
}
