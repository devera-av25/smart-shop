# Smart Shop roadmap

## Milestone 0 — Foundation
- [x] Initialize repository and stable `main`
- [x] Create `dev` development branch
- [x] Scaffold Expo SDK 58 app with Expo Router and TypeScript
- [x] Build interactive dashboard, cart, manual add, history and insights demo
- [x] Add pure calculation tests and CI configuration
- [x] Run `npm install`, typecheck and Android bundle smoke test successfully (GitHub Actions)
- [x] Test UI in Expo Go on a physical Android device (user confirmed)

## Milestone 1 — Hosted shopping core
**Constraint:** Hosted Supabase project **shop-mart** only. No Docker or local Supabase server.
- [x] Write Supabase SQL migration and data access policies
- [x] Apply the migration to the existing **shop-mart** project in Supabase Cloud (no local stack)
- [x] Verify six application tables, RLS enabled and migration history
- [x] Confirm signed-in app creates a real purchase in hosted shop-mart
- [x] Read-only simulated authenticated RLS: owner sees own records, unrelated identity sees zero rows
- [x] Test actual account isolation with two separate authenticated mobile users (user confirmed)
- [x] Implement optional Supabase Auth client and sign-in screen
- [x] Test Supabase Auth and account separation against two real users (user confirmed; owner-scoped SQL checks passed)
- [x] Add persistent overall budget and single active shopping-trip adapter
- [x] Implement independent per-trip budgets with multiple checkouts per trip (Android QA pending)
- [x] Implement persisted shopping cart operations for configured accounts
- [x] Test cart persistence after physical-device relaunch (user confirmed)
- [x] Implement idempotent checkout RPC and purchase history snapshot schema
- [x] Verify checkout snapshot, purchase total and creation of a new empty active trip in hosted database
- [x] Simulate checkout retry under authenticated user context; returns original purchase, leaves one purchase row
- [ ] Date-filtered category spending reports

**Milestone 1 core: validated on Android with the existing hosted shop-mart project.** Further production hardening, accessibility and privacy review remain in Release readiness.

## Milestone 2 — Scan-to-cart
- [x] Implement and test Camera + Gallery capture on Android in Expo Go (user confirmed)
- [x] Persist private product photos in Supabase Storage with per-owner policies and item snapshots
- [x] Deploy authenticated DeepSeek Flash vision Edge Function for transient image analysis (no scan upload persistence)
- [x] Validate DeepSeek Flash vision on Android with a configured API key and three real image tests (photo/price/category screenshots reviewed)
- [x] Android acceptance of AI-prefilled cart and checkout (user confirmed; newest test purchase not separately matched in database)
- [x] Implement structured name, unit price and category suggestions with strict validation and manual review
- [x] Add offline category inference for manually entered product names
- [x] Add admin-configurable per-user hosted AI quota (100 attempts/day for development; 1–10,000 or unlimited)
- [x] Photo preview with manual product-name, price and category entry before cart
- [x] Thumbnail in cart, Home and History; branded placeholder for items without photos
- [ ] Define object cleanup and retention policy for orphaned photos
- [x] Verify a photo upload is associated with a hosted cart item; private bucket and RLS photo access checks pass
- [x] Validate photo remains attached after checkout and appears in History after Expo Go restart (user confirmed; hosted purchase image verified)
- [ ] Verify placeholder in completed purchase History and denied-camera fallback on device
- [x] Initial AI recognition QA: Safeguard 115g ×6 ₱278.75 / Personal care, Fresh Milk 1L ₱110.50 / Dairy, Herbal Shampoo / Personal care with blank price
- [ ] Broader single-product recognition QA: unclear/competing price tags, category edge cases, and images with multiple visible products (do not automatically add several items)
- [x] Display field-specific recognition status and clearly identify retry as another paid attempt
- [ ] Review and lower scan allowance before production deployment

## Milestone 3 — Fast everyday shopping (agreed next priorities)

**Product direction:** optimize sequential, single-item scans during a shopping trip. Avoid multi-product recognition in one photo until a demonstrated need emerges. Any suggested name, price, and category remain editable; only user-confirmed entries affect the cart.

