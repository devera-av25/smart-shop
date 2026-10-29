import { supabase } from '@/lib/supabase';
import {
  buildSpendingInsights, type InsightsPeriod, type InsightsReport,
} from './insights-analytics';
import type { ShoppingTrip, CartItem, Purchase } from './ShopContext';

export type TripSummary = ShoppingTrip & { spentMinor: number; checkoutCount: number };
export type Receipt = {
  id: string;
  tripId: string;
  tripName: string | null;
  purchasedAt: string;
  amountMinor: number;
  matchedItems: CartItem[];
};
export type Cursor = { at: string; id: string };

const PAGE_SIZE = 20;

function client() {
  if (!supabase) throw new Error('Connect to Supabase to load shopping history');
  return supabase;
}

export async function fetchTripPage(
  query = '', status: 'all' | 'active' | 'completed' = 'all',
  cursor: Cursor | null = null, limit = PAGE_SIZE,
): Promise<{ trips: TripSummary[]; next: Cursor | null }> {
  const { data, error } = await client().rpc('list_trip_summaries', {
    p_search: query, p_status: status,
    p_before_at: cursor?.at ?? null, p_before_id: cursor?.id ?? null,
    p_limit: Math.min(50, limit + 1),
  });
  if (error) throw error;
  const rows = (data ?? []) as {
    id: string; name: string | null; status: ShoppingTrip['status'];
    budget_minor: number; created_at: string;
    spent_minor: number; checkout_count: number;
  }[];
  const entries: TripSummary[] = rows.slice(0, limit).map((row) => ({
    id: row.id, name: row.name, status: row.status,
    budgetMinor: Number(row.budget_minor), createdAt: row.created_at,
    spentMinor: Number(row.spent_minor), checkoutCount: Number(row.checkout_count),
  }));
  const last = entries.at(-1);
  return {
    trips: entries,
    next: rows.length > limit && last ? { at: last.createdAt, id: last.id } : null,
  };
}

export async function fetchReceiptPage(
  tripId: string | null = null,
  period: InsightsPeriod = 'all',
  category: string | null = null,
  cursor: Cursor | null = null,
  limit = PAGE_SIZE,
): Promise<{ receipts: Receipt[]; next: Cursor | null }> {
  const { data, error } = await client().rpc('list_purchase_receipts', {
    p_trip_id: tripId, p_period: period, p_category: category,
    p_before_at: cursor?.at ?? null, p_before_id: cursor?.id ?? null,
    p_limit: Math.min(50, limit + 1),
  });
  if (error) throw error;
  const rows = (Array.isArray(data) ? data : []) as Receipt[];
  const entries = rows.slice(0, limit).map((receipt) => ({
    ...receipt, amountMinor: Number(receipt.amountMinor),
    matchedItems: receipt.matchedItems.map((item) => ({
      ...item, unitPriceMinor: Number(item.unitPriceMinor),
    })),
  }));
  const last = entries.at(-1);
  return {
    receipts: entries,
    next: rows.length > limit && last ? { at: last.purchasedAt, id: last.id } : null,
  };
}

export async function fetchInsightsOverview(
  tripId: string | null, period: InsightsPeriod, category: string | null,
): Promise<InsightsReport> {
  const { data, error } = await client().rpc('get_spending_overview', {
    p_trip_id: tripId, p_period: period, p_category: category,
  });
  if (error) throw error;
  if (!data || typeof data !== 'object') throw new Error('Spending overview is unavailable');
  const result = data as {
    totalMinor: number; previousMinor: number | null; checkoutCount: number;
    averageCheckoutMinor: number;
    categories: { name: string; amountMinor: number; share: number }[];
    products: { key: string; name: string; category: string; amountMinor: number; quantity: number }[];
    buckets: { index: number; amountMinor: number }[];
  };
  const shell = buildSpendingInsights([], tripId, period, category);
  const bucketAmounts = new Map(result.buckets.map((b) => [Number(b.index), Number(b.amountMinor)]));
  const count = shell.trend.length;
  return {
    ...shell,
    totalMinor: Number(result.totalMinor),
    previousMinor: result.previousMinor === null ? null : Number(result.previousMinor),
    checkoutCount: Number(result.checkoutCount),
    averageCheckoutMinor: Number(result.averageCheckoutMinor),
    changePercent: result.previousMinor === null || Number(result.previousMinor) === 0
      ? null : Math.round((Number(result.totalMinor) - Number(result.previousMinor)) /
          Number(result.previousMinor) * 100),
    categories: (result.categories ?? []).map((c) => ({
      name: c.name, amountMinor: Number(c.amountMinor), share: Number(c.share),
    })),
    products: (result.products ?? []).map((p) => ({
      ...p, amountMinor: Number(p.amountMinor), quantity: Number(p.quantity),
    })),
    recentCheckouts: [],
    trend: shell.trend.map((point, index) => ({
      ...point, amountMinor: bucketAmounts.get(period === 'all' ? count - 1 - index : index) ?? 0,
    })),
  };
}

export function receiptToPurchase(receipt: Receipt): Purchase {
  return {
    id: receipt.id, tripId: receipt.tripId,
    purchasedAt: receipt.purchasedAt, totalMinor: receipt.amountMinor,
    items: receipt.matchedItems,
  };
}
