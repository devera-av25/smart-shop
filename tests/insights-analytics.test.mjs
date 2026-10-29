import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSpendingInsights, getInsightsWindow, summarizeTripBudgets,
} from '../src/features/shopping/insights-analytics.ts';

const now = new Date(2026, 9, 28, 18, 0);
function purchase(id, tripId, date, entries) {
  const items = entries.map(([name, category, centavos, quantity]) => ({
    name, category, unitPriceMinor: centavos, quantity,
  }));
  return {
    id, tripId, purchasedAt: date.toISOString(), items,
    totalMinor: items.reduce((sum, item) => sum + item.unitPriceMinor * item.quantity, 0),
  };
}
const dates = {
  today: new Date(2026, 9, 28, 10),
  yesterday: new Date(2026, 9, 27, 10),
  weekStart: new Date(2026, 9, 22, 0),
  beforeWeek: new Date(2026, 9, 21, 23, 59, 59),
  old: new Date(2026, 8, 1, 11),
  historical: new Date(2025, 4, 2, 12),
};
const fixtures = [
  purchase('p1', 'A', dates.today, [['Milk 1L', 'Dairy', 12550, 2], ['Rice', 'Groceries', 30000, 1]]),
  purchase('p2', 'A', dates.yesterday, [['Milk 1L', 'Dairy', 12000, 1]]),
  purchase('p3', 'B', dates.weekStart, [['Soap', 'Household', 8000, 1]]),
  purchase('p4', 'A', dates.beforeWeek, [['Eggs', 'Groceries', 20000, 1]]),
  purchase('p5', 'B', dates.old, [['Bread', 'Groceries', 7500, 1]]),
  purchase('p6', 'B', dates.historical, [['Pasta', 'Groceries', 5000, 1]]),
];
const seven = 12550 * 2 + 30000 + 12000 + 8000;

test('7-day window is inclusive of local starting midnight and excludes earlier purchases', () => {
  const bounds = getInsightsWindow('7d', now);
  assert.equal(bounds.start.getTime(), dates.weekStart.getTime());
  const report = buildSpendingInsights(fixtures, null, '7d', null, now);
  assert.equal(report.totalMinor, seven);
  assert.equal(report.checkoutCount, 3);
  assert.equal(report.previousMinor, 20000);
  assert.equal(report.trend.length, 7);
  assert.equal(report.trend.reduce((sum, day) => sum + day.amountMinor, 0), seven);
});

test('trip selection isolates purchases and previous period comparison', () => {
  const report = buildSpendingInsights(fixtures, 'A', '7d', null, now);
  assert.equal(report.totalMinor, 12550 * 2 + 30000 + 12000);
  assert.equal(report.checkoutCount, 2);
  assert.equal(report.previousMinor, 20000);
  assert.equal(report.changePercent, Math.round(((report.totalMinor - 20000) / 20000) * 100));
  assert.ok(report.recentCheckouts.every((p) => p.tripId === 'A'));
});

test('a category filter counts only matching item spending within mixed checkouts', () => {
  const report = buildSpendingInsights(fixtures, 'A', '7d', 'Dairy', now);
  assert.equal(report.totalMinor, 12550 * 2 + 12000);
  assert.equal(report.checkoutCount, 2);
  assert.equal(report.recentCheckouts[0].amountMinor, 12550 * 2);
  assert.deepEqual(report.recentCheckouts[0].matchedItems.map((i) => i.category), ['Dairy']);
  assert.equal(report.categories.find((c) => c.name === 'Groceries').amountMinor, 30000);
  assert.equal(report.trend.reduce((sum, point) => sum + point.amountMinor, 0), report.totalMinor);
});

test('products aggregate repeat purchases in centavos without replacing scanned prices', () => {
  const report = buildSpendingInsights(fixtures, 'A', '7d', null, now);
  const milk = report.products.find((product) => product.name === 'Milk 1L');
  assert.equal(milk.amountMinor, 12550 * 2 + 12000);
  assert.equal(milk.quantity, 3);
  assert.equal(report.categories.reduce((sum, item) => sum + item.amountMinor, 0), report.totalMinor);
});

test('an all-time overview includes older purchases even though trend is last 6 months', () => {
  const report = buildSpendingInsights(fixtures, null, 'all', null, now);
  assert.equal(report.totalMinor, fixtures.reduce((sum, item) => sum + item.totalMinor, 0));
  assert.equal(report.previousMinor, null);
  assert.equal(report.changePercent, null);
  assert.equal(report.checkoutCount, 6);
  assert.equal(report.trend.length, 6);
  assert.ok(report.trend.reduce((sum, point) => sum + point.amountMinor, 0) < report.totalMinor);
});

test('30- and 90-day trends sum to their respective period totals', () => {
  for (const period of ['30d', '90d']) {
    const report = buildSpendingInsights(fixtures, null, period, null, now);
    assert.equal(report.trend.length, 6);
    assert.equal(report.trend.reduce((sum, item) => sum + item.amountMinor, 0), report.totalMinor);
  }
});

test('when the previous period is empty, do not invent a percentage increase', () => {
  const report = buildSpendingInsights([fixtures[0]], 'A', '7d', null, now);
  assert.equal(report.previousMinor, 0);
  assert.equal(report.changePercent, null);
});

test('empty periods show zero spending with a useful zero-based chart', () => {
  const report = buildSpendingInsights([], 'A', '30d', null, now);
  assert.equal(report.totalMinor, 0);
  assert.equal(report.checkoutCount, 0);
  assert.equal(report.averageCheckoutMinor, 0);
  assert.equal(report.categories.length, 0);
  assert.equal(report.products.length, 0);
  assert.ok(report.trend.every((item) => item.amountMinor === 0));
});

test('trip comparison detects historical overruns independently of selected report period', () => {
  const budgets = summarizeTripBudgets([
    { id: 'A', name: 'Sunday', status: 'active', budgetMinor: 50000 },
    { id: 'B', name: null, status: 'completed', budgetMinor: 20000 },
    { id: 'C', name: 'Future trip', status: 'active', budgetMinor: 10000 },
  ], fixtures);
  assert.equal(budgets[0].checkoutCount, 3);
  assert.equal(budgets[0].spentMinor, fixtures.filter((p) => p.tripId === 'A')
    .reduce((sum, p) => sum + p.totalMinor, 0));
  assert.equal(budgets[0].overMinor, budgets[0].spentMinor - 50000);
  assert.equal(budgets[1].checkoutCount, 3);
  assert.equal(budgets[2].spentMinor, 0);
  assert.equal(budgets[2].overMinor, 0);
});
