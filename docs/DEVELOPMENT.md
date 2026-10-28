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
