# DeepSeek-assisted product scanning — Smart Shop

## Provider decision (October 27, 2026)

The user selected **DeepSeek** for product-image recognition. The hosted `analyze-product` Supabase Edge Function uses the official **`deepseek-flash`** vision-capable model through the **DeepSeek Responses API** at `https://api.deepseek.com/responses`. There is **no OpenAI fallback**.

Official DeepSeek docs:
- Vision input: https://api-docs.deepseek.com/guides/vision/
- Responses API and structured JSON: https://api-docs.deepseek.com/guides/responses_api/
- Pricing: https://api-docs.deepseek.com/quick_start/pricing/

Current integration is deployed to the existing hosted **shop-mart** project. The branch `feature/ai-product-extraction` includes the Expo review UI. A real paid DeepSeek scan has **not yet been confirmed**; keep the PR in draft until phone QA passes.

## Activate securely (Supabase Cloud only)

1. Create or use a **DeepSeek Platform API** account at https://platform.deepseek.com/ and obtain an API key.
2. Review DeepSeek billing, prepay credits if required, and monitor your balance. Prices are token-based, including image tokens.
3. Open the existing [shop-mart Edge Function Secrets](https://supabase.com/dashboard/project/fkhemjffwfalnmrnzfpb/settings/functions) and save the key with the exact name **`DEEPSEEK_API_KEY`**.
4. Do **not** share the key in chat, GitHub, Expo `.env.local`, or any `EXPO_PUBLIC_*` variable.
5. Update your locally checked-out `feature/ai-product-extraction` branch, `npm install` if necessary, and restart `npx expo start --clear`.

The old `OPENAI_API_KEY` name is **not** used by the function. If that secret exists, it does not activate AI scanning and can be revoked/removed by the project owner separately.

## Behavior

A user choosing a photo in Expo Go automatically sends its compressed JPEG (EXIF stripped) to the **Supabase Cloud** function. Only when the DeepSeek key is configured does the function forward the image to DeepSeek. A strict structured response suggests:

- `product_name`: recognized product, or null if uncertain
- `price_text`: a clearly visible and associated **single unit price**, or null. Never guess
- `category`: Groceries, Dairy, Household, Personal care, or Other
- `confidence`: high, medium, or low
- `multiple_products`: when several products could match the price, keep the price empty
- `note`: short ambiguity explanation
- `remaining_today`: daily scan attempts remaining when a finite allowance is configured; `null` for unlimited
- `unlimited_scans`: true when the administrator has enabled unlimited development scans

The app prepopulates name, price and category when sufficiently reliable, protects user edits from delayed responses, and **never automatically adds a product to the cart**. The user reviews and confirms all fields.

Manually typed product names also trigger **offline category hints** even when DeepSeek is not configured. No-price photos and provider errors preserve manual entry.

## Cost, privacy and security

- A **Supabase Cloud administrator-controlled quota** defaults to **100 attempts per authenticated account per UTC day** during development, including retries. It supports 1–10,000 or `NULL` for unlimited. This is not a monetary spend cap: monitor DeepSeek billing.
- The DeepSeek key stays only in hosted Supabase Edge Function secrets; it is never delivered to the phone.
- Non-thinking mode is requested to reduce token use and latency; image detail is preserved to read shelf labels.
- Recognition sends image content to DeepSeek under its applicable API data terms. Do not photograph personal information unnecessarily.
- No analysis image is permanently stored by this function. Adding to the cart separately saves a product image to private Supabase Storage with owner-only access.
- This is **Supabase Cloud only**, not a local database, Docker, or local Edge Function server.

## End-to-end QA pending

1. After the owner configures `DEEPSEEK_API_KEY`, photograph one product with a clearly readable price. Confirm the suggested name, unit price and category.
2. Photograph a product without visible pricing. **The price should remain blank.**
3. Test an ambiguous shelf label or multiple products; no guessed price.
4. Manually change a field during analysis; it must not be overwritten afterward.
5. Test a manually entered item without an image and confirm offline category suggestions and the placeholder still work.
6. Verify the photo is still present after checkout, in History, and after app restart.

Keep this PR unmerged until the provider configuration and real image scans are validated.


## First live DeepSeek QA result — October 27, 2026

User-provided Android Expo Go screenshots confirm three DeepSeek image recognition calls with **high** reported confidence:

| Test image | Expected | Observed | Result |
| --- | --- | --- | --- |
| Safeguard Bar Soap Pink 115g x6, label ₱278.75/PC | Product name, shown pack price, Personal care | Correct name, ₱278.75, Personal care | PASS |
| Fresh Milk 1L, label ₱110.50 | Product name, ₱110.50, Dairy | Correct name, ₱110.50, Dairy | PASS |
| Herbal Shampoo 400mL, no price visible | Product name and Personal care, **no price** | Herbal Shampoo, Personal care, blank unit price | PASS |

The photographed image was sometimes displayed on another screen; recognition still matched the depicted label. The three calls consumed three user-scoped scan attempts (the allowance was still 10 during that test). On October 27 the allowance was subsequently raised to 100.

**QA nuance:** The Safeguard unit label `/PC` applies to the pictured `115g ×6` retail pack; it is **not** a price per individual soap bar. Current item quantity 1 represents one sellable pack.

**Next checks:** Save a recognized item to the cart and verify its stored price, category and photo through checkout; test a no-photo manual entry; then assess more difficult shelves. The scan review now labels name/price recognition individually and warns that a retry consumes another scan attempt.

## Adjustable scanning allowance — deployed October 27, 2026

The migration `20261027104559_configurable_ai_scan_allowance` is applied to hosted **shop-mart**. It adds a private singleton `private.ai_scan_settings` table, updates the atomic quota RPC, and retains usage history. **The current development setting is 100 attempts per signed-in account per UTC day**, raised from 10. Tests confirmed finite and unlimited behavior within rolled-back transactions; no scan quota was consumed by those tests.

To change the allowance, open **Supabase Dashboard → shop-mart → SQL Editor** and execute **one** of these administrator-only SQL statements. Do not run them from an Expo app or an authenticated mobile session.

```sql
-- 250 attempts per account/day (allowed range: 1 to 10,000):
update private.ai_scan_settings
set daily_limit = 250, updated_at = now()
where singleton = true;
```

```sql
-- Unlimited during controlled development: STILL INCURS DEEPSEEK API COSTS.
update private.ai_scan_settings
set daily_limit = null, updated_at = now()
where singleton = true;
```

```sql
-- Restore a conservative production setting, e.g. 10/day:
update private.ai_scan_settings
set daily_limit = 10, updated_at = now()
where singleton = true;
```

```sql
-- Read current limit and today's aggregate usage without changing anything:
select daily_limit from private.ai_scan_settings where singleton = true;
select coalesce(sum(used),0) as attempts_today
from private.ai_scan_quota where usage_day = (now() at time zone 'UTC')::date;
```

The quota is **global configuration, per-user enforcement**: changing `daily_limit` changes the maximum for every signed-in account, but each account tracks its own usage. Existing counters carry over, reset naturally on the next **UTC day**, and are not reset by changing the allowance. Under unlimited mode, the function returns `unlimited_scans: true` and tracks usage while omitting a finite remaining count.

**Security:** the settings table is in the unexposed `private` schema. Mobile users cannot read or update it. We deliberately did **not** add a client-side button that would allow anyone to disable the quota. The DeepSeek account's own funding/spending controls remain essential. Before public release, lower the limit, implement anti-abuse protections, and consider separate development/production cloud projects.

## Remaining acceptance test

Use an AI-prefilled product, verify its suggested name/unit price/category/photo in Cart, complete checkout and verify its persisted details in History after app restart. This confirms the end-to-end path beyond the already passed recognition-only QA.
