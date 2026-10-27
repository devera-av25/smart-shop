# Coding agent guidance — Smart Shop

This is an Expo SDK 57 / TypeScript / Expo Router app, initially targeting Android Expo Go and designed for later iOS distribution.

## Layout
- `src/app/`: screen routes and navigation
- `src/components/`: shared presentation components
- `src/features/shopping/`: cart state and pure financial calculations
- `src/theme.ts`: current visual theme
- `docs/ARCHITECTURE.md`: agreed product and data rules
- `docs/ROADMAP.md`: implementation milestones

## Requirements
- Preserve strict TypeScript and Android/iOS compatibility.
- Keep centavo-based money arithmetic in pure functions and test changes.
- Never treat unconfirmed carts as purchases.
- Scanned prices must be visible in the image or manually confirmed; never hallucinate store prices.
- Keep Supabase service-role, vision-provider keys, and private credentials off the client.
- Use Supabase RLS for end-user resources when persistence is added.
- Favor Expo Go-compatible packages during the initial milestones.
- Do not claim camera scanning, persistence, or stores are implemented before they are tested.

## Current state
In-memory demonstration with five tabs, budget editor, manual item entry, quantity editing, checkout, history, and category insights. Camera capture, Supabase storage, auth, and receipt processing are **not built**.

## Validation
`npm install`, `npm run typecheck`, and `npm run test:logic`; GitHub pull-request CI includes `npx expo export --platform android`.
