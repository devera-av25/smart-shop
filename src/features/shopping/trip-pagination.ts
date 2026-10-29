// Stable, deterministic demo pagination with the same filter contract as the
// paginated Supabase RPC. Real accounts always page on the database.
export type TripStatusFilter = 'all' | 'active' | 'completed';
export const TRIPS_PER_PAGE = 5;

type TripInput = {
  id: string;
  name: string | null;
  status: 'active' | 'completed' | 'cancelled';
  budgetMinor: number;
  createdAt: string;
};
type PurchaseInput = { tripId?: string; totalMinor: number };
export type TripPageRow = TripInput & { spentMinor: number; checkoutCount: number };

export function paginateDemoTrips(
  trips: readonly TripInput[],
  purchases: readonly PurchaseInput[],
  search: string,
  status: TripStatusFilter,
  index: number,
  pageSize = TRIPS_PER_PAGE,
): { items: TripPageRow[]; hasNext: boolean } {
  if (!Number.isInteger(index) || index < 0 || !Number.isInteger(pageSize) || pageSize <= 0) {
    throw new Error('Invalid page');
  }
  const needle = search.trim().toLocaleLowerCase();
  const totals = new Map<string, { amount: number; count: number }>();
  for (const purchase of purchases) {
    if (!purchase.tripId) continue;
    const value = totals.get(purchase.tripId) ?? { amount: 0, count: 0 };
    value.amount += purchase.totalMinor;
    value.count++;
    totals.set(purchase.tripId, value);
  }
  const sorted = trips.filter((trip) =>
    (status === 'all' || trip.status === status) &&
    (!needle || (trip.name || '').toLocaleLowerCase().includes(needle)),
  ).sort((a, b) => {
    const difference = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    return difference || b.id.localeCompare(a.id);
  });
  const start = index * pageSize;
  const items = sorted.slice(start, start + pageSize).map((trip) => ({
    ...trip,
    spentMinor: totals.get(trip.id)?.amount ?? 0,
    checkoutCount: totals.get(trip.id)?.count ?? 0,
  }));
  return { items, hasNext: sorted.length > start + pageSize };
}

export function shouldCaptureTripSwipe(dx: number, dy: number): boolean {
  return Math.abs(dx) > 22 && Math.abs(dx) > 1.7 * Math.abs(dy);
}

export function tripSwipeDirection(dx: number, dy: number): 'next' | 'previous' | null {
  if (Math.abs(dx) < 65 || !shouldCaptureTripSwipe(dx, dy)) return null;
  return dx < 0 ? 'next' : 'previous';
}
