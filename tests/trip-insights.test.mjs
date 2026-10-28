import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeTrips } from '../src/features/shopping/trip-insights.ts';

const trips=[
 {id:'wed',label:'Wednesday essentials',createdAt:'2026-10-28T00:00:00Z',
  completedAt:null,status:'active',budgetMinor:30000},
 {id:'sun',label:'Sunday groceries',createdAt:'2026-10-25T00:00:00Z',
  completedAt:'2026-10-28T00:00:00Z',status:'completed',budgetMinor:150000},
 {id:'legacy',label:null,createdAt:'2026-10-20T00:00:00Z',
  completedAt:'2026-10-21T00:00:00Z',status:'completed',budgetMinor:null},
];
const purchases=[
 {tripId:'sun',totalMinor:90500},{tripId:'sun',totalMinor:74000},
 {tripId:'wed',totalMinor:11000},{tripId:'legacy',totalMinor:50000},
];
test('multiple checkouts belong to Sunday trip and show the exact overspend',()=>{
 const result=summarizeTrips(trips,purchases);
 const sunday=result.find(t=>t.id==='sun');
 assert.equal(sunday.checkouts,2);
 assert.equal(sunday.spentMinor,164500);
 assert.equal(sunday.overByMinor,14500);
 assert.equal(sunday.remainingMinor,-14500);
});
test('new Wednesday trip has independent budget and costs',()=>{
 const result=summarizeTrips(trips,purchases);
 assert.equal(result[0].id,'wed');
 assert.equal(result[0].spentMinor,11000);
 assert.equal(result[0].remainingMinor,19000);
 assert.equal(result[0].overByMinor,0);
});
test('historic trips with unknown budget never invent overspend',()=>{
 const legacy=summarizeTrips(trips,purchases).find(t=>t.id==='legacy');
 assert.equal(legacy.budgetMinor,null);
 assert.equal(legacy.remainingMinor,null);
 assert.equal(legacy.overByMinor,0);
});
test('unnamed optional trip remains valid',()=>{
 const legacy=summarizeTrips(trips,purchases).find(t=>t.id==='legacy');
 assert.equal(legacy.label,'Shopping trip');
});
test('purchases cannot be attributed to another trip',()=>{
 const list=summarizeTrips(trips,[...purchases,{tripId:'unlisted',totalMinor:90000}]);
 assert.equal(list.find(t=>t.id==='wed').spentMinor,11000);
 assert.equal(list.find(t=>t.id==='sun').spentMinor,164500);
});
