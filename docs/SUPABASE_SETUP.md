# Supabase setup — Smart Shop

**This project does not have a connected Supabase instance yet.** The repository contains application integration code and SQL to apply to a project you own. You can use Supabase's hosted SQL Editor; Docker is not required.

## 1. Create or select a project
1. Sign in at https://supabase.com/dashboard.
2. Create a development project (choose a nearby region, for example Southeast Asia).
3. Go to SQL Editor and run the full migration in `supabase/migrations/20261027_000001_shopping_foundation.sql` once.
4. In Authentication > Providers, enable Email. For local testing, either confirm signup email addresses or adjust email confirmation in your development-only project.
5. In your project's Connect dialog, copy the project URL and **publishable** key. Do not copy the database password or service-role/secret key into the mobile app.

## 2. Configure Expo

Copy `.env.example` to `.env.local` and set:

```text
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

`EXPO_PUBLIC_*` variables are visible in the compiled mobile app. They are identifiers, not secrets. Row Level Security enforces privacy.

## 3. Install and run

```bash
git switch dev
git pull origin dev
npm install
npx expo start --clear
```

When **both** env vars are configured, the app shows sign-in/sign-up instead of sample data. Authentication uses email and password; your account's shopping budget, active cart, confirmed purchases and categories are persisted in Supabase. The Appearance preference remains on your device.

If you do **not** configure Supabase, the original local demo continues to work. Changing modes does not migrate demonstration entries to the cloud.

## 4. Verify (two accounts)

1. Sign up and confirm the email if confirmation is enabled.
2. Log in. The default overall budget is ₱2,000.
3. Change the budget, add a product, adjust its quantity and confirm the purchase.
4. Close and reopen Expo Go; sign in as the same account if needed. Check budget/history persist.
5. Sign out. Register/sign in as a **different account** and verify the first user's data is inaccessible.
6. Test double-checkout by reusing the same trip id in a second RPC; only one purchase should exist.

## MVP limits

- One overall PHP budget and one active cart per account. Budget periods and multiple trip budgets come later.
- Product scanning and receipt processing are not built.
- The SQL migration has not been run against your project by this assistant.
- Supabase credentials must never be placed in GitHub commits or messages.
- Do not share database passwords, access tokens, or service-role keys.

## SQL transaction safeguards

The RPC `checkout_trip(p_trip_id)` locks the trip, creates a purchase and immutable item snapshots within one database transaction and returns the original purchase ID on a retry. RLS limits reads and cart/budget edits to the authenticated owner.

**Important:** Integration must be tested in your own hosted Supabase project before treating the backend as production-ready.
