# Smart Shop

Mobile shopping budget tracker built with **Expo + React Native + TypeScript**, with **Supabase** planned for authentication, persistent budgets, shopping trips, purchases, and scan processing.

## Product direction

**MVP: live scan-to-cart shopping.** Shoppers set a budget, scan or upload a product/price-label photo, verify the recognized item and price, adjust quantity (default 1), and monitor their estimated cart total. Only finalized purchases count as actual spending. Receipt recognition and purchase reconciliation are planned for phase two.

## Status

Repository initialization in progress. This project is not yet connected to Supabase or an AI image-processing provider.

## Local development

Requires Node.js 22+ and Expo Go (SDK-compatible). After cloning:

```bash
npm install
npx expo start
```

See `docs/ARCHITECTURE.md` and `docs/ROADMAP.md` for implementation direction.

## Branching

- `main`: stable integration baseline
- `dev`: upcoming development integration branch
- `feature/*`: feature branches; merge using pull requests

## Security

Never commit `.env` secrets or Supabase service-role credentials. Client code may use only Supabase's publishable/anon key together with Row Level Security (RLS). AI provider credentials belong in secure server-side functions.
