import test from 'node:test';
import assert from 'node:assert/strict';
import { getBudgetGuidance, getBudgetStatus } from '../src/features/shopping/budget-guidance.ts';

test('distinguishes completed purchases from planned cart spending', () => {
  const result = getBudgetGuidance(200000, 30000, 57000);
  assert.equal(result.actualRemainingMinor, 170000);
  assert.equal(result.spentAndPlannedMinor, 87000);
  assert.equal(result.projectedRemainingMinor, 113000);
  assert.equal(result.status, 'on-track');
});

test('adds new product preview in integer centavos without booking spending', () => {
  const result = getBudgetGuidance(20000, 9950, 2000, 8050);
  assert.equal(result.actualRemainingMinor, 10050);
  assert.equal(result.projectedRemainingMinor, 8050);
  assert.equal(result.previewSpentAndPlannedMinor, 20000);
  assert.equal(result.previewRemainingMinor, 0);
  assert.equal(result.previewStatus, 'at-limit');
  assert.equal(result.previewOverByMinor, 0);
});

test('quantity increases and reductions are reflected immediately in forecast', () => {
  const initial = getBudgetGuidance(15000, 3000, 5000);
  const increased = getBudgetGuidance(15000, 3000, 10000);
  const reduced = getBudgetGuidance(15000, 3000, 0);
  assert.equal(initial.projectedRemainingMinor, 7000);
  assert.equal(increased.projectedRemainingMinor, 2000);
  assert.equal(reduced.projectedRemainingMinor, 12000);
});

test('80 percent threshold is inclusive and status handles exact or excess budget', () => {
  assert.equal(getBudgetStatus(10000, 7999), 'on-track');
  assert.equal(getBudgetStatus(10000, 8000), 'near-limit');
  assert.equal(getBudgetStatus(10000, 9999), 'near-limit');
  assert.equal(getBudgetStatus(10000, 10000), 'at-limit');
  assert.equal(getBudgetStatus(10000, 10001), 'over-budget');
});

test('warnings never block a valid add even if projected budget goes negative', () => {
  const result = getBudgetGuidance(10000, 6000, 3500, 5000);
  assert.equal(result.status, 'near-limit');
  assert.equal(result.previewStatus, 'over-budget');
  assert.equal(result.previewRemainingMinor, -4500);
  assert.equal(result.previewOverByMinor, 4500);
  assert.equal(result.projectedRemainingMinor, 500);
});

test('not-yet-configured zero budget gives guidance without misleading over-budget warnings', () => {
  const result = getBudgetGuidance(0, 0, 2500, 5000);
  assert.equal(result.hasBudget, false);
  assert.equal(result.status, 'no-budget');
  assert.equal(result.previewStatus, 'no-budget');
  assert.equal(result.overByMinor, 0);
  assert.equal(result.previewOverByMinor, 0);
  assert.equal(result.previewRemainingMinor, -7500);
  assert.equal(result.progressFraction, 0);
});

test('no draft, malformed draft and zero price do not generate a preview', () => {
  for (const value of [undefined, null, 0, -5, 123.45, Number.NaN]) {
    const result = getBudgetGuidance(15000, 2000, 5000, value);
    assert.equal(result.previewRemainingMinor, null);
    assert.equal(result.previewStatus, null);
  }
});

test('checkout moves cart estimate to actual without double counting', () => {
  const before = getBudgetGuidance(50000, 10000, 15000);
  const after = getBudgetGuidance(50000, 25000, 0);
  assert.equal(before.spentAndPlannedMinor, after.spentAndPlannedMinor);
  assert.equal(before.projectedRemainingMinor, after.projectedRemainingMinor);
  assert.equal(before.actualRemainingMinor, 40000);
  assert.equal(after.actualRemainingMinor, 25000);
});

test('over budget due to already-completed purchases remains visibly over even if cart is empty', () => {
  const result = getBudgetGuidance(10000, 13000, 0);
  assert.equal(result.status, 'over-budget');
  assert.equal(result.projectedRemainingMinor, -3000);
  assert.equal(result.overByMinor, 3000);
  assert.equal(result.progressFraction, 1);
});
