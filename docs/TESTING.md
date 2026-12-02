# Testing Nexus

Run commands from the repository root.

## Regression tests and production build

```bash
node --test tests/checkout.test.cjs tests/order-access.test.cjs tests/chat.test.cjs tests/rate-limit.test.cjs
npm ci --prefix frontend
npm run build --prefix frontend
```

These tests use controlled dependencies to cover catalog pricing, checkout validation, order ownership, support, and rate limits.

## Live API test

Start the development stack and apply any [existing-volume migrations](DEPLOYMENT.md#local-first), then run `node tests/live-smoke.cjs`. Set `NEXUS_GATEWAY_URL` if needed. The test creates synthetic accounts and products in the development database and checks roles, session rotation, profile edits, checkout retries, and order lookup. General Gemini support is reported separately.

## Browser test

Run the live API test first to populate the catalog. Start Vite as described in the [README](../README.md#run-locally), then run `node frontend/tests/storefront.cjs`. It uses Edge by default. Use `NEXUS_BROWSER_CHANNEL=chrome` for an installed Chrome browser. The test checks signup, session restoration, cart, checkout, order history, support, profile edits, and logout.

[GitHub Actions](../.github/workflows/checks.yml) defines regression, build, Compose, live API, and browser checks.
