# AI-Assisted Product Scanning — Smart Shop

## Status and intent (October 27, 2026)

`shop-mart` is the **only** backend. The authenticated `analyze-product` Edge Function and SQL quota migration have been deployed to **Supabase Cloud**. The Expo app submits a compressed JPEG after selection, then shows editable suggestions for **product name, unit price and category**.

The Edge Function uses **OpenAI Responses vision API**, model `gpt-4.1-mini`, with strict JSON output. An image is sent directly to OpenAI's API from Supabase Cloud only **if** the project owner configures a valid `OPENAI_API_KEY`. No provider API key has been installed by the assistant and **no paid vision request has been validated yet**.

**ChatGPT Plus/Pro is separate from API billing.** A funded API account is required. Pricing and charges can change; check the current model pricing and set a strict usage budget in the OpenAI API billing settings before enabling a key.

References: https://developers.openai.com/api/docs/guides/images-vision and https://developers.openai.com/api/docs/guides/structured-outputs

## Activation in the hosted Supabase dashboard

1. Obtain an OpenAI API key **from your own API account**. Do not share it in chat.
2. In the OpenAI API dashboard, set a low spend budget / alerts before using billable inference.
3. Open the existing [shop-mart Edge Function Secrets](https://supabase.com/dashboard/project/fkhemjffwfalnmrnzfpb/settings/functions), and set the secret **`OPENAI_API_KEY`**. Never use an Expo public variable or commit it.
4. No local Supabase, Docker, local Edge Function server or new project is needed. The latest hosted function is already deployed.
5. Pull branch `feature/ai-product-extraction` in the Expo app, `npm install`, `npx expo start --clear`, then select a clear product/price image. The analysis starts automatically.

If the key is absent/invalid, the UI reports that AI is unavailable and you can continue manual entry, including automatic category hints from typed product names.

## Returned fields and safety rules

- `product_name`: name if recognizable/readable, otherwise empty
- `price_text`: **only one clearly visible, associated unit price**, otherwise empty; never guessed from general product knowledge
- `category`: Groceries / Dairy / Household / Personal care / Other, preselected and always editable
- `confidence`: high / medium / low; low-confidence prices are not auto-filled
- `multiple_products`: true makes the price empty and warns the user
- `note`: short explanation of ambiguity
- `remaining_today`: quota indicator

The user must review fields and tap **Add to cart** to make any shopping/cart change. The same private product photo stays attached to the cart and history through checkout.

## Cost and privacy controls

- **10 attempts/account/UTC day** enforced atomically through `public.claim_ai_scan_attempt`; retries count too. The per-account quota is an anti-abuse cap, **not a substitute for the provider-wide API spend limit**.
- No API key = no paid call and no quota claim.
- Only images chosen for AI scanning are sent to the provider; automatic analysis occurs immediately after selecting one, as explained on-screen.
- EXIF metadata is stripped and image resolution capped before analysis; the provider still receives photo content and may process it under its own API data policies.
- Function does not record or log full image content. Regular product photos are stored in user-private Supabase Storage only after the user adds them.
- No OCR provider or image recognition runs locally. The manual-entry path remains supported.
- A scan can fail (slow provider, network, unclear price); the user can enter details manually without blocking the cart.

## Remaining QA

- Verify a **funded, opted-in provider key** with real supermarket images after the owner has configured it.
- Confirm currency/price extraction, category precision and uncertain/no-price behavior with multiple photos.
- Confirm quota resets after UTC midnight and test tamper resistance; real API costs apply to calls unless mocked.
- Improve photo lifecycle cleanup, provider error reporting, and multi-item image review later.
