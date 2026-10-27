# Smart Shop — coding agent notes

## Current tech stack
Expo **SDK 58**, React Native 0.88, React 19.3, Expo Router, TypeScript. Android is tested in matching Expo Go; target iOS later with development builds.

## Structure
- `src/app/`: screens, navigation
- `src/components/`: UI primitives
- `src/features/shopping/`: cart state and pure money functions
- `src/theme.ts`: visual theme
- `docs/ARCHITECTURE.md`: financial and persistence design
- `docs/ROADMAP.md`: milestones

## Rules
- Keep SDK 58 dependencies aligned; use `npx expo install --check` and `npx expo install --fix` rather than mixing native dependency versions.
- Model money in integer minor units (PHP centavos).
- Shopping carts represent estimated spending; only confirmed purchases contribute to actual spending.
- Never infer a retail price when a photo lacks a readable price.
- Keep secrets on secure backend functions and enable Supabase RLS when implementing persistence.
- No camera scanning or Supabase exists in current demo. Don't describe them as working.

## Run
```bash
npm install
npx expo install --check
npm run typecheck
npm run test:logic
npx expo start --clear
```

## Design identity
- Follow [docs/BRAND.md](docs/BRAND.md) for Smart Shop color tokens and brand elements.
- Always use `useAppTheme()` and `useUI()` for new themed screens; never hardcode light-only text/background colors.
- Appearance preference persists with AsyncStorage; shopping data does **not** yet persist.
