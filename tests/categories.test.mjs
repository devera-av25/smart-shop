import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestCategory, isShopCategory } from '../src/features/shopping/category-suggestions.ts';

test('offline category hints cover common grocery and non-grocery products', () => {
  assert.equal(suggestCategory('fresh milk 1L'), 'Dairy');
  assert.equal(suggestCategory('anti-dandruff shampoo'), 'Personal care');
  assert.equal(suggestCategory('laundry detergent'), 'Household');
  assert.equal(suggestCategory('eggs 12 pcs'), 'Groceries');
});
test('unknown product returns no invented classification', () => {
  assert.equal(suggestCategory(''), null);
  assert.equal(suggestCategory('mysterious item'), null);
  assert.equal(isShopCategory('Unknown'), false);
  assert.equal(isShopCategory('Dairy'), true);
});
