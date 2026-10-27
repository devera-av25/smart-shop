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
- Camera scanning is not implemented. The Supabase client, Auth and database schema are implemented behind configuration; live hosted integration has not been validated.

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

## Hosted Supabase policy (user-approved)
- **Only Supabase Cloud** is authorized for the backend. The user's existing hosted project is named **shop-mart**.
- Never create or start a local Supabase stack or require Docker, `supabase start`, a local database, or `supabase db reset`.
- For the existing hosted project, use a remote connection and migration deployment (e.g. `supabase link` + `supabase db push`), or an explicitly connected Supabase app.
- The **project display name** is not a project ref. Verify the target project before any database write.
- Do not assume the hosted project has already received migrations. Do not claim remote changes without confirmation.
- Keep migrations version-controlled in `supabase/migrations/` and never commit passwords or private backend keys.

## Cloud mode
- [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) covers manual hosted SQL migration and environment setup.
- `src/lib/supabase.ts` chooses cloud mode only if both Expo public variables exist.
- `src/features/auth/AuthContext.tsx` manages sign in and sign out.
- `src/features/shopping/ShopContext.tsx` uses RPCs for bootstrap and idempotent checkout and user-scoped Data API calls for cart and budget operations.
- Never claim cloud persistence is verified until hosted end-to-end security and data tests pass.

## Product imagery
- Images come from Expo SDK 58 `expo-image-picker` and `expo-image-manipulator`.
- Cart and purchase snapshots may have `image_path`; manual items must use the branded `ProductPhoto` placeholder, never a made-up stock image.
- Product photos are private in `shop-mart` Storage, restricted by owner UID and signed URL access. Never turn the bucket public or check in photos/secrets.
- Never assume AI identification exists; prices and names must be reviewed or entered by the user.
- Images remain attached to purchase snapshots after checkout. Deletion/cleanup policy for abandoned images is a future privacy task.

## Cloud AI vision extraction
- `supabase/functions/analyze-product/index.ts` is a deployed, authenticated Edge Function using DeepSeek Responses API (`deepseek-flash` vision) *only if* `DEEPSEEK_API_KEY` is configured in Supabase secrets.
- It returns structured `product_name`, `price_text` (nullable), `category` and confidence. Never invent prices; user approval is mandatory.
- `src/features/shopping/category-suggestions.ts` supplies offline category hints to manual products.
- **Development default: 100 AI attempts per user/UTC day**; adjustable 1–10,000 or NULL for unlimited via private admin-only Supabase setting. Atomic `claim_ai_scan_attempt` enforces the configured cap. Never expose a quota-bypass toggle to normal users. No provider key means no quota consumption or paid call.
- Photo sent to provider only for inference; regular private Storage upload occurs only on Add to cart.
- API keys stay in Supabase Cloud secrets; don't create `EXPO_PUBLIC_DEEPSEEK_API_KEY`.
- No actual paid DeepSeek provider request has yet been tested; test with opted-in API billing and an explicit spend cap first.

- Edge Function responses indicate `unlimited_scans` (bool) and `remaining_today` (nullable integer); never coerce NULL to 0 or assume a fixed 10-scan limit.
