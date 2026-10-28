# Smart Shop — local development (Expo SDK 58)

## Requirements
- Node.js 22.13+ and npm
- Expo Go on Android for SDK **58** (the version reported by the installed Expo Go app)
- A Mac or Windows/Linux workstation

## Update your existing checkout

If you already cloned the repository and are seeing **"Expo Go SDK 58, project SDK 57"**, replace local SDK 57 files with the latest `dev` commit:

```bash
cd smart-shop
git switch dev
git pull origin dev
npm install
npx expo install --check
npx expo start --clear
```

Stop any existing Expo process with Ctrl+C before restarting. On your Android device, reopen your existing Expo Go (SDK 58) and scan the new QR code.

If Expo reports dependency incompatibilities locally:

```bash
npx expo install --fix
npx expo-doctor
npx expo start --clear
```

If you have uncommitted local changes before pulling, save them first.

## New checkout

```bash
git clone https://github.com/devera-av25/smart-shop.git
cd smart-shop
git switch dev
npm install
npm run typecheck
npm run test:logic
npx expo start
```

## Supabase-backed mode
The app includes optional Supabase Email authentication and persistence for budgets, active cart, completed purchases, and spending categories. The existing hosted **shop-mart** project has been provisioned and verified. Configure `.env.local` using [Supabase setup](SUPABASE_SETUP.md); do not reapply the initial migration.

When environment variables are absent, the original in-memory demo is preserved.

## Included functionality
- Five tabs: Home, Cart, Add, History, Insights
- Editable overall PHP budget and sample shopping items
- Manual product entry, category selection, quantity editing
- Cloud-backed checkout, purchase history and category insights (when connected to `shop-mart`)
- Distinctive Smart Shop dashboard and device-saved System / Light / Dark themes (Home top-right ◐ → Appearance)

**Camera / Gallery capture and private image attachments are implemented.** AI extraction, receipt parsing, and budget time periods are not yet implemented. Initial hosted migrations and two-account shopping security tests passed.

## Checks

```bash
npx expo install --check
npm run typecheck
npm run test:logic
npx expo export --platform android
```

GitHub CI runs these checks for the open development pull request.

## Notes
- SDK 58 aligns with React Native 0.88 and React 19.3.
- To publish to Android and iOS, we'll use Expo development/production builds rather than depending on Expo Go as a shipping runtime.
- `main` is reserved for stable code; current development lives on `dev`.

## Theme QA on Android
1. Open Home and tap the ◐ icon in the top right.
2. Select **Dark**. Return to Cart, Add, History, Insights and Budget; text and surfaces should remain readable.
3. Select **Light**, and confirm all screens update immediately.
4. Select **Use device setting**, then toggle Android's system dark theme; the app should follow it.
5. Force-close and reopen the app to verify the selected preference persists.

The **theme preference is saved locally** with AsyncStorage. Budgets, carts, and purchase history persist in hosted Supabase when cloud mode is configured; only offline demo mode uses temporary shopping data.

## Camera / gallery milestone QA (Android)

1. On Add, tap **Camera** and allow access. Capture a product; ensure its actual photo appears in the review stage.
2. Enter a name and *visible* price, pick a category, tap **Add to cart**; verify the item thumbnail shows the captured photo.
3. Tap the thumbnail to inspect a larger version, then verify the image is still present after restarting Expo Go.
4. Confirm checkout; verify History and Home retain the original image.
5. Add another item manually without picking any image. Verify the branded bag illustration shows in the review stage, cart and History.
6. Test Gallery with a previously taken image and verify it is converted into a supported JPEG.
7. Deny camera permission; verify the app explains the problem and manual entry / Gallery remain available.
8. Sign out and log into a different account; private photos from the previous account must not appear.
9. Verify old purchases created before image support still show the placeholder.

Photo uploads go to private hosted Supabase Storage, **not** a local Supabase server. AI detection is a later milestone.

## Photo capture validation (October 27, 2026)
- User reported that Camera and Gallery both work on Android in Expo Go.
- Supabase Cloud audit confirmed one privately uploaded photo linked to a cart item, plus another manual cart item with no photo.
- Owner-only read access confirmed: the first account can view its photo, the second account cannot. The bucket is private.
- The camera-permission denial flow, checkout + History image retention and orphan cleanup remain to be verified separately.

