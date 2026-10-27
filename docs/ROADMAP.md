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
- [ ] Create Supabase project and SQL migrations
- [ ] Add Auth, RLS policies and secure user profile
- [ ] Persist budgets with periods and shopping trips
- [ ] Persist shopping carts and support app relaunch
- [ ] Atomic/idempotent checkout and purchase history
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
