# Smart Shop

Cross-platform shopping budget tracker using **Expo SDK 58**, **React Native**, **TypeScript**, and **Expo Router**. Supabase Cloud integration is available using the existing hosted project **shop-mart**. No Docker or local database.

## Development status
On branch `dev`, an interactive **in-memory demonstration** supports:
- Home dashboard with a PHP budget and projected remaining balance
- Cart quantity editing, removal, and checkout confirmation
- Manual item entry with name, unit price and category
- Local purchase history and spending insights
- Branded Smart Shop dashboard with light, dark, and system appearance modes
- Appearance preference stored locally on the device (shopping data remains in-memory)

**When Supabase is configured:** email authentication, persisted budgets, carts and purchases, and secure transactional checkout are available for testing. **Without Supabase:** the existing in-memory demo remains available. Camera/gallery photo attachment is available in the photo feature branch; AI image recognition requires a separately configured DeepSeek API key and device QA; custom period budgets, production builds and receipts are not yet implemented.

## Product photos — first scanner milestone

A product photo can be taken with the phone camera or selected from Gallery. On the Add screen you preview the photo and **manually review** its name, price and category. A photo is optional; items entered without one receive the branded product illustration. The cart, recent purchases and History show photo thumbnails (tap to enlarge). Photo items are stored in a **private** `product-photos` bucket in hosted `shop-mart`, and checkout preserves photo paths in purchase snapshots.

**AI extraction is prepared as an optional feature:** the hosted Edge Function uses an DeepSeek Flash vision model when the project owner configures the API key. The device always reviews output, with no guessed price. Without a configured server-side DeepSeek API key, no paid AI provider requests occur. Photos are not uploaded until you tap Add to cart. There is not yet an automatic lifecycle clean-up for abandoned uploaded images.

## Supabase Cloud — shop-mart

The hosted **shop-mart** project has been configured and tested on Android with two accounts. Auth, cart persistence, checkout and owner-scoped data access passed validation. All backend development and testing use **Supabase Cloud only**, without a local Supabase database or Docker. The initial migration has been deployed.

## Supabase setup

See [Supabase setup](docs/SUPABASE_SETUP.md) to link the existing `shop-mart` hosted project, deploy the SQL migration remotely, and configure the Expo environment variables. The initial migration has **already been deployed**; do not apply it again.

## Start on Android with Expo Go SDK 58

```bash
git clone https://github.com/devera-av25/smart-shop.git
cd smart-shop
git switch dev
npm install
npx expo start
```

### Already cloned a previous SDK 57 version?

```bash
cd smart-shop
git switch dev
git pull origin dev
npm install
npx expo start --clear
```

See [development instructions](docs/DEVELOPMENT.md) for troubleshooting.

## Branches
- `main`: stable baseline
- `dev`: current development branch
- `feature/*`: scoped development tasks

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Development](docs/DEVELOPMENT.md)
- [Supabase setup](docs/SUPABASE_SETUP.md)
- [Roadmap](docs/ROADMAP.md)

## Security
Never commit actual environment variables, service-role keys, or AI provider tokens. When persistence is added, Row Level Security will control user data.

## AI-assisted product details (feature branch)

- After taking/selecting a photo, the app can automatically request a **product name, visibly printed unit price, and a category** from the signed-in user's Supabase Cloud Edge Function `analyze-product`.
- Category is chosen from Groceries, Dairy, Household, Personal care and Other. **Manual product-name typing also suggests a category offline**, even with AI turned off.
- If there is no clear price or several products are pictured, the price remains empty. The app never auto-adds items or treats AI output as confirmed.
- A private admin-settable quota currently allows **100 AI attempts per signed-in account per UTC day**, including retries, during development. It supports 1–10,000 or unlimited; see [AI scanning settings](docs/AI_SCANNING.md). Unlimited can incur API charges.
- The photo is sent directly to the vision provider after selection **only when an API key is configured**; it is not persisted as a scan input. Normal cart photos are uploaded to private Supabase Storage only after Add to cart.
- A separate DeepSeek API account and **billable API credits** are needed. DeepSeek's chat app and ChatGPT subscriptions do **not** include DeepSeek API credit. Set the provider's spend limit before entering a secret.
- Without a provider secret, the app returns a clear message and keeps manual entry and offline category suggestions working.

See [AI provider setup](docs/AI_SCANNING.md). Do not put provider keys in `.env.local`, GitHub, Expo `EXPO_PUBLIC_*`, or chat.

## Continuous shopping (Fast Scan Mode)

The Add screen defaults to **Add & scan next**: after a successful addition it stays on Add, clears the previous product, and returns to the Camera/Gallery controls. Users can add products back-to-back and review Cart only when they choose. A running trip summary displays cart item count, estimated total and projected budget remaining. No changes to the hosted Supabase schema or DeepSeek provider are needed.

## Buy again — remember previous products

The Add tab can reuse a previously purchased product's name, category, and packaging without a new AI scan. It suggests matching items while typing and shows the last paid price strictly as a reference. Users must enter today's shelf price or explicitly confirm the old price still matches before copying it. This uses the signed-in user's existing private purchase history; selecting a past product does not upload a photo or call DeepSeek. Fast Scan Mode and safe duplicate handling remain unchanged.
