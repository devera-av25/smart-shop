# Implementation roadmap

## Milestone 0 — Repository setup
- [x] Initialize `main`
- [x] Document product scope and architecture
- [ ] Generate official Expo TypeScript/Router starter (verify Expo Go compatibility)
- [ ] Install dependencies and run Expo on Android
- [ ] Add lint, typecheck, formatting and baseline tests

## Milestone 1 — Core shopping
- [ ] Supabase project, migrations, Auth and RLS
- [ ] Budget creation, period and currency setup
- [ ] Shopping trip and manual cart entry
- [ ] Quantity editing and accurate currency calculations
- [ ] Atomic/idempotent purchase confirmation

## Milestone 2 — Scan to cart
- [ ] Camera / gallery and permission flows
- [ ] Private image uploads and Edge Function
- [ ] Structured extraction, manual review, error states
- [ ] Test with actual shelf labels and multi-product photos

## Milestone 3 — Insights
- [ ] Purchase history and detail
- [ ] Date filters, category insights and budget comparison

## Milestone 4 — Release readiness
- [ ] Android + iOS testing and accessibility checks
- [ ] Security, privacy, image retention and account deletion
- [ ] EAS builds and store listing preparation

## Phase 2
- [ ] Receipt extraction, correction and deduplication/reconciliation

## Workflow
Keep `main` stable; develop in `dev` and `feature/*`, with reviewed PRs for merges.
