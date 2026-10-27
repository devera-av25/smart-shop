# Smart Shop roadmap

## Milestone 0 — Foundation
- [x] Initialize repository and stable `main`
- [x] Create `dev` development branch
- [x] Scaffold Expo SDK 57 app with Expo Router and TypeScript
- [x] Build interactive dashboard, cart, manual add, history and insights demo
- [x] Add pure calculation tests and CI configuration
- [ ] Run `npm install`, typecheck and bundle smoke test successfully
- [ ] Test in Expo Go on a physical Android device

## Milestone 1 — Production-ready shopping core
**Constraint:** Hosted Supabase project **shop-mart** only. No Docker or local Supabase server.
- [x] Write Supabase SQL migration and data access policies
- [x] Apply the migration to the existing **shop-mart** project in Supabase Cloud (no local stack)
- [x] Verify six application tables, RLS enabled and migration history
- [ ] Test signed-in owner isolation and checkout behavior against the live hosted database
- [x] Implement optional Supabase Auth client and sign-in screen
- [ ] Test Supabase Auth/RLS against two real user accounts
- [x] Add persistent overall budget and single active shopping-trip adapter
- [ ] Implement budget periods and multiple trip budgets
- [x] Implement persisted shopping cart operations for configured accounts
- [ ] Test cart state after physical-device relaunch
- [x] Implement idempotent checkout RPC and purchase history snapshot schema
- [ ] Confirm atomic checkout against a hosted Supabase project
- [ ] Date-filtered category spending reports

## Milestone 2 — Scan-to-cart
- [ ] Camera and gallery selection
- [ ] Private temporary uploads and image processing Edge Function
- [ ] Structured product extraction and price validation
- [ ] Multi-item image review and manual correction
- [ ] Real-world recognition QA

## Milestone 3 — Release readiness
- [ ] Android and iOS physical testing
- [ ] Accessibility and privacy/security review
- [ ] EAS development/production builds and store release

## Phase 2
- [ ] Receipt extraction and duplicate-safe purchase reconciliation
- [ ] Additional budget scopes, price history and offline support

Development guidance: [docs/DEVELOPMENT.md](DEVELOPMENT.md).