## AI recognition setup and QA
- See [AI_SCANNING.md](AI_SCANNING.md) for the separately billed DeepSeek API key in **Supabase Cloud** Edge Function secrets.
- With `DEEPSEEK_API_KEY` missing, photo selection may show "AI recognition is not enabled yet"; all manual entry, offline category hints, photo uploads and checkout remain available.
- With the key enabled, select a price-label image and verify auto-populated **name, price and category**; check that the photo is still reviewed before Add.
- Test a product with *no visible price*: price must remain empty.
- Test several products in one frame: the price must not be invented or automatically taken from an unrelated product.
- Test manually typed "milk", "shampoo", and "detergent" without photos for category hints; verify touching a category chip overrides hints.
- Test user typing during recognition: delayed AI output must not overwrite the edited value.
- Test second account's independent quota and current configurable 100-request daily cap (do not repeatedly burn paid credits for this test; use test/mocked responses in a nonproduction environment).

## Managing the scan allowance without Docker

Use the **shop-mart hosted SQL Editor**, not a mobile UI or local database. The limit defaults to **100 attempts per account/day** in this development environment. To enable unlimited in development, set `private.ai_scan_settings.daily_limit = NULL` as documented in [AI_SCANNING.md](AI_SCANNING.md). To restore limits, set a number from 1 to 10,000. Only a project admin may update this private setting; running out of attempts never prevents adding products manually. Even unlimited app scans can incur DeepSeek token charges.

## Default Fast Scan Mode (Android QA pending)

**Product decision:** Adding an item should not redirect users to Cart. When they tap **Add & scan next**, a successful save clears the current image and item fields, shows a saved confirmation, dismisses the keyboard and returns the form to the camera/gallery area. The user can scan the next product, select Gallery, or manually type another. A compact current-trip summary shows items, estimated cart total and projected remaining budget; **View cart** and the Cart tab remain available anytime.

Regression checklist: add photo-based and manual items in succession; verify the cart count/subtotal after each save; verify failed saves preserve the photo and fields; try rapid double taps; confirm that checkout still happens only from Cart. Nothing in this feature requires a database migration, AI API change, or local Supabase server.

## Smart quantities and cart duplicate handling (Android QA pending)

On Add, matching is intentionally **conservative** and uses only items already in the current cart. A case/space-insensitive name match must preserve the product's full variant, volume, and pack count. The same product name **and** category **and** unit price (integer centavos) triggers a native dialog: Increase quantity, Add separately, or Cancel. Choosing Increase quantity updates the existing item's quantity by 1, keeps the original image, and does not upload a new photo; choosing Add separately saves the new item's photo. The user remains on the Add screen after either successful action.

A same-name item at another price or with another category triggers a warning that offers only Add separately or Cancel, because merging it would distort per-item costs. Differing pack counts/volumes are distinct products; not even a duplicate suggestion is shown. Product matching never automatically changes quantities, prices or categories. A save lock prevents repeated presses while waiting for the dialog or backend; errors preserve the draft so users can retry. These changes reuse the existing Supabase RLS-backed cart and do not require database migrations or billable DeepSeek requests.

**Android QA scenarios:** Add the same Fresh Milk 1L at ₱110.50 twice, choose Increase quantity and verify exactly one row with quantity +1. Repeat and choose Add separately to create two rows. Try ₱120.00 for the same product; only Add separately should be offered. Scan Safeguard 115g ×6 and then 115g alone; they should remain distinct. Cancel the duplicate prompt and confirm the cart remains unchanged. Test manual and photo scanning, interrupted saves and rapid double taps.

## Remember previously purchased products (Android QA pending)

The **Add** screen now includes a **Buy again** section derived from completed purchases already loaded through owner-scoped Supabase RLS. The latest price, category, name/pack size, and historical thumbnail are available for reference. Tapping a previous product inserts its name and category into the review form, **clears the current price**, and leaves the user in the default Fast Scan flow. Historical photos are shown only as previews; a new cart row does not silently reuse an old photo. A separate photo can be taken normally if wanted.

