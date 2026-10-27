# Smart Shop

Cross-platform shopping budget tracker built with **Expo SDK 57**, **React Native**, **Expo Router**, and **TypeScript**. **Supabase** is the planned backend.

## Current development state (branch: `dev`)
An interactive, **in-memory demonstration** is implemented:
- Five tabs: Home, Cart, Add, History, Insights
- Editable PHP budget, sample shopping items, accurate centavo-based cart calculations
- Manual item entry and category selection; quantity defaults to 1
- Quantity +/- changes, remove item, checkout confirmation
- Session-only purchase history and spending by category

**Not yet implemented:** image capture or AI recognition, Supabase Auth/database, persistent sessions, multiple budget periods, receipts, production builds. The sample cart and changes reset on app restart.

## Run on Expo Go (Android)

Expo SDK 57 is chosen to match the Expo Go SDK guidance during the SDK 58 transition.

```bash
git clone https://github.com/devera-av25/smart-shop.git
cd smart-shop
git switch dev
npm install
npm run typecheck
npm run test:logic
npx expo start
```

Use an Expo Go version compatible with SDK 57. The app is not running remotely and has not been device-tested yet.

## Further reading
- [Development guide](docs/DEVELOPMENT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)

## Branches
- `main`: stable product specifications only (for now)
- `dev`: Expo app development and initial screen implementation
- `feature/*`: future scoped work

## Security
Never commit `.env` secrets, Supabase service-role credentials or AI API tokens. Server-side credentials belong inside Supabase Edge Functions. Supabase RLS will protect persisted user data.
