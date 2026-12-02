# Nexus project audit

## Baseline

- Five Express applications. The gateway routes to Auth, Products, Orders and AI Chat. React/Vite supplies signup, login, catalog, cart, order history and chat.
- PostgreSQL stores bcrypt-backed users and JSONB order items. MongoDB stores products through Mongoose. Orders lack relational line items, status history, shipping addresses and refresh sessions.
- JWT verification covers orders and chat at the gateway. Order history trusts the path user ID. Compose publishes backend ports even though order creation trusts gateway identity headers. Product writes have no authorization.
- Checkout accepts client prices and does not check inventory or duplicate requests. Orders show obsolete placeholder copy on API failure.
- Chat calls Gemini with a single message. No product or order context, history, timeout or fallback. The example environment file still names Anthropic.
- Frontend builds and has a Vercel SPA rewrite. API URL points at localhost. No Render Blueprint or confirmed live deployments. Docker Compose parses, but Docker engine was unavailable during baseline analysis.
- No test suite or CI was found. README describes orders as a stub and names the wrong AI provider.

## Resume verification

| Claim | Evidence |
|---|---|
| Five services | Five application entry points and Dockerfiles |
| 13 REST APIs | Baseline has 8 business method/path pairs and 5 health endpoints. Downstream health paths were accessible under their service prefixes at baseline. |
| PostgreSQL, MongoDB and JWT | Present in source. Runtime verification pending. |
| Gemini, cart, checkout and order history | Implemented at baseline. Frontend build passed. Live Gemini and persistence flows pending. |
| Render and Vercel deployment | No verified live URLs. |

## Priorities

- **P0** — Bind order reads to verified identity, isolate backend services, validate and reprice checkout, establish reproducible startup and regression checks.
- **P1** — Add roles and sessions, inventory reservations and duplicate protection, order lifecycle and addresses, grounded support and deployment configuration.
- **P2** — Expand analytics, polish responsive and accessible layouts, and prepare the portfolio walkthrough.