When typing at least two characters in the product name, matching previously purchased items appear as selectable suggestions; only an **exact normalized name** may suggest its previous category automatically. No approximate product, pack size, or historical price is committed by text matching. Selecting a historical item with a nonempty draft asks permission before replacing the unsaved name, photo, category and price.

Last purchase price remains a **reference**. A user must either type the current shelf price manually or explicitly select **Use last price (confirm first)** and confirm the shelf price matches today before the old amount is copied into the input. A prior price is **never** silently reused and no item is saved until the existing **Add & scan next** flow is confirmed. The existing duplicate-quantity dialogs remain authoritative.

**Costs and privacy:** This shortcut uses the current account's downloaded purchase history; opening it or typing a product name does **not** call DeepSeek or consume AI quota. Photographing a new item still invokes DeepSeek as before. Current ShopContext snapshots are hidden while changing signed-in accounts to prevent stale purchase suggestions from leaking into another user's UI. No schema migration, additional backend RPC or DeepSeek change is needed.

**Android acceptance cases:** 
1. With a completed Fresh Milk 1L purchase in History, open Add and select it from Buy again. Name/category should fill; unit price must be blank and historical price labeled.
2. Confirm the last price **only when the current shelf price matches** and verify that the input receives the historical price only after confirmation.
3. Type part of a historical product name. Select a suggestion; ensure variants (500mL vs 1L, single bar vs six-pack) are distinct and no guessed price is entered.
4. Begin manually entering a different product, then select a historical item. Cancel Replace and ensure the draft stays untouched; accept Replace and confirm fields are reset safely.
5. Add selected product at a *new* current price: existing duplicate prompts still preserve different prices. Verify Save & scan next stays on Add.
6. Switch between two accounts and confirm only each account's purchases appear; no prior account history flashes into the next account's Add page. Verify no API quota is spent without a photo.


## Real-time budget guidance — Android QA pending

The **Add** screen previews the estimated budget impact as soon as a valid shelf price is entered or recognized, before the item is saved. After **Add & scan next**, the current trip's planned cart amount and projected remaining budget update without opening Cart. Cart distinguishes completed purchases (actual spending) from items in the current cart (planned spending); Home warns when the combined forecast approaches or exceeds the overall budget. Forecast warnings do not block adding or checkout. A positive overall budget is required for warnings; zero/unset budgets show a Set Budget prompt.

**QA checklist:** Start with a known budget such as ₱500 and known completed-purchase balance. Preview a ₱150 item before saving; add it and verify the cart forecast on Add. Reach 80% of the limit for a warning; reach exactly 100% for an at-limit message; exceed the limit for a warning including the exact exceeded amount. Test increasing/decreasing a cart item's quantity, then checkout: the cart should reset to zero while actual spending increases by the completed purchase amount, without double counting. Check Home and Cart after each action, and try light/dark themes, manual entry, AI photo recognition and Buy Again. Verify a zero/unset budget shows setup guidance rather than a false over-limit warning.

No Supabase migrations, Edge Function changes, Docker, or additional AI calls are needed. All calculations use integer centavos.


## Reuse Buy again product thumbnails — Android QA pending

**Behavior:** Selecting a Buy again product with a historical photo now reuses the **existing private Supabase Storage image path** when saving a new cart entry. The photo appears in the Add preview immediately, then remains in Cart and completed History without a second upload or DeepSeek call. If the newest purchase of that product lacks a photo, an older photo for the same normalized product and category may be used. The previous paid price remains merely a reference: today's price must still be provided or explicitly confirmed.

The reused photo must have the signed-in user's own storage-path prefix, be present in their completed purchase history and match the current full product name (including variant and pack size). Changing to another product clears the inherited photo. Choosing Camera/Gallery replaces it with a new photo, while **Remove photo** clears it. Successful saves clear the selection for the next Fast Scan item; failed saves preserve it. Shared historical objects are never deleted on new-row insert failures. Future photo retention/cleanup must account for multiple carts and purchase snapshots referring to the same path.

