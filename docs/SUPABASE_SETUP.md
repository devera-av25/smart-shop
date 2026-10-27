# Supabase Cloud setup — Smart Shop

## Agreed backend environment

- **Project name:** `shop-mart` (already created by the user in the online Supabase Dashboard)
- **Environment:** Supabase Cloud **only** — hosted PostgreSQL, Authentication, Storage and Edge Functions
- **Frontend:** Expo SDK 58 app runs locally on the developer's Mac and in Expo Go on Android
- **No local Supabase server, local PostgreSQL instance, Supabase Studio container or Docker.**
- This repo does not contain a Supabase project URL or access credentials. A project name is **not** the Supabase project reference or URL.
- The first migration has been **deployed and verified** against `shop-mart` through its connected Supabase Cloud integration.

## 1. Locate your existing hosted project

Open https://supabase.com/dashboard and select **shop-mart**. Obtain the **project reference** from the address, which resembles:

```
https://supabase.com/dashboard/project/<PROJECT_REF>
```

Use the **Connect** panel of this same project for its **Project URL** and **publishable** key. Never commit passwords, personal access tokens, service-role or secret keys.

## 2. Hosted migration status (no Docker)

**Already deployed to the hosted project on October 27, 2026. Do not apply the same initial migration again.** For later changes, use a remotely linked CLI workflow or a connected hosted Supabase integration.

The migration filename `supabase/migrations/20261027080356_shopping_foundation.sql` matches the hosted migration history entry `20261027080356`. It is version controlled in GitHub. **Do not re-run this first migration.**

For future changes, create a *new* timestamped migration and apply it against the **linked cloud project** using the Supabase integration or the remote CLI workflow. Run `supabase migration list` and `supabase db push --dry-run` first to inspect discrepancies. Do not use `supabase start`, `supabase db reset` or any local Supabase database/Docker workflow. Verify the cloud target is `shop-mart` before writing.

**Alternative: dashboard-only workflow.** The hosted project's SQL Editor can run the contents of the migration file without Docker. However, direct SQL Editor execution bypasses the Supabase CLI migration-history table and can create synchronization problems if you later use `db push`. Pick **one** deployment strategy and keep it consistent. A connected Supabase app in ChatGPT can also be used to inspect and work with the hosted project, once you explicitly connect and authorize it.

Do not run the migration more than once without checking what is already deployed. Do not deploy to another project that happens to have a similar display name.

## 3. Authentication and Expo client

In the **shop-mart** dashboard, verify that Email authentication is enabled. Follow its confirmation-email flow when signing up.

Copy `.env.example` to `.env.local` at your Expo project's root and set:

```text
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

These `EXPO_PUBLIC_*` variables are compiled into the mobile app. The publishable key is designed for clients, and **Postgres Row Level Security** is required to protect user data. Never use a secret or service-role key in these variables.

```bash
npm install
npx expo start --clear
```

When both values are set, the app attempts Supabase Email login and remote shopping data operations. With neither value, it stays in its in-memory demo mode. Demo shopping data is not migrated to the cloud automatically. Appearance preferences remain saved locally on the device.

## 4. Verify against shop-mart

1. Complete Email sign-up and log in to the **shop-mart** backed app.
2. Confirm a new account gets the default ₱2,000 overall budget and an active shopping trip.
3. Change the budget, add a product, adjust quantity, and confirm a purchase.
4. Restart Expo Go, sign in to the same account if needed, and verify the budget and purchase remain.
5. Test with a second account. Its budget, cart and purchases must be separate from the first account.
6. Confirm a repeated checkout for the same `trip_id` returns the existing purchase rather than recording another expense.
7. In the hosted dashboard, inspect the expected tables and enable RLS as described by the migration.

## Limits and safeguards

- One overall PHP budget and one active cart per account are currently supported. Multiple budgeting periods come later.
- Image scanning and receipt extraction are not built.
- The hosted migration, signed-in shopping flow, cart persistence and one successful checkout **have been verified** using Expo Go and Supabase database inspection.
- Read-only owner/other-user RLS tests and repeated checkout idempotency checks passed. Real second-account app isolation was confirmed by the user on October 27, 2026. Full production security and privacy review is still pending.
- Keep committed SQL migrations as the source of truth, regardless of how they are deployed.
- Hosted Supabase credentials must not appear in Git commits, issue comments, screenshots of sensitive settings, or chat messages.

## Confirmed cloud deployment
- Project ref: `fkhemjffwfalnmrnzfpb`
- Region: `ap-northeast-1`
- API URL: `https://fkhemjffwfalnmrnzfpb.supabase.co`
- Applied migration: `20261027080356_shopping_foundation`
- Six application tables created; RLS enabled; ten policies registered
- Supabase security advisor reports two **intentional** `SECURITY DEFINER` warnings for user-scoped bootstrap and checkout RPCs; test cross-account isolation before production rollout
- Set the publishable key locally from Supabase **Connect / API Keys**, not in GitHub

