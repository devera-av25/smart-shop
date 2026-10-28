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
- [ ] Implement budget periods and multiple trip budgets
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
- [ ] Redesign Add as a compact action-first screen (Camera, Gallery, Manual, Buy again); keep running cart/budget visible without a full-height form
- [ ] Open a single accessible **product wizard modal** after capture or gallery selection: **real photo visible immediately** with centered circular spinner overlay → keep the same thumbnail on review with editable fields → **Add & scan next**; no technical status banners, extra taps, page transitions or paid AI calls
- [ ] Keep actual Camera/Gallery/Buy again photo visible as a compact, tappable, replaceable/removable thumbnail throughout the wizard; no blank photo stage or spinner-only screen
- [ ] Remove raw AI status text, confidence/detection diagnostics, and "suggestions ready" banners from the standard scan flow; use compact actionable error/retry states and accessible announcements instead
- [ ] Keep next action visible; prefer taps and bottom-sheet/modal choices; avoid scrolling for core everyday actions on typical Android screens
- [ ] Handle cancel, retries, failed uploads, camera permissions, keyboard, back button, existing draft, and multiple products without losing confirmed data
- [ ] Remove user-facing implementation details (provider/service names, API keys, technical quota copy); keep transparency and privacy information in Settings / About / Scan info and show costs when relevant to a deliberate Retry action

### P0 — Unified UI controls and confirmations
- [ ] Replace system-default confirmations with a reusable, theme-aware **app dialog/bottom sheet** for duplicates, checkout, replace/discard, price confirmation and delete
- [ ] Define primary/secondary/destructive actions, proper dismissal behavior, loading and error states, Android back, accessibility focus and screen reader labels
- [ ] Replace tab/action character glyphs and emojis with one consistent vector icon set; consistent active/inactive states and ≥44dp touch targets
- [ ] Establish spacing/typography/components: compact cards, consistent row density, tap-target sizes, safe areas and dark/light contrast

### P1 — Genuine interactive Insights
- [ ] Redesign Insights as a dashboard (at-a-glance total, period change, spending trend chart, categories share, top purchases/products)
- [ ] Add period filters (e.g., 7d, 30d, 90d, All), category selection, and drill-down into matching real purchase data
- [ ] Use completed purchases only for actual spending; keep cart projection clearly separate and maintain precise centavo arithmetic
- [ ] Provide meaningful empty/low-data states; preserve performance on long histories and compact screens

### Cross-screen Android acceptance
- [ ] Check Home / Add / Cart / History / Insights and settings on small/large devices, light/dark mode and larger text
- [ ] Verify core Add interactions require no mandatory scrolling in normal viewport; record tap path and photo-to-cart regression
- [ ] Confirm product-image reuse, duplicate choice, shelf-price verification, budget forecast, checkout and RLS account isolation remain unchanged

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