**Android QA:** (1) Buy again a previously purchased photo-backed item, enter today's price, save, and verify identical image on Add, Cart and History after checkout/restart. (2) Change its product name to another variant and confirm the old photo disappears before save. (3) Tap Remove photo and verify a placeholder is saved. (4) Choose Gallery/Camera to replace the old photo, verify the new photo is saved instead. (5) Test duplicate Increase quantity; existing row and photo stay unchanged. (6) Switch account and verify the previous user's photo and draft are hidden; no photo from another account can be reused. (7) Test a latest purchase without photo but an older same-product photo. Verify the previous price is *never* entered automatically.

This is a client-only change backed by existing RLS; no migration, provider configuration, Docker or extra scan calls required.


## Phase A — Compact Add wizard (Android QA pending)

The Add tab now starts with Camera, Gallery, Enter manually, recent Buy again shortcuts and a compact cart/budget summary. After taking/selecting a photo, the wizard opens with the real thumbnail visible and a centered circular spinner while the single recognition request runs. Once complete, the same photo stays beside the editable name, shelf price and category. The fixed Add & scan next footer remains accessible while the form scrolls.

Manual and Buy again enter the same wizard. Buy again reuses the private historical thumbnail but **does not assume yesterday's price**. The standard flow no longer displays provider names, confidence diagnostics or redundant status banners. The About photo scanning dialog explains image processing; an intentional retry displays a second-attempt notice.

A shared app-styled confirmation dialog replaces default native alerts within Add for duplicate choices, discarded drafts, previous-price approval and changing photos. Other screens migrate in Phase B.

### Device QA checklist

1. Verify Camera, Gallery, Manual, Cart and spending summary fit the normal Android first viewport.
2. Capture and select gallery photos: real photo + circular spinner → same photo + editable form; one tap saves, returns to Add and clears the draft. No provider/technical copy in normal flow.
3. Tap to enlarge; change and remove photos; cancel image picker without losing existing data. Inspect resulting photo in Cart and History.
4. Test Buy again thumbnail and blank price, confirmed historical price, new price and distinct multipack variants.
5. Test duplicate Increase quantity / Add separately / Cancel and the retained image on quantity increases.
6. Test dialog Close/Back, unsaved draft discard vs keep editing, network failures, retry, camera permission denial and rapid double tapping.
7. Test budget forecast, completed checkout, light/dark, small screens with keyboard and large text, and switching between two signed-in accounts.

Automated checks: npm run typecheck, npm run test:logic, npx expo export --platform android. Physical Android acceptance required before PR merge.


## Phase B — Visual consistency (Android QA pending)

This phase keeps shopping and Supabase behavior unchanged while simplifying the mobile presentation:

- A single **Lucide icon** family replaces typed text symbols on navigation tabs and key Add, Home, Cart, History, Settings and Budget controls. The `@react-native-vector-icons/lucide` import loads fonts dynamically and works in Expo Go; no custom native build or image asset is required.
- The **AppDialog** introduced for Add now confirms Cart checkout, Cart remove, and Settings sign-out. Choose Cancel or tap outside/Android Back to dismiss; confirm acts once. Cart network failures show a concise inline error without losing draft purchases.
- **History** opens compact purchase summaries and expands product rows only when tapped; this avoids an entire page of permanently expanded carts.
- Home, Cart, Settings, Budget and shared cards use smaller margins while preserving accessible tap sizes. The Add wizard stays photo-first with a sticky save button.
- Technical provider and early-access messages have been removed from routine shopping screens where they provide no useful action.

### Android acceptance checklist

1. In Expo Go, open all five tabs. Confirm icons render as consistent line icons (no missing-font squares) in dark and light modes. Open Home, Add, Cart, History and Settings after a cold restart.
2. Check Home and Cart on a small phone: labels should remain readable, no sideways clipping of peso totals, and fewer unnecessary vertical cards.
3. In Cart, tap Remove, then Cancel/outside/Back and verify the item stays. Confirm Remove and verify exactly the selected cart item disappears. Check +- quantity controls after changes.
4. In Cart, Confirm checkout then Cancel; verify cart remains unchanged. Confirm once; History shows the new completed purchase, spending updates exactly once.
5. In History, tap a purchase header to expand its item thumbnails/details and tap again to collapse. Cart and completed purchase photos remain correct.
6. In Settings, test device/light/dark switching, Sign out cancellation and confirmation; user-specific history and images must remain isolated after switching accounts.
7. In Budget, test invalid amount inline feedback, an allowed positive amount and the Back action.
8. Regress Add: Camera/Gallery spinner over actual photo, fixed Add & scan next, Buy Again thumbnail and historical price confirmation, duplicate dialog, and manual entry.
9. Test large text/Android Back and Voice Assistant screen-reader labels across dialogs and tabs.