### Priority 1 — Fast Scan Mode
- [x] Default **Add & scan next** to save without navigating; Cart opens only if explicitly chosen
- [x] Reset photo/name/price/category and return to camera controls after success; preserve form on errors
- [x] Keep active trip visible with item count, cart total, projected remaining and a View Cart shortcut
- [x] User confirmed Fast Scan Mode works on Android in Expo Go (default Add & scan next, no forced Cart navigation)
- [ ] Additional edge-case QA: repeated Camera/Gallery and manual entry, add-failure recovery and double-tap protection

### Priority 2 — Smart quantity and duplicate handling
- [x] Offer Increase quantity for conservative exact-name/category/price cart matches (Android QA passed)
- [x] Let users choose Increase quantity or Add separately for matching items; same name with different price/category offers separate entry only
- [x] Match complete normalized product name; pack sizes (115g ×6 vs 115g), volumes and variants never auto-merge
- [x] Guard save and confirmation dialogs against rapid double taps (device acceptance reported)

- [x] Android acceptance confirmed by user: same-price quantity increase, different-price separate item, multipack distinction, and the remaining test scenarios passed

### Priority 3 — Reuse previously recognized products
- [x] Present recently purchased product names, variants/packaging and categories from account-owned purchase snapshots (Android QA passed)
- [x] Offer exact-name offline category recall plus selectable partial-name suggestions; no automated visual photo matching or forced reuse
- [x] Show last paid unit price as history only, leave today's unit price blank on reuse, require explicit shelf-price confirmation before copying it
- [x] Use existing per-user Supabase RLS purchase snapshots; hide previous account cart and history immediately on session change

- [x] User-confirmed Android acceptance: Buy again, name suggestions, explicit historical-price confirmation, repeated shopping and account-safe behavior work as expected
- [x] Implement reuse of last valid private product thumbnail for Buy again without reuploading, including fallback from older purchase photos (Android QA passed)
- [x] Guard reused photo against other accounts, different product names, and accidental deletion during failed saves
- [x] Android acceptance confirmed by user: Buy again photos persist in Add, Cart and History; photo replacement/removal and product-change safeguards work as expected

### Priority 4 — Real-time budget guidance
- [x] Show live projected cart spending and budget remaining after adding each item (Android QA passed)
- [x] Warn near 80%, at the limit and over budget; never block adding or checkout
- [x] Separate planned cart estimates from completed purchases on Add, Cart and Home
- [x] Automated centavo tests for forecast, preview, limits, quantity edits and checkout
- [x] Android acceptance reported: draft preview, budget warnings, quantity updates and completed checkout all worked as expected

## Milestone 4 — Mobile UX optimization (TOP PRIORITY)

**Decision (October 28, 2026):** Move experience quality **ahead of release readiness**. The existing shopping workflows are functionally accepted, but the mobile UI has excessive vertical scrolling, internal technical copy, character/emoji icons, native system alerts, and limited analytical drill-down. Click-first navigation takes precedence over scroll-first layouts. Implementation plan and acceptance criteria: [Mobile UX redesign](MOBILE_UX_REDESIGN.md).

### P0 — Fast Add flow and compact layouts
- [x] Implement compact Add launchpad with Camera, Gallery, Manual, Buy again, and budget/cart summary (Android QA passed)
- [x] Implement photo review modal: real photo with circular spinner overlay → persistent thumbnail + editable fields → Add & scan next (Android QA passed)
- [x] Compact Camera/Gallery/Buy again thumbnail persists throughout review with view/change/remove controls (Android QA passed)
- [x] Remove scan-status paragraphs, provider branding and confidence/detection diagnostics from normal Add flow; keep concise error/retry actions and accessibility announcements
- [x] Keep Add & scan next in fixed wizard footer; Camera/Gallery/Manual/Cart are first-viewport actions (Android acceptance reported)
- [x] Implement close/discard, retry, manual fallback, permission warnings, keyboard/back, single-save, and multiple-product guard (Android acceptance reported)
- [x] Keep normal Add UI free of provider/service names; provide on-demand About photo scanning and explicit retry-attempt notice

### P0 — Unified UI controls and confirmations
- [x] Extend shared theme-aware dialogs to Cart checkout/remove and Settings sign-out, while retaining Add's existing dialogs (Android acceptance passed)
- [x] Android acceptance reported: shared dialogs, including checkout, remove, sign out, cancel/Back and error/busy paths, work as expected
- [x] Use a unified Lucide icon family for tabs, Add, Home, Cart, History, Settings and Budget (Android icon/font acceptance passed)
- [x] Apply compact default spacing and typography to Home, Cart, History, Settings and Budget; History uses expandable purchase cards (Android compact-screen acceptance passed)

