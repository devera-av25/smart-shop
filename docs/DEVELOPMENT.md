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

## Included functionality
- Five tabs: Home, Cart, Add, History, Insights
- Editable overall PHP budget and sample shopping items
- Manual product entry, category selection, quantity editing
- Session-only checkout, history and category insights

This is a demo with in-memory data. **Camera scanning, Supabase integration and durable persistence are not implemented.**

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