CI: npm install, npm run typecheck, npm run test:logic, npx expo export --platform android.


## Phase C — Interactive Insights dashboard (Android QA pending)

Insights is now a compact, interactive dashboard derived **only from completed purchases** loaded in the signed-in user's existing private ShopContext. The current cart and future purchases do not count as actual spending. No new Supabase schema, network requests, charts SDK, AI calls, or Docker setup are required.

- **Period tabs:** 7D, 30D (default), 90D and All. Rolling windows use inclusive *local calendar days*, including today. The comparison with the immediately preceding same-length period is shown only when prior purchase data exists; All time never invents a comparison.
- **Spending trend:** A lightweight React Native bar chart, using the real completed-purchase totals and integer centavos. Seven-day view shows daily bars, 30D and 90D group into weekly bars, All groups into months or years for longer histories. Tap a bar to select its time window; tap again or clear to remove the filter.
- **Categories:** Item-level category spending and shares. Tap a category for a matching-product filter; combine with a selected date bucket. The amount in the matching-purchases panel uses only filtered item lines, not the whole receipt amount.
- **Most bought:** quantity-ranked products with prices, grouping only normalized *whole* product names so multipacks and different sizes remain distinct.
- **Purchase detail sheet:** Tap View purchases to see actual purchase dates, product names, quantities, unit prices, stored thumbnails and exact matching amounts.
- **Compactness and clarity:** Three leading categories/products visible; See all opens a sheet. Empty periods show an honest empty state. Unavailable previous-period comparisons show neutral text, not invented growth. Charts use theme colors, screen reader labels and at least 44dp tap surfaces.

### Insights purchase-details layout regression (reported from Android screenshot)

A user screenshot showed the **completed-purchases sheet total vertically clipped against its subtitle** and item prices visually competing with long product names. The layout fix keeps the top total in a dedicated non-flexing text line (sufficient lineHeight/font padding) and puts **each product's amount in a separate meta row below its wrapping name**. Receipt header and item list have their own vertical containers, so they do not compete for horizontal space.

Verify on Android:
1. Insights → View purchases: the **full ₱2,118.50-style total** should fit vertically, with clear whitespace before the "matching shopping trips" subtitle. Check larger totals and font scaling.
2. In mixed-item purchases, long names such as **Safeguard Floral Pink Antibacterial Bar Soap 115g ×6** may wrap to two or more lines. The per-item total should appear **below the name**, beside or below quantity/unit price, never drawn across product text.
3. Test a narrow Android screen, large font accessibility and light/dark modes; modal scrolling still works, close button remains accessible. Compare every receipt and item amount against History to confirm no accounting change.

### Phase C Android QA

1. Confirm Insights opens with **30D** selected, shows the correct completed purchase total and trip count, and excludes any unfinished cart.
2. Change 7D, 30D, 90D, All. Compare totals and dates against History; a purchase exactly at the range start must count, future or outside-range purchases must not.
3. Tap a spending bar; the matching-purchase total and list should filter to that period. Tap the same bar again or Clear to reset.
4. Tap Dairy (or another category) and verify the matching list contains only that category's items and correct *item-level* amounts, not whole mixed-category receipt totals. Combine time and category filters.
5. Tap View purchases; inspect product thumbnails, quantities, unit prices and totals in the sheet. Check close and Android hardware Back.
6. Verify Most bought ranks by unit count and does **not** combine a 115g single bar with a 115g ×6 pack.
7. Check zero-purchase 7D, fresh accounts, no prior period, and dark/light modes. There should be no fabricated comparison chart or totals.
8. Finish a new checkout and verify new paid purchases appear in Insights; changing the unfinished cart alone should not change historical spending.
9. Switch between two accounts and verify Insights never shows another account's history. Check small Android screens and large text.

