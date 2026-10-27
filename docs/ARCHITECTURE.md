# Architecture — Smart Shop

## Goals
Build an Expo Go-friendly Android/iOS app with Supabase backend. Prioritize scan-to-cart while designing purchases so that receipt extraction can later reconcile instead of duplicate transactions.

## MVP journeys
1. Sign up / sign in, select currency and budget period.
2. Start shopping trip and optionally set trip budget.
3. Capture or upload product/price-tag image, or add manually.
4. Extract name and *visible* price using a secured server-side image processor.
5. Review, correct and categorize detected item; quantity defaults to 1.
6. Edit cart quantity; see estimated total and projected remaining budget.
7. Finalize purchase once; create immutable item snapshots.
8. Review actual spending by date and category.

## Stack
- Expo + React Native + TypeScript; Expo Router
- Supabase Auth, PostgreSQL, Storage, Row Level Security
- Supabase Edge Functions for server-side image extraction
- TanStack Query for server state; optional Zustand for in-progress UI state

## Data model (planned)
- profiles: user preferences, currency, time zone
- budgets: scope, amount_minor, period, optional trip_id
- shopping_trips: owner, store, state
- cart_items: trip, name, unit price, quantity, category, source
- categories: system and user categories
- purchases: owner, completed_at, total_minor, optional trip_id
- purchase_items: snapshotted item names, quantities, unit prices, categories
- scan_jobs: owner, private image path, extraction status, result

All money values use integer minor currency units and calculations must handle decimal quantities when weight-based goods are introduced.

## Financial rules
- Cart spending is an **estimate** only.
- Only confirmed purchases enter actual spending history.
- Finalizing a trip is atomic and idempotent.
- Comparing one purchase against a trip and a monthly budget must not create two expenses.
- An unidentifiable price is null, not fabricated. Users review AI outputs.

## Privacy and secrets
- Users see only their own data through PostgreSQL/Storage RLS.
- Never expose service role or vision-provider keys in Expo client.
- Image processing uses scoped private temporary storage and a deletion policy.
- User approval is required before an extracted item becomes a cart item.

## Later
Receipt scanning and reconciliation, barcode lookup, offline-first cart, shared budgets.
