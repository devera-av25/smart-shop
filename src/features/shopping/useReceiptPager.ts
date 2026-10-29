import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchReceiptPage, type Cursor, type Receipt } from './shopping-queries';
import { paginateDemoReceipts, HISTORY_PAGE_SIZE } from './receipt-pagination';
import type { Purchase, ShoppingTrip } from './ShopContext';

export type ReceiptPagerOptions = {
  enabled: boolean;
  cloudMode: boolean;
  userId: string | null;
  purchases: readonly Purchase[];
  trips: readonly ShoppingTrip[];
};

export function useReceiptPager({
  enabled, cloudMode, userId, purchases, trips,
}: ReceiptPagerOptions) {
  const [items, setItems] = useState<Receipt[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [nextCursor, setNextCursor] = useState<Cursor | null>(null);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const cursors = useRef<(Cursor | null)[]>([null]);
  const sequence = useRef(0);
  const key = JSON.stringify([enabled, cloudMode, userId]);

  const loadPage = useCallback(async (index: number, before: Cursor | null) => {
    const request = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      if (cloudMode && !userId) {
        if (request === sequence.current) {
          setItems([]);
          setHasNextPage(false);
          setNextCursor(null);
          setLoadedKey(null);
        }
        return;
      }
      let rows: Receipt[];
      let hasNext: boolean;
      let cursor: Cursor | null = null;
      if (cloudMode) {
        // Six rows requested; five displayed. Supabase performs the sorting
        // and filtering, so histories do not accumulate on the device.
        const response = await fetchReceiptPage(null, 'all', null, before, HISTORY_PAGE_SIZE);
        rows = response.receipts;
        cursor = response.next;
        hasNext = cursor !== null;
      } else {
        const demoRows: Receipt[] = purchases.map((purchase) => ({
          id: purchase.id,
          tripId: purchase.tripId || '',
          tripName: trips.find((trip) => trip.id === purchase.tripId)?.name ?? null,
          purchasedAt: purchase.purchasedAt,
          amountMinor: purchase.totalMinor,
          matchedItems: purchase.items,
        }));
        const response = paginateDemoReceipts(demoRows, index);
        rows = response.items;
        hasNext = response.hasNext;
      }
      if (request !== sequence.current) return;
      setItems(rows);
      setPageIndex(index);
      setNextCursor(cursor);
      setHasNextPage(hasNext);
      setLoadedKey(key);
    } catch (problem) {
      if (request === sequence.current) {
        setError(problem instanceof Error ? problem.message : 'Could not load shopping history');
      }
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [cloudMode, userId, purchases, trips, key]);

  useEffect(() => {
    cursors.current = [null];
    setPageIndex(0);
    setNextCursor(null);
    setHasNextPage(false);
    setItems([]);
    setLoadedKey(null);
    if (enabled) void loadPage(0, null);
    else { ++sequence.current; setLoading(false); setError(null); }
    return () => { sequence.current++; };
  }, [enabled, loadPage]);

  // Always hide a previous account's cached receipt data immediately on an
  // account switch, even before the load effect has had time to run.
  const ownsPage = enabled && loadedKey === key && (!cloudMode || userId !== null);
  const visibleItems = ownsPage ? items : [];
  const hasPrevious = ownsPage && pageIndex > 0;
  const hasNext = ownsPage && hasNextPage;

  function nextPage() {
    if (!hasNext || loading) return;
    cursors.current[pageIndex + 1] = nextCursor;
    void loadPage(pageIndex + 1, nextCursor);
  }

  function previousPage() {
    if (!hasPrevious || loading) return;
    const index = pageIndex - 1;
    void loadPage(index, cursors.current[index] ?? null);
  }

  function retry() {
    if (!enabled || loading) return;
    void loadPage(pageIndex, cursors.current[pageIndex] ?? null);
  }

  return {
    items: visibleItems, ready: ownsPage, page: pageIndex + 1, loading, error,
    hasNext, hasPrevious, nextPage, previousPage, retry,
  };
}