Automated QA: npm run typecheck, npm run test:logic, Android JS bundle in GitHub Actions. Keep this PR in draft until Android acceptance.

## Trip budgets — staged feature PR #16 (Android QA pending)

**Why it changed:** One overall lifetime limit does not match a real grocery-shopping occasion. A **trip** is the budget container; each completed store checkout adds a separate, actual purchase to that same container. The customer starts a new trip deliberately. Going over limit is always permitted and is retained in Insights.

**Schema deployed to hosted shop-mart on 2026-10-28:** `supabase/migrations/20261028173800_trip_budgets_multiple_checkouts.sql`. The original checkout RPC and legacy overall budget table remain for compatibility with earlier builds. New clients use `checkout_trip_batch(tripId,requestKey)`, whose atomic purchase snapshot/clear-cart operation keeps the active trip open, and `start_new_shopping_trip(label,budget)`, which refuses to close a trip with an unfinished cart. Editing an active trip name/limit uses owner-scoped RLS and column grants. Previous 7 purchase receipts were preserved. Unknown old budgets are **not** fabricated. Migration version must match client code: new build is required for multi-store checkouts.

**Lifecycle:** Setting a budget does **not** create a new trip. `Edit plan` changes the current trip name and/or budget. `New trip` (name and budget optional) archives the old trip and its actual purchases and starts a fresh active trip with zero spend. The old trip remains available in Insights. If cart is nonempty, new trip refuses to proceed until the user checks out/removes items; no silent deletion. The app supports **one active trip per account**. Future scheduled-trip planning is not included yet.

**Actual vs projected:** `spentMinor` now means paid receipts *for the active trip only*, while lifetime spending still comes from all the account's completed purchases. `budgetMinor` means the active trip limit or zero when no limit is set. Existing live forecast and no-block over-budget warnings apply to that active trip. In Insights, the date-period dashboard still uses all completed purchases; the new Trips sheet separately displays total paid per occasion, budget snapshot and exact overspend.

### Trip-based budget Android acceptance

1. Begin **Sunday groceries** with ₱1,500. Add a ₱600 item and checkout at Store A. Verify that the cart resets to zero but the *trip remains active*, showing ₱600 spent and ₱900 left.
2. At Store B, add a ₱700 item and checkout under Sunday groceries. Verify two separate receipts in History/Insights, Sunday total ₱1,300, remaining ₱200. There must be no automatic new trip after checkout.
3. Add another ₱300 and checkout. App warns the Sunday budget will be exceeded by ₱100, **but never blocks** checkout. Insights → Shopping trips → Sunday should show three receipts, ₱1,600 actually spent, ₱100 over.
4. Tap **New trip**, optionally label it **Wednesday essentials** with ₱400 budget. Verify Home now shows ₱0 spent, ₱400 headroom. Sunday history and its ₱100 overrun must remain unchanged.
5. Edit Wednesday's limit to ₱500 without starting another trip or losing existing checkouts. Repeat with no-limit and blank optional name.
6. Add something to Wednesday's unsaved cart and try New trip. The app must refuse while retaining all products and their photographs. Checkout or remove products, then New trip should succeed.
7. Check Home/Cart/Add forecast use only the active trip's paid checkouts + current cart, not all historic purchases. Date-filtered Insights should continue to sum all completed purchases across trips.
8. Switch accounts and verify one user's trip names, budgets, receipts and product images never appear under another's session. Check dark/light, back navigation, large fonts, process restart and network errors.
9. Duplicate tapping on a checkout must not create duplicate receipts. If a response is interrupted, retry with the same checkout request key must return the original receipt.
10. Old purchases should display no invented budget limit when there was none recorded. Completed legacy receipts and Buy Again thumbnails still work.

**Stacked PR order:** Phase C PR #15 remains unmerged; PR #16 is based on #15 and targets its feature branch. Do **not** merge to dev/main until Android acceptance. No Docker.
