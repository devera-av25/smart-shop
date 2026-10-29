# Smart Shop scalability design and audit

Updated: 2026-10-29. Scope: `feature/scalable-data-access` on top of `feature/insights-dashboard`.
The goal is stable operation as shopping trips, purchases and images grow without fetching
entire histories on the phone.

## Implemented in this change

| Surface | Before | Now |
| --- | --- | --- |
| Initial account hydration | Every trip, every purchase with all nested items | One selected trip, its cart, latest 40 purchase snapshots for Buy Again, two current-trip receipts, one database-computed actual total |
| Home | Repeatedly sums all downloaded receipts | Uses the total RPC for current trip and two recent active-trip purchases |
| Cart updates | Each add, quantity edit and remove reloaded all recent purchase snapshots | Add/update/delete return or update just the affected cart rows; full account refresh remains for checkout/trip switches |
| Insights | Scans entire downloaded history and renders all trip chips | Database-side amount/category/product/trend aggregation; filters by trip and 7/30/90-day/All periods; 3 initial receipt drills + cursor pages |
| Trip picker and manager | All trips in a large horizontal filter and unbounded cards | Searchable trip list, status filter, deterministic created_at+id cursor pages (12–15 trips) |
| History | Renders entire downloaded purchase history | 15 most recent receipts; stable purchased_at+id cursor with manual Load older |
| Database | Partial date indexes, duplicated owner/date indexes | New owner+cursor and foreign-key indexes, trigram trip-name search, owner-checked read RPCs with row-level security |

Database migration history:
- `20261029000324_scalable_reporting.sql`: indexed reporting RPCs and trip search
- `20261029000948_reporting_foreign_key_indexes.sql`: index coverage for remaining FK scans

The dashboard reloads recent trip comparisons on focus or new purchases, rather than
on every date/category selection, to avoid redundant database round trips.

The reporting functions run as **SECURITY INVOKER**, require a signed-in user, respect
existing RLS and enforce page-size limits; their outputs contain no data from other accounts.
Original product photos, receipts and trip history remain in place.
After the indexing migration, Supabase performance advisors no longer report unindexed
foreign keys. With only a handful of real rows, new indexes may remain marked unused;
this is expected until larger queries are measured. Existing SECURITY DEFINER workflows
and leaked-password policy advisories were not changed during this reporting optimization. No destructive data
migration or reset is required.

## Consistency contract

- **Actual spending** is based only on immutable completed purchases, not cart items.
- **Planned spending** is the current cart and is never silently merged into actual totals.
- **A trip's lifetime budget** is compared to its lifetime actual spending, even while the
  user filters Insights to a shorter period or a single category.
- PHP amounts remain integer centavos. A selected category only changes that category's
  Insights totals; the full purchase is preserved in History.
- When a new checkout happens while someone pages older receipts, stable timestamps and
  IDs prevent overlap with newly added first-page receipts. Refresh returns the newest data.
- Owner switches must hide the former owner's cart and history while rehydrating.

## Remaining growth risks (intentional follow-ups, ordered)

### P0: Very large single-trip carts
The cart itself still loads all active rows and renders a `ScrollView`.
A trip with hundreds or thousands of distinct products may be expensive.
Next: normalized cart-summary RPC, server-side quantity/duplicate matching and virtualized
`FlatList` rows with on-demand page loading. Do not cap spending or block checkout.

### P0: Comprehensive Buy Again at historical scale
The currently rendered Buy Again suggestions come from the **latest 40 purchases**.
This is a deliberately bounded *recent* window, not an exhaustive product-search index.
Older favorites and their photos may no longer appear in that quick list.
Next: owner-scoped, indexed product-history search RPC and a small frequently-bought
projection to preserve photo/price recall across years. Continue to require current shelf
price confirmation, never reuse historical price automatically.

### P1: Million-row all-time reporting and long-running categories
The database performs set-based aggregation and avoids shipping rows to the phone;
all-time reports can still scan a very large number of a single user's purchases.
At roughly 100k+ purchases/account, measure and consider incremental daily
category/product rollups driven by completed checkout transactions, with reconciliation,
account ownership, and refund/correction semantics. A cache is not source of truth.

### P1: Purchase receipts with thousands of line items
The receipt RPC pages 15–20 checkouts but currently includes each checkout's item lines.
At exceptional basket sizes, add one receipt-header page and a separate lazy line-item
page when expanded. Keep photos lazy and private.

### P1: Very long screen sessions
Manually loading hundreds of trip/history pages accumulates rendered views.
Migrate to windowed `FlatList`/`SectionList`, discard far-off pages when needed,
and preserve accessibility, filters and scroll position.

### P1: Photo storage lifecycle and request fan-out
Private photo references persist across purchases; multiple images can cause many signed URL
fetches if all thumbnails are shown. Add stable image caching, bounded concurrent signed-URL
requests, and a reference-aware orphan cleanup/retention job after safe auditing.

### P2: Observability and capacity limits
Measure query latency p50/p95/p99 and payload size, REST error rate (429/5xx),
rows scanned per query, app first-content time, memory, and total photo storage.
Proposed acceptance gates (targets, not yet verified):
- Initial authenticated hydration: <1 MB response and p95 <2s on typical mobile network.
- Search + first trip page: <=15 rows, p95 <500ms once warm.
- Insights aggregate: <=10 product rankings + 6/7 chart bins; p95 <1s at 100k purchases/account.
- Receipt drill-down: at most 20 receipt headers per page; no duplicate/missing rows between pages.

At 100, 1k, 10k, 100k and 1m purchases, use synthetic/test data in a non-production
database. Compare `EXPLAIN (ANALYZE, BUFFERS)` and RLS under representative user
sessions; check performance and security advisors after migrations. Do not run stress-test
seeders on the hosted production project. Avoid aggressive indexes without actual plans:
indexes impose write amplification and storage costs.

## High-level regression tests

1. One account with 1,000+ named/unnamed trips: search, choose, switch status, and paginate.
2. 100k historical receipts: Home and Insights load without full record download.
3. Verify actual totals, category shares, previous-period comparisons and charts against
   database totals for 7/30/90 days and All.
4. Insert new purchases during history paging and check cursor consistency.
5. Change accounts mid-request; ensure no cross-account display or unauthorized RPC access.
6. Multi-store, multi-checkout trip; overspend warnings remain advisory only.
7. Account with no purchases, no active trip, long trip names, an old completed trip and
   a newly created current trip.
8. Validate older photos and Buy Again expectations; the recent-40 limit must be disclosed
   until searchable full history is implemented.
9. Test dark/light mode, small screens, network failures, airplane mode recovery and
   oversized accessibility text.
10. Verify database indexes and RLS; compare query plans under large **staging** data.

## Release order

Apply database migration before installing an app build that calls the reporting RPCs.
Migrations here were applied to the hosted `shop-mart` project and verified with
authenticated read-only queries. UI smoke tests on physical Android devices remain required.
Stacked PR order: #17 trip budgets → #18 Insights → scalability branch.
