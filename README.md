# Smart Shop

Cross-platform shopping budget tracker using **Expo SDK 58**, **React Native**, **TypeScript**, and **Expo Router**. Supabase integration is available in the development branch; connect your own project to enable it.

## Development status
On branch `dev`, an interactive **in-memory demonstration** supports:
- Home dashboard with a PHP budget and projected remaining balance
- Cart quantity editing, removal, and checkout confirmation
- Manual item entry with name, unit price and category
- Local purchase history and spending insights
- Branded Smart Shop dashboard with light, dark, and system appearance modes
- Appearance preference stored locally on the device (shopping data remains in-memory)

**When Supabase is configured:** email authentication, persisted budgets, carts and purchases, and secure transactional checkout are available for testing. **Without Supabase:** the existing in-memory demo remains available. Camera or image recognition, custom period budgets, production builds and receipts are not implemented.

## Supabase Cloud — shop-mart

The user has already created a **hosted Supabase project named `shop-mart`**. All backend development and testing must use **Supabase Cloud only**; do not create a local Supabase database or use Docker. The database migration is committed but has not yet been confirmed deployed on that project.

## Supabase setup

See [Supabase setup](docs/SUPABASE_SETUP.md) to link the existing `shop-mart` hosted project, deploy the SQL migration remotely, and configure the Expo environment variables. The migration must be applied before signing in; it has not been deployed automatically.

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
