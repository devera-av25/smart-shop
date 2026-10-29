import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchTripPage, type Cursor, type TripSummary } from './shopping-queries';
import { paginateDemoTrips, TRIPS_PER_PAGE, type TripStatusFilter } from './trip-pagination';
import type { Purchase, ShoppingTrip } from './ShopContext';

export type TripPagerOptions = {
  enabled: boolean;
  userId: string | null;
  cloudMode: boolean;
  trips: readonly ShoppingTrip[];
  purchases: readonly Purchase[];
  search: string;
  status: TripStatusFilter;
};

export function useTripPager({
  enabled, userId, cloudMode, trips, purchases, search, status,
}: TripPagerOptions) {
  const [items, setItems] = useState<TripSummary[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [nextCursor, setNextCursor] = useState<Cursor | null>(null);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const cursorsRef = useRef<(Cursor | null)[]>([null]);
  const sequence = useRef(0);

  const key = JSON.stringify([enabled, userId, cloudMode, search, status]);

  const loadPage = useCallback(async (index: number, cursor: Cursor | null) => {
    const request = ++sequence.current;
    setLoading(true);
    setError(null);
    setLoadedKey(null);
    try {
      if (cloudMode && !userId) {
        setItems([]);
        setPageIndex(0);
        setNextCursor(null);
        setHasNextPage(false);
        return;
      }
      if (!cloudMode) {
        const response = paginateDemoTrips(trips, purchases, search, status, index);
        if (request !== sequence.current) return;
        setItems(response.items);
        setHasNextPage(response.hasNext);
        setNextCursor(null);
      } else {
        const response = await fetchTripPage(search, status, cursor, TRIPS_PER_PAGE);
        if (request !== sequence.current) return;
        setItems(response.trips);
        setNextCursor(response.next);
        setHasNextPage(response.next !== null);
      }
      if (request !== sequence.current) return;
      setPageIndex(index);
      setLoadedKey(key);
    } catch (problem) {
      if (request === sequence.current) {
        setError(problem instanceof Error ? problem.message : 'Could not load trips');
        setItems([]);
      }
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [cloudMode, userId, trips, purchases, search, status, key]);

  useEffect(() => {
    cursorsRef.current = [null];
    setPageIndex(0);
    setItems([]);
    setHasNextPage(false);
    setNextCursor(null);
    setLoadedKey(null);
    if (enabled) void loadPage(0, null);
    else { ++sequence.current; setLoading(false); setError(null); }
    return () => { sequence.current++; };
  }, [enabled, loadPage]);

  const ownsPage = enabled && loadedKey === key && (!cloudMode || userId !== null);
  const visibleItems = ownsPage ? items : [];
  const hasPrevious = ownsPage && pageIndex > 0;
  const hasNext = ownsPage && hasNextPage;

  function nextPage() {
    if (!hasNext || loading) return;
    cursorsRef.current[pageIndex + 1] = nextCursor;
    void loadPage(pageIndex + 1, nextCursor);
  }

  function previousPage() {
    if (!hasPrevious || loading) return;
    const index = pageIndex - 1;
    void loadPage(index, cursorsRef.current[index] ?? null);
  }

  function retry() {
    if (!enabled || loading) return;
    void loadPage(pageIndex, cursorsRef.current[pageIndex] ?? null);
  }

  return {
    items: visibleItems, page: pageIndex + 1, loading, error,
    hasNext, hasPrevious, nextPage, previousPage, retry,
  };
}
