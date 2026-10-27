# Smart Shop

Cross-platform shopping budget tracker planned for **Expo + React Native + TypeScript** and **Supabase**.

## Product direction
**MVP: real-time scan-to-cart shopping.** Set a budget, photograph or upload an item or price label, review the extracted item and visible price, edit quantity (default 1), and monitor estimated cart spending. Confirm completed purchases separately for actual spending reports. Receipt import and reconciliation are a phase-two enhancement.

## Repository status
The `main` branch contains the initial product documentation and security/configuration conventions. **The Expo application has not yet been generated or tested.**

## Next development step
Generate and test the official Expo TypeScript starter with Expo Router using an SDK compatible with your installed Expo Go version. A local development workflow will then be:

```bash
git clone https://github.com/devera-av25/smart-shop.git
cd smart-shop
# Once the Expo app has been scaffolded and committed:
npm install
npx expo start
```

## Architecture and roadmap
- [Architecture](docs/ARCHITECTURE.md)
- [Implementation roadmap](docs/ROADMAP.md)
- [.env.example](.env.example)

## Branch strategy
- `main`: stable baseline
- `dev`: development integration (create when work begins)
- `feature/*`: isolated work, merged via pull requests

## Security
Never commit actual `.env` secrets, Supabase service-role credentials, or AI provider tokens. RLS protects user data, and backend secrets stay in Supabase Edge Functions.