- [x] **Phase A Android acceptance confirmed by user:** photo → spinner on actual photo → editable review → save → next; Buy again image/price; manual; duplicates; cancellation, retry, and small-screen keyboard test cases reported working as expected

- [x] **Phase B Android acceptance confirmed by user:** icon rendering in Expo Go, light/dark themes, expandable History, compact layouts, checkout/remove/sign-out dialogs, and regression test cases passed

### P1 — Genuine interactive Insights
- [x] Build interactive Insights with period spending, trip count, prior-period change, tap-to-filter trend bars, category shares and most-bought products (Android QA pending)
- [x] Add 7D / 30D / 90D / All filters, category/time selection and a detailed purchased-product sheet (Android QA pending)
- [x] Derive all Insights from completed, user-scoped purchase snapshots only; integer-centavo totals and variant-safe product grouping covered by tests
- [x] Show truthful no-history and no-comparison states, compact top-three sections, and sheet-based expansion (Android QA pending)

- [ ] **Phase C Android acceptance:** chart bar/category filtering, 7/30/90/All totals, prior comparison, expanded receipts, empty states, light/dark, account switching; confirm 15-screen UI craft fixes (full names/amounts, distinct dialogs, chart labels, Home hierarchy)

### Human-crafted visual identity and 15-screen review
- [x] Review 15 Android screenshots across Home, Add, Cart, History, Insights, Budget and sheets; document prioritized findings in [UI craft audit](VISUAL_AUDIT_2026-10-28.md)
- [x] Apply first craft pass to Phase C branch: purposeful shopping-ledger hierarchy, chart-label spacing, multiline names, non-overlapping prices and quieter actionable copy
- [ ] Verify 15-screen visual consistency and accessibility on real Android device; iterate on any remaining defects before merging Phase C

### Cross-screen Android acceptance
- [ ] Check Home / Add / Cart / History / Insights and settings on small/large devices, light/dark mode and larger text
- [ ] Verify core Add interactions require no mandatory scrolling in normal viewport; record tap path and photo-to-cart regression
- [ ] Confirm product-image reuse, duplicate choice, shelf-price verification, budget forecast, checkout and RLS account isolation remain unchanged

## Milestone 4B — Trip-based spending plans (device acceptance pending)

**Product decision:** A budget belongs to a shopping occasion, not a calendar month or lifetime. One trip can include multiple stores and distinct checkouts. A user may set or edit the current trip's optional spending limit *without starting another trip*. Starting a new trip archives the previous occasion with its purchases and budget. Exceeding a limit warns but never blocks purchases.

- [x] Add optional trip name and optional budget, preserve unknown historical trip budgets as unknown rather than fabricating snapshots
- [x] Support multiple atomic, idempotent checkouts under one active trip with distinct receipt IDs
- [x] Provide edit-current-trip and Start new trip workflows; never silently discard cart products
- [x] Compute Home, Add and Cart budget forecasts from the active trip's paid checkouts and planned cart; show completed lifetime spending separately in Insights
- [x] Include per-trip budget vs actual, over-budget amounts, and drilldown into every checkout in Insights
- [x] Add owner-scoped RLS for active-trip editing and security-definer RPCs for checkout/start-new-trip
- [x] Hosted shop-mart migration applied; verified two trip columns, checkout key, two RPCs, active-trip update policy, two column-level grants, checkout index and all 7 existing purchase receipts preserved
- [ ] Android acceptance: Sunday multi-store checkouts share one budget; Wednesday new budget resets only the active view; no purchase history is lost
- [ ] Android acceptance: over-budget warning never blocks checkout, and overrun appears under the matching historical trip in Insights
- [ ] Android acceptance: budget editing without starting new trip, optional trip name, no-limit trip, and no-cart-loss guard

## Milestone 5 — Release readiness
- [ ] Android and iOS physical testing
- [ ] Accessibility and privacy/security review
- [ ] EAS development/production builds and store release

## Deferred ideas (evaluate with real users)
- [ ] Multi-product extraction from a single image; revisit only if shopping sessions demonstrate demand
- [ ] Receipt scanning and reconciliation as a potential bulk-entry workflow

## Phase 2
- [ ] Receipt extraction and duplicate-safe purchase reconciliation
- [ ] Additional budget scopes, price history and offline support

Development guidance: [docs/DEVELOPMENT.md](DEVELOPMENT.md).
