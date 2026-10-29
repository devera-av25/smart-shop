import test from 'node:test';
import assert from 'node:assert/strict';
import { paginateDemoTrips, TRIPS_PER_PAGE, shouldCaptureTripSwipe, tripSwipeDirection } from '../src/features/shopping/trip-pagination.ts';

const trips = Array.from({ length: 18 }, (_, index) => ({
  id: 'trip-' + String(index).padStart(2, '0'),
  name: index % 3 === 0 ? 'Groceries ' + index : index % 3 === 1 ? 'Errands ' + index : null,
  status: index % 2 === 0 ? 'active' : 'completed',
  budgetMinor: 200000,
  createdAt: new Date(Date.UTC(2026, 9, index + 1)).toISOString(),
}));
const purchases = [
  { tripId: 'trip-00', totalMinor: 10050 },
  { tripId: 'trip-00', totalMinor: 500 },
  { tripId: 'trip-17', totalMinor: 9999 },
];

test('five items per page and forward/back navigation never repeat rows', () => {
  assert.equal(TRIPS_PER_PAGE, 5);
  const pages = Array.from({ length: 4 }, (_, i) => paginateDemoTrips(trips, purchases, '', 'all', i));
  assert.deepEqual(pages.map((page) => page.items.length), [5, 5, 5, 3]);
  assert.deepEqual(pages.map((page) => page.hasNext), [true, true, true, false]);
  const ids = pages.flatMap((page) => page.items.map((trip) => trip.id));
  assert.equal(new Set(ids).size, trips.length);
  assert.deepEqual(
    paginateDemoTrips(trips, purchases, '', 'all', 1).items.map((trip) => trip.id),
    pages[1].items.map((trip) => trip.id),
  );
});

test('all, ongoing, and finished independently paginate five per page', () => {
  for (const status of ['all', 'active', 'completed']) {
    const filtered = trips.filter((trip) => status === 'all' || trip.status === status);
    const pageCount = Math.ceil(filtered.length / TRIPS_PER_PAGE);
    const pages = Array.from({ length: pageCount }, (_, page) =>
      paginateDemoTrips(trips, purchases, '', status, page));
    assert.equal(pages.flatMap((p) => p.items).length, filtered.length);
    assert.ok(pages.every((p) => p.items.length <= 5));
    assert.equal(pages.at(-1).hasNext, false);
  }
});

test('changing the active filter applies before page slicing', () => {
  const ongoing = paginateDemoTrips(trips, purchases, '', 'active', 0);
  const completed = paginateDemoTrips(trips, purchases, '', 'completed', 0);
  assert.equal(ongoing.items.length, 5);
  assert.equal(completed.items.length, 5);
  assert.ok(ongoing.items.every((trip) => trip.status === 'active'));
  assert.ok(completed.items.every((trip) => trip.status === 'completed'));
  assert.notDeepEqual(ongoing.items.map((x) => x.id), completed.items.map((x) => x.id));
});

test('search is case insensitive and pages only matched trips', () => {
  const first = paginateDemoTrips(trips, purchases, '  GROCERIES  ', 'all', 0);
  assert.equal(first.items.length, 5);
  assert.equal(first.hasNext, true);
  assert.ok(first.items.every((trip) => trip.name?.startsWith('Groceries')));
  const last = paginateDemoTrips(trips, purchases, 'Groceries', 'all', 1);
  assert.equal(last.items.length, 1);
  assert.equal(last.hasNext, false);
});

test('purchase totals and checkout counts remain tied to each trip', () => {
  const all = Array.from({ length: 4 }, (_, i) => paginateDemoTrips(trips, purchases, '', 'all', i))
    .flatMap((page) => page.items);
  const trip = all.find((t) => t.id === 'trip-00');
  assert.equal(trip.spentMinor, 10550);
  assert.equal(trip.checkoutCount, 2);
  assert.equal(all.find((t) => t.id === 'trip-17').spentMinor, 9999);
});

test('newest first and stable ordering when creation timestamps tie', () => {
  const sameDate = [{ ...trips[0], id: 'a', createdAt: '2026-10-22T12:00:00Z' },
    { ...trips[0], id: 'b', createdAt: '2026-10-22T12:00:00Z' }];
  assert.deepEqual(paginateDemoTrips(sameDate, [], '', 'all', 0).items.map((t) => t.id), ['b', 'a']);
});

test('invalid page indexes and sizes are rejected', () => {
  assert.throws(() => paginateDemoTrips(trips, purchases, '', 'all', -1));
  assert.throws(() => paginateDemoTrips(trips, purchases, '', 'all', 0, 0));
});

test('left/right page gestures ignore vertical scroll and short horizontal movement', () => {
  assert.equal(shouldCaptureTripSwipe(-40, 3), true);
  assert.equal(shouldCaptureTripSwipe(8, 65), false);
  assert.equal(tripSwipeDirection(-80, 7), 'next');
  assert.equal(tripSwipeDirection(90, 8), 'previous');
  assert.equal(tripSwipeDirection(40, 4), null);
  assert.equal(tripSwipeDirection(-105, 95), null);
});
