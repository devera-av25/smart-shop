import type { Purchase, ShoppingTrip } from './ShopContext';

export type TripSpending = {
  id: string;
  label: string;
  status: ShoppingTrip['status'];
  createdAt: string;
  completedAt: string | null;
  budgetMinor: number | null;
  spentMinor: number;
  checkouts: number;
  overByMinor: number;
  remainingMinor: number | null;
};

export function summarizeTrips(
  trips: readonly ShoppingTrip[],
  purchases: readonly Pick<Purchase,'tripId'|'totalMinor'>[],
): TripSpending[] {
  const byTrip = new Map<string,{spent:number;checkouts:number}>();
  for (const purchase of purchases) {
    if (!purchase.tripId || !Number.isSafeInteger(purchase.totalMinor) ||
        purchase.totalMinor < 0) continue;
    const s=byTrip.get(purchase.tripId)??{spent:0,checkouts:0};
    s.spent+=purchase.totalMinor;
    s.checkouts+=1;
    byTrip.set(purchase.tripId,s);
  }
  return trips.map((trip) => {
    const actual=byTrip.get(trip.id)??{spent:0,checkouts:0};
    return {
      id:trip.id, label:trip.label||'Shopping trip', status:trip.status,
      createdAt:trip.createdAt, completedAt:trip.completedAt,
      budgetMinor:trip.budgetMinor,
      spentMinor:actual.spent, checkouts:actual.checkouts,
      overByMinor:trip.budgetMinor===null?0:Math.max(0,actual.spent-trip.budgetMinor),
      remainingMinor:trip.budgetMinor===null?null:trip.budgetMinor-actual.spent,
    };
  }).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
}
