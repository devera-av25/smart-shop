import test from 'node:test';
import assert from 'node:assert/strict';
import { HISTORY_PAGE_SIZE, paginateDemoReceipts } from '../src/features/shopping/receipt-pagination.ts';

const receipts = Array.from({ length: 18 }, (_, i) => ({
  id: 'purchase-' + String(i).padStart(2, '0'),
  tripId: 'trip-' + i % 3,
  purchasedAt: new Date(Date.UTC(2026, 9, i + 1, 9)).toISOString(),
  totalMinor: 10000 + i,
  items: [{ id: 'item-' + i, name: 'Item ' + i, unitPriceMinor: 10000 + i, quantity: 1 }],
}));

test('history is five completed checkouts per page, not cumulative', () => {
  assert.equal(HISTORY_PAGE_SIZE, 5);
  const pages = [0, 1, 2, 3].map(index => paginateDemoReceipts(receipts, index));
  assert.deepEqual(pages.map(p => p.items.length), [5, 5, 5, 3]);
  assert.deepEqual(pages.map(p => p.hasNext), [true, true, true, false]);
  const ids = pages.flatMap(p => p.items.map(r => r.id));
  assert.equal(ids.length, receipts.length);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids[0], 'purchase-17');
  assert.equal(ids.at(-1), 'purchase-00');
});

test('back/forward to the same page yields consistent items and keeps trip labels', () => {
  const first = paginateDemoReceipts(receipts, 0);
  const second = paginateDemoReceipts(receipts, 1);
  assert.notDeepEqual(first.items.map(x => x.id), second.items.map(x => x.id));
  assert.deepEqual(paginateDemoReceipts(receipts, 0).items, first.items);
  assert.deepEqual(paginateDemoReceipts(receipts, 1).items, second.items);
  assert.ok(second.items.every(x => x.tripId?.startsWith('trip-')));
  assert.equal(second.items[0].totalMinor, receipts[12].totalMinor);
  assert.equal(second.items[0].items[0].name, receipts[12].items[0].name);
});

test('receipts with the same date sort by id for stable cursor behavior', () => {
  const tied = [{ ...receipts[0], id: 'a' }, { ...receipts[0], id: 'b' }];
  assert.deepEqual(paginateDemoReceipts(tied, 0).items.map(x => x.id), ['b', 'a']);
});

test('zero, one, and exactly five records correctly hide next page', () => {
  assert.deepEqual(paginateDemoReceipts([], 0), { items: [], hasNext: false });
  assert.equal(paginateDemoReceipts(receipts.slice(0, 1), 0).hasNext, false);
  assert.equal(paginateDemoReceipts(receipts.slice(0, 5), 0).hasNext, false);
  assert.equal(paginateDemoReceipts(receipts.slice(0, 6), 0).hasNext, true);
});

test('invalid indexes and page sizes are rejected', () => {
  assert.throws(() => paginateDemoReceipts(receipts, -1));
  assert.throws(() => paginateDemoReceipts(receipts, 1.5));
  assert.throws(() => paginateDemoReceipts(receipts, 0, 0));
});
