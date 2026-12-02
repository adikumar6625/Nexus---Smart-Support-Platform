# Nexus release checklist

## Verified in this workspace

- [x] Frontend production build
- [x] Docker Compose configuration parses
- [x] Checkout, order access, support and rate-limit regression tests
- [x] JavaScript syntax checks and OpenAPI JSON parses
- [x] Route count audited and resume language updated

## Before calling the local demo verified

- [ ] Start the Docker engine and build all five backend images.
- [ ] Confirm database health, apply migrations and verify internal service connectivity.
- [ ] Verify admin creation, customer registration, catalog, cart, checkout and order history with real databases.
- [ ] Verify cross-account access is denied over the gateway.
- [ ] Confirm order lookup and general support with a real Gemini model and test provider outages.
- [ ] Verify accessibility and visual layout in a browser and capture demo screenshots.

## Before public deployment

- [ ] Complete session rotation, inventory and order lifecycle, duplicate checkout protection, and production operations described in PROJECT_CHECKLIST.md.
- [ ] Verify support features, admin analytics and required customer pages against real data.
- [ ] Confirm the hosting plan, private networking, managed database TLS and credentials, backups and service limits.
- [ ] Apply PostgreSQL migrations and restrict all downstream services to private addresses.
- [ ] Configure Gateway CORS, browser API URL, service URLs, secrets, liveness and readiness.
- [ ] Run integration and browser tests against staging, then verify the HTTPS deployment and record actual URLs.
- [ ] Update resume metrics and deployment claims only after verification.
