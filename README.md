# Nexus | Smart Support Platform

Nexus combines an online catalog, checkout and customer support in one React application. It demonstrates a five-service Express architecture, JWT-based access control, PostgreSQL, MongoDB and a backend Gemini adapter.

```mermaid
flowchart LR
  UI[React] --> G[API Gateway]
  G --> A[Auth]
  G --> P[Product]
  G --> O[Order]
  G --> C[AI Chat]
  O --> P
  C --> O
  C --> Gemini
  A --> SQL[(PostgreSQL)]
  O --> SQL
  P --> M[(MongoDB)]
```

Auth issues access tokens and distinguishes administrator and customer accounts. Products can be listed publicly via the API. Administrators can add products. Checkout stores server-priced line items, and customers can read their own order history. The exact chat prompt **Where is my order?** reads the latest order through the Order service. General Gemini chat needs credentials and a model name.

## Local setup

1. Use Node 20+ and Docker with the engine running.
2. Copy `.env.example` to `.env` and set a long, random `JWT_SECRET`. Set `GEMINI_API_KEY` and `GEMINI_MODEL` if testing general chat.
3. Run `docker compose up --build`.
4. If reusing an existing PostgreSQL volume, run the migration described in DEPLOYMENT.md before logging in.
5. Run `npm ci --prefix frontend` and `npm run dev --prefix frontend`. Open the Vite URL.
6. Register a demo user and promote that account locally with the documented SQL command. Sign in again, add a product, then demo the product-to-order flow with a separate customer. You can also set NEXUS_ADMIN_TOKEN to the local admin token and run `node scripts/seed-products.cjs`.

The gateway is on port 3000. The frontend defaults to that URL. Set `VITE_GATEWAY_URL` for other environments and set `FRONTEND_URL` to the exact browser origin.

`frontend/` contains the Vite app. `api-gateway/` and `services/` contain the backend. `scripts/` holds the database migration, and `tests/` holds checkout, authorization and chat regression tests.

[Architecture](ARCHITECTURE.md) · [API](API_DOCUMENTATION.md) · [Deployment](DEPLOYMENT.md) · [Security](SECURITY.md) · [Testing](TESTING.md) · [Project checklist](PROJECT_CHECKLIST.md)

**Current scope.** Demo checkout creates a pending order without collecting payment. Inventory reservations, duplicate-order protection, refresh sessions, chat conversation history, UI overhaul and live hosting are pending. See the checklist for details.