## Live test result — October 27, 2026

- A signed-in account created a cart item in the hosted database, edited its quantity from 1 to 2 and completed checkout in Expo Go.
- The user confirmed that the cart survived an app restart, and History and Insights displayed the completed purchase.
- Independent hosted SQL inspection showed **one purchase** (₱221.00), **one purchase-item snapshot** with quantity **2**, **one completed trip**, **one new active trip with zero cart items**, and matching item snapshot/purchase totals.
- Read-only impersonation of an existing signed-in user's JWT subject (Postgres `authenticated` role) saw their purchase, while an unrelated synthetic user subject saw zero rows across budgets, trips, carts and purchases.
- Checkout was safely re-invoked for the completed trip in a rolled-back transaction under an authenticated-user context; it returned the existing purchase. The database still contained exactly one purchase.
- On October 27, 2026, the user tested a second real mobile account: it had its own fresh budget, empty cart and no access to the first account's purchase; returning to the first account preserved the original purchase. Read-only SQL checks under each authenticated user's identity corroborated one visible budget per account and purchase visibility limited to the purchasing account.

## Private product photo storage — October 27, 2026

Applied migration `20261027092820_private_product_photos` to the existing **shop-mart** project. It adds nullable `image_path` to `cart_items` and `purchase_items`, updates the transaction-safe checkout function to preserve photo references, and creates **private** `product-photos` Storage with 5 MB JPEG limit and authenticated user-folder policies for upload, read and delete.

- App transforms captured/selected images to JPEG at a maximum of 1280px wide, strips EXIF, compresses the image and only uploads after validated product details are submitted.
- Storage paths use `<auth.uid()>/...` and are never public URLs. The app requests expiring signed URLs to render thumbnails.
- Existing user items have `image_path = NULL` and display a branded product illustration. No backfill or fake images.
- Uploaded images are retained across checkout so History can display the original photo.
- There is no AI/OCR extraction yet. Missing prices must be entered by the user.
- Privacy/lifecycle backlog: cleanup of abandoned uploads (e.g. interruption between upload and DB insert), retained historical-photo deletion policy, photo size QA and iOS device testing.

This migration has already been applied remotely. **Do not reapply it**. It is safe to add new migration files for future changes; do not use Docker or a local Supabase database.

## Image-upload QA result — October 27, 2026

- User confirmed both Camera and Gallery image selection work through Android Expo Go.
- Independent Supabase read-only checks found one private uploaded photo linked to a cart item; another item had no photo and correctly retains a null image reference.
- The product photo bucket is **not public**; simulated user 1 can read the uploaded image, while simulated user 2 cannot see it or the first user's photographed cart row.
- This does not yet establish photo preservation on a completed purchase: the existing completed purchase predates image support. Complete an image-backed checkout test in the next QA pass.

## Photo checkout persistence — verified October 27, 2026

- User confirmed photographed purchase image displays in History after restarting Expo Go.
- Read-only hosted SQL verification found a completed purchase item with a non-null `image_path` matching an existing object in private `product-photos` Storage.
- This completes photo persistence through checkout. Other outstanding tasks include camera-denial fallback, orphan cleanup/retention, and AI extraction.

## AI product-recognition service

The hosted `analyze-product` Edge Function was deployed to **shop-mart** with `verify_jwt = true`. It checks the signed-in account, processes a transient compressed image through the optional DeepSeek paid vision provider, and returns a structured suggestion. The key is **never** passed to Expo.

Applied migration `20261027100505_ai_scan_daily_quota`: private per-account daily usage records and a user-scoped quota RPC. The function returns a 503 manual-entry fallback if `DEEPSEEK_API_KEY` has not been configured. No billable DeepSeek request happens in that state.

See [AI_SCANNING.md](AI_SCANNING.md). **Do not reapply** either already deployed migration.

The vision provider is DeepSeek's official `deepseek-flash` image-capable model through `https://api.deepseek.com/responses`. Configure the `DEEPSEEK_API_KEY` secret in hosted Supabase only; no other AI provider key is required. Per-token API charges may apply.

## Development AI quota configuration — October 27, 2026

Applied `20261027104559_configurable_ai_scan_allowance` to **shop-mart**. The previous 10-attempt/day restriction has been replaced by an admin-configurable limit: 100/day is active for development; 1–10,000/day and NULL (unlimited) are supported. The current account usage remains intact, and two transaction-rolled-back SQL tests verified finite and unlimited behavior. The server-side `analyze-product` function includes a boolean `unlimited_scans` indicator and a nullable `remaining_today`. Ordinary clients cannot change the cap. Refer to [AI_SCANNING.md](AI_SCANNING.md) for SQL Editor commands and cost warnings.
