import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRecentProducts, findExactRecentProduct,
  searchRecentProducts, rememberedProductDraft,
} from '../src/features/shopping/remembered-products.ts';

const old = { purchasedAt: '2026-10-18T12:00:00Z', items: [
  { name: 'Fresh milk 1 L', category: 'Dairy', unitPriceMinor: 11050, imagePath: 'owner/old.jpg' },
  { name: 'Soap 115g ×6', category: 'Personal care', unitPriceMinor: 27875 },
] };
const latest = { purchasedAt: '2026-10-27T09:00:00Z', items: [
  { name: 'FRESH MILK 1L', category: 'Dairy', unitPriceMinor: 12000, imagePath: 'owner/new.jpg' },
  { name: 'Soap 115g', category: 'Personal care', unitPriceMinor: 4800 },
] };

test('retains the most recent paid price and photo, even if snapshots arrive unordered', () => {
  const records = getRecentProducts([old, latest]);
  assert.equal(records.length, 3);
  assert.equal(records[0].lastPaidMinor, 12000);
  assert.equal(records[0].imagePath, 'owner/new.jpg');
  assert.equal(records[0].lastBoughtAt, latest.purchasedAt);
});

test('multipacks, individual products and other sizes stay different', () => {
  const records = getRecentProducts([latest, old]);
  assert.notEqual(records.find(p => p.name === 'Soap 115g')?.key,
    records.find(p => p.name === 'Soap 115g ×6')?.key);
});

test('full name match tolerates casing and whitespace, never a guessed variant', () => {
  const records = getRecentProducts([latest, old]);
  assert.equal(findExactRecentProduct(records, 'fresh milk 1 L')?.lastPaidMinor, 12000);
  assert.equal(findExactRecentProduct(records, 'fresh milk 500ml'), null);
  assert.equal(findExactRecentProduct(records, 'milk'), null);
});

test('typing is only a clickable suggestion, not an automatic historical price', () => {
  const records = getRecentProducts([latest, old]);
  const matches = searchRecentProducts(records, 'milk');
  assert.equal(matches.length, 1);
  assert.equal(matches[0].key, 'fresh milk 1l');
  assert.deepEqual(searchRecentProducts(records, 'm'), []);
});

test('reused product fills category and name but always leaves current price blank', () => {
  const [first] = getRecentProducts([latest]);
  assert.deepEqual(rememberedProductDraft(first), {
    name: 'FRESH MILK 1L', category: 'Dairy', priceText: '',
  });
});

test('filters invalid saved entries and respects display limits', () => {
  const bad = { purchasedAt: '2026-10-28T00:00:00Z', items: [
    { name: '', category: 'Other', unitPriceMinor: 100 },
    { name: 'Unknown', category: 'Other', unitPriceMinor: -1 },
  ] };
  assert.deepEqual(getRecentProducts([bad]), []);
  assert.equal(getRecentProducts([latest, old], 2).length, 2);
  assert.deepEqual(getRecentProducts([latest], 0), []);
});

test('product history is derived only from the supplied account-scoped snapshots', () => {
  const accountA = getRecentProducts([old]);
  const accountB = getRecentProducts([latest]);
  assert.equal(accountA[0].lastPaidMinor, 11050);
  assert.equal(accountB[0].lastPaidMinor, 12000);
  assert.equal(searchRecentProducts(accountB, '115g x6').length, 0);
});
