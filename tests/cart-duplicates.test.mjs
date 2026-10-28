import test from 'node:test';
import assert from 'node:assert/strict';
import { findCartDuplicate, normalizeItemName } from '../src/features/shopping/cart-duplicates.ts';

const milk = { id: '1', name: 'Fresh Milk 1 L', category: 'Dairy', unitPriceMinor: 11050, quantity: 2 };
const pack = { id: '2', name: 'Safeguard Soap 115g × 6', category: 'Personal care', unitPriceMinor: 27875, quantity: 1 };

test('normalize product names with harmless casing, spacing and pack symbol variation', () => {
  assert.equal(normalizeItemName('  FRESH  milk 1L  '), 'fresh milk 1l');
  assert.equal(normalizeItemName('Fresh Milk 1 L'), 'fresh milk 1l');
  assert.equal(normalizeItemName('Safeguard Soap 115g x6'), normalizeItemName(pack.name));
});

test('same name, category and exact centavo price can increase quantity', () => {
  const match = findCartDuplicate([milk], { name: 'fresh milk 1L', category: 'Dairy', unitPriceMinor: 11050 });
  assert.equal(match?.kind, 'same-item');
  assert.equal(match?.item.quantity, 2);
});

test('same name with a different price is not merged', () => {
  const match = findCartDuplicate([milk], { name: 'Fresh Milk 1L', category: 'Dairy', unitPriceMinor: 12000 });
  assert.equal(match?.kind, 'different-details');
  assert.equal(match?.priceChanged, true);
  assert.equal(match?.categoryChanged, false);
});

test('same name with different category is not merged without review', () => {
  const match = findCartDuplicate([milk], { name: 'Fresh Milk 1L', category: 'Groceries', unitPriceMinor: 11050 });
  assert.equal(match?.kind, 'different-details');
  assert.equal(match?.priceChanged, false);
  assert.equal(match?.categoryChanged, true);
});

test('different packaging, sizes or pack counts remain distinct even at same price', () => {
  for (const name of [
    'Fresh Milk 500mL', 'Fresh Milk 1.5L',
    'Safeguard Soap 115g', 'Safeguard Soap 115g x 5',
  ]) {
    const base = name.startsWith('Fresh') ? milk : pack;
    assert.equal(findCartDuplicate([base], { name, category: base.category, unitPriceMinor: base.unitPriceMinor }), null, name);
  }
});

test('prefer same-price candidate when cart has multiple entries with the same name', () => {
  const older = { ...milk, unitPriceMinor: 9950, id: 'old' };
  const result = findCartDuplicate([older, milk], { name: 'FRESH MILK 1 L', category: 'Dairy', unitPriceMinor: 11050 });
  assert.equal(result?.kind, 'same-item');
  assert.equal(result?.item.id, '1');
});

test('empty names and unrelated products never match', () => {
  assert.equal(findCartDuplicate([milk], { name: '', category: 'Dairy', unitPriceMinor: 11050 }), null);
  assert.equal(findCartDuplicate([milk], { name: 'Fresh Yogurt 1L', category: 'Dairy', unitPriceMinor: 11050 }), null);
});
