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
- [ ] Validate add-to-cart and completed checkout with an AI-prefilled item (recognition evidence alone does not establish cart save)
- [x] Implement structured name, unit price and category suggestions with strict validation and manual review
- [x] Add offline category inference for manually entered product names
- [x] Add admin-configurable per-user hosted AI quota (100 attempts/day for development; 1–10,000 or unlimited)
- [x] Photo preview with manual product-name, price and category entry before cart
- [x] Thumbnail in cart, Home and History; branded placeholder for items without photos
- [ ] Multi-item AI result selection and review (currently flags ambiguous multiple products and leaves price blank)
- [ ] Define object cleanup and retention policy for orphaned photos
- [x] Verify a photo upload is associated with a hosted cart item; private bucket and RLS photo access checks pass
- [x] Validate photo remains attached after checkout and appears in History after Expo Go restart (user confirmed; hosted purchase image verified)
- [ ] Verify placeholder in completed purchase History and denied-camera fallback on device
- [x] Initial AI recognition QA: Safeguard 115g ×6 ₱278.75 / Personal care, Fresh Milk 1L ₱110.50 / Dairy, Herbal Shampoo / Personal care with blank price
- [ ] Broader recognition QA: unclear/competing price tags, category edge cases, and multiple products
- [x] Display field-specific recognition status and clearly identify retry as another paid attempt
- [ ] Review and lower scan allowance before production deployment

## Milestone 3 — Release readiness
- [ ] Android and iOS physical testing
- [ ] Accessibility and privacy/security review
- [ ] EAS development/production builds and store release

## Phase 2
- [ ] Receipt extraction and duplicate-safe purchase reconciliation
- [ ] Additional budget scopes, price history and offline support

Development guidance: [docs/DEVELOPMENT.md](DEVELOPMENT.md).
