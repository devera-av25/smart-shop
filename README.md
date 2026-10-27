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

**When Supabase is configured:** email authentication, persisted budgets, carts and purchases, and secure transactional checkout are available for testing. **Without Supabase:** the existing in-memory demo remains available. Camera/gallery photo attachment is available in the photo feature branch; AI image recognition, custom period budgets, production builds and receipts are not yet implemented.

## Product photos — first scanner milestone

A product photo can be taken with the phone camera or selected from Gallery. On the Add screen you preview the photo and **manually review** its name, price and category. A photo is optional; items entered without one receive the branded product illustration. The cart, recent purchases and History show photo thumbnails (tap to enlarge). Photo items are stored in a **private** `product-photos` bucket in hosted `shop-mart`, and checkout preserves photo paths in purchase snapshots.

**Not yet implemented:** AI recognition of names or prices. No AI provider charges are incurred in this milestone. Photos are not uploaded until you tap Add to cart. There is not yet an automatic lifecycle clean-up for abandoned uploaded images.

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
