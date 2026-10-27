import test from 'node:test';
import assert from 'node:assert/strict';
import {
  totalItemsMinor,
  remainingMinor,
  parsePhpToMinor,
  percentageUsed,
} from '../src/features/shopping/calculations.ts';

test('quantity changes the projected cart total', () => {
  assert.equal(totalItemsMinor([
    { unitPriceMinor: 11000, quantity: 2 },
    { unitPriceMinor: 35000, quantity: 1 },
  ]), 57000);
});

test('cart is a forecast, not actual recorded spending', () => {
  assert.equal(remainingMinor(200000, 30000), 170000);
  assert.equal(remainingMinor(200000, 30000, 57000), 113000);
});

test('parse pesos exactly into centavos', () => {
  assert.equal(parsePhpToMinor('1,234.50'), 123450);
  assert.equal(parsePhpToMinor('110'), 11000);
  assert.equal(parsePhpToMinor('0.05'), 5);
  assert.equal(parsePhpToMinor('4.567'), null);
  assert.equal(parsePhpToMinor('-10'), null);
  assert.equal(parsePhpToMinor('not a price'), null);
});

test('percent clamps at boundaries', () => {
  assert.equal(percentageUsed(500, 1000), 50);
  assert.equal(percentageUsed(2000, 1000), 100);
  assert.equal(percentageUsed(0, 0), 0);
});
