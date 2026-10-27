# Smart Shop — Local development

## Starting point
- Expo SDK **57** with TypeScript and Expo Router.
- Matches Expo's October 2026 guidance for **physical-device Expo Go** during the SDK 58 transition.
- The dashboard, budget editor, manual item entry, shopping cart, session checkout, history, and insights are implemented as a local demo.
- **Not connected to Supabase.** No data is synchronized or saved across launches.
- Image scanning is not enabled yet; the Add tab explains what will arrive in Milestone 2.

## Run on Android using Expo Go
Install Node.js 22+, npm, and Expo Go compatible with SDK 57, then:

```bash
git clone https://github.com/devera-av25/smart-shop.git
cd smart-shop
git switch dev
npm install
npm run typecheck
npm run test:logic
npx expo start
```

Scan the QR code from Expo Go or press `a` to use an Android emulator.

If Expo Go reports an SDK mismatch, install the appropriate SDK 57 version from https://expo.dev/go or upgrade the project only after confirming store-compatible Expo Go.

## Try the first demo
1. On Home, inspect the ₱2,000 demo budget and sample cart.
2. Tap **Edit budget** to change it.
3. Open **Add**, enter a product name, positive unit price, and category.
4. Open Cart, adjust quantities with ± and check the projected remaining budget.
5. Confirm checkout to record a local purchase.
6. Visit History and Insights to inspect recorded spending.

The app deliberately starts with two sample products. Data exists only in React state.

## Quality checks
```bash
npm run typecheck
npm run test:logic
```

The GitHub pull-request validation additionally tries an Android JavaScript bundle export.

## Rules
- Cart totals are prospective only; confirmed purchases contribute to actual spending.
- Unit prices are stored in minor units (centavos for PHP), not peso floats.
- Avoid adding packages until Expo SDK support is checked.
- Never commit secrets. Do not add a Supabase service-role key to Expo.
- Keep `main` stable; development happens on `dev` or `feature/*`.

## Next
Supabase schema/Auth/RLS, durable shopping-trip and purchase records, then secure camera/AI scanning.
