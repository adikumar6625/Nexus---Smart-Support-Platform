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

Start the development stack and apply any [existing-volume migrations](DEPLOYMENT.md#local-first), then run `node tests/live-smoke.cjs`. Set `NEXUS_GATEWAY_URL` if needed. The test creates synthetic accounts and products in the development database and checks roles, session rotation, profile edits, shipping address isolation and snapshots, checkout retries, concurrent inventory reservations, full-cart rollback, recovery after a MongoDB commit, order permissions, status progression, cancellation, and exactly-once stock release. General Gemini support is reported separately.

## Admin API test

Run the gateway with a fresh rate-limit window and run `node tests/admin-smoke.cjs`. This verifies admin-only access, role assignment, refresh revocation, stock thresholds, and changes to order metrics after marking a synthetic order delivered.

## Browser test

Run the live API test first to populate the catalog. Start Vite as described in the [README](../README.md#run-locally), then run `node frontend/tests/storefront.cjs`. It uses Edge by default. Use `NEXUS_BROWSER_CHANNEL=chrome` for an installed Chrome browser. At a 375-pixel viewport, the test checks public browsing, keyboard access to the skip link, theme selection, return-to-product sign-in, responsive layout, the custom 404, signup, session restoration, cart, saved address selection, checkout, order history, status timeline, cancellation, support and history reload, profile edits, logout, and the admin dashboard.

[GitHub Actions](../.github/workflows/checks.yml) defines regression, build, Compose, live API, and browser checks.
