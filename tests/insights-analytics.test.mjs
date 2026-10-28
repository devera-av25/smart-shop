import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInsights, filterInsightPurchases } from '../src/features/shopping/insights-analytics.ts';

const now = new Date(2026, 9, 28, 12);
const make = (id, day, items) => ({
  id, purchasedAt: new Date(2026, 9, day, 12).toISOString(),
  totalMinor: items.reduce((sum, item) => sum + item.quantity * item.unitPriceMinor, 0),
  items: items.map((item, index) => ({ id: id + index, ...item })),
});
const milk = (quantity=1, name='Fresh Milk 1L') =>
  ({ name, category: 'Dairy', unitPriceMinor: 12050, quantity });
const soap = (quantity=1, name='Soap 115g x6') =>
  ({ name, category: 'Personal care', unitPriceMinor: 27875, quantity });
const data = [
  make('today', 28, [milk(2), soap()]),
  make('yesterday', 27, [milk()]),
  make('old', 21, [soap(2)]),
  make('prior', 15, [milk()]),
];

test('seven calendar days include today, with exact previous-window comparison', () => {
  const s = buildInsights(data, '7d', now);
  assert.equal(s.purchaseCount, 2);
  assert.equal(s.totalMinor, 3*12050+27875);
  assert.equal(s.previousTotalMinor, 2*27875+12050);
  assert.equal(s.buckets.length, 7);
  assert.equal(s.buckets.reduce((sum,b) => sum+b.totalMinor,0), s.totalMinor);
  assert.equal(s.buckets.reduce((sum,b) => sum+b.purchaseCount,0), 2);
  assert.equal(s.changePercent, (s.totalMinor-s.previousTotalMinor)/s.previousTotalMinor*100);
});

test('30d and 90d totals and weekly buckets use all completed purchases in range', () => {
  for (const period of ['30d','90d']) {
    const s = buildInsights(data, period, now);
    assert.equal(s.purchaseCount, 4);
    assert.equal(s.totalMinor, data.reduce((sum,p)=>sum+p.totalMinor,0));
    assert.equal(s.buckets.reduce((sum,b)=>sum+b.totalMinor,0), s.totalMinor);
    assert.equal(s.buckets.length, period==='30d'?5:13);
  }
});

test('calendar start midnight is inclusive, next-day purchase excluded', () => {
  const dates = [new Date(2026,9,22,0), new Date(2026,9,21,23,59),new Date(2026,9,29,0)];
  const p = dates.map((date,i) => ({
    id:String(i), purchasedAt:date.toISOString(), totalMinor:100+i,items:[],
  }));
  const s=buildInsights(p,'7d',now);
  assert.equal(s.purchaseCount,1);
  assert.equal(s.totalMinor,100);
});

test('no previous purchases means no invented comparison percentage', () => {
  const s = buildInsights([data[0]],'7d',now);
  assert.equal(s.previousTotalMinor,null);
  assert.equal(s.changePercent,null);
  const all=buildInsights(data,'all',now);
  assert.equal(all.previousTotalMinor,null);
  assert.equal(all.changePercent,null);
});

test('centavo category shares include quantities and reconcile to item totals', () => {
  const s=buildInsights(data,'all',now);
  assert.equal(s.categories.find(c=>c.name==='Dairy')?.totalMinor,4*12050);
  assert.equal(s.categories.find(c=>c.name==='Personal care')?.totalMinor,3*27875);
  assert.equal(s.categories.reduce((sum,c)=>sum+c.totalMinor,0),s.totalMinor);
  assert.ok(Math.abs(s.categories.reduce((sum,c)=>sum+c.share,0)-1)<1e-10);
});

test('product normalization preserves variant and pack count while grouping same product', () => {
  const s=buildInsights([make('variants',28,[
    milk(2,'Fresh Milk 1 L'),milk(1,'FRESH MILK 1L'),
    milk(1,'Fresh Milk 500mL'),soap(1,'Soap 115g'),soap(1,'Soap 115g ×6'),
  ])],'all',now);
  assert.equal(s.products.length,4);
  assert.equal(s.products.find(p=>p.key==='fresh milk 1l')?.quantity,3);
  assert.equal(s.products.find(p=>p.key==='fresh milk 500ml')?.quantity,1);
  assert.equal(s.products.find(p=>p.key==='soap 115g x6')?.quantity,1);
});

test('category drilldown includes only matching item lines and correct filtered costs', () => {
  const s=buildInsights(data,'7d',now);
  const dairy=filterInsightPurchases(s,'Dairy');
  assert.equal(dairy.length,2);
  assert.equal(dairy.reduce((sum,p)=>sum+p.amountMinor,0),3*12050);
  assert.ok(dairy.every(p=>p.items.every(item=>item.category==='Dairy')));
  const todayBucket=s.buckets.find(b=>b.totalMinor===data[0].totalMinor);
  assert.ok(todayBucket);
  assert.equal(filterInsightPurchases(s,'Personal care',todayBucket.id)[0].amountMinor,27875);
  assert.equal(filterInsightPurchases(s,null,todayBucket.id)[0].amountMinor,data[0].totalMinor);
});

test('bucket and category filters combine safely and independently', () => {
  const s=buildInsights(data,'7d',now);
  const yesterday=s.buckets.find(b=>b.totalMinor===data[1].totalMinor);
  assert.ok(yesterday);
  assert.deepEqual(filterInsightPurchases(s,null,yesterday.id).map(p=>p.purchaseId),['yesterday']);
  assert.deepEqual(filterInsightPurchases(s,'Personal care',yesterday.id),[]);
});

test('empty history returns no invented categories, products, comparison or expenses', () => {
  const s=buildInsights([],'30d',now);
  assert.equal(s.totalMinor,0);
  assert.equal(s.purchaseCount,0);
  assert.equal(s.categories.length,0);
  assert.equal(s.products.length,0);
  assert.equal(s.previousTotalMinor,null);
  assert.equal(s.buckets.length,5);
  assert.deepEqual(filterInsightPurchases(s),[]);
});

test('all-time spanning years groups annually and matches full total', () => {
  const old={...data[0],id:'2023',purchasedAt:new Date(2023,0,1,12).toISOString()};
  const s=buildInsights([old,data[0]],'all',now);
  assert.equal(s.purchaseCount,2);
  assert.ok(s.buckets.every(b=>/^\d{4}$/.test(b.label)));
  assert.equal(s.buckets.reduce((sum,b)=>sum+b.totalMinor,0),s.totalMinor);
});

test('invalid timestamps and future dates never count as paid purchases in this period', () => {
  const s=buildInsights([
    {id:'bad',purchasedAt:'not-a-date',totalMinor:100,items:[]},
    {id:'future',purchasedAt:new Date(2026,9,29,12).toISOString(),totalMinor:100,items:[]},
    data[0],
  ],'7d',now);
  assert.equal(s.purchaseCount,1);
  assert.equal(s.totalMinor,data[0].totalMinor);
});
