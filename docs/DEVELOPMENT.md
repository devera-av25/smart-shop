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
The app includes optional Supabase Email authentication and persistence for budgets, active cart, completed purchases, and spending categories. The backend is **not provisioned automatically**. Apply the migration and configure `.env.local` using [Supabase setup](SUPABASE_SETUP.md) to enable cloud mode.

When environment variables are absent, the original in-memory demo is preserved.

## Included functionality
- Five tabs: Home, Cart, Add, History, Insights
- Editable overall PHP budget and sample shopping items
- Manual product entry, category selection, quantity editing
- Session-only checkout, history and category insights
- Distinctive Smart Shop dashboard and device-saved System / Light / Dark themes (Home top-right ◐ → Appearance)

**Camera scanning, receipt parsing, and budget time periods are still unimplemented.** Hosted Supabase migration and security tests are pending user project setup.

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

The **theme preference is saved locally** with AsyncStorage. Budgets, carts, and purchase history are still temporary demonstration data.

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
