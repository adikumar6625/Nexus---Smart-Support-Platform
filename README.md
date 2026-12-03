# Nexus · Smart Support Platform

Nexus is a React storefront with a Node.js API gateway and four services for accounts, products, orders, and support. It demonstrates how a purchase and its support follow-up can share verified data across service boundaries.

[Hosted frontend preview](https://microservices-ai-project.vercel.app) · The hosted build points to a localhost API. Use the local setup below to try the complete workflow.

## What works

- Public storefront, searchable catalog, product details, and support information. The account area adapts to narrow screens and supports light and dark themes.

- Sign-up, sign-in, rotating refresh cookies, customer profiles, and admin-only product management.
- Catalog search, category filtering, sorting, and pagination. Admins can manage prices, images, and recorded stock.
- Saved shipping addresses, checkout address selection, and account-scoped order history. Checkout captures catalog prices and reserves tracked stock. Concurrent retries with the same request key return one order.
- Customers can view order items and status history, and cancel pending orders. Admins can advance orders through processing, shipped, and delivered.
- The admin dashboard shows registered accounts, low stock, order activity, and delivered-order value. Admins can search accounts and change roles.
- Support chat saves private conversation history and shows verified catalog matches, cancellation guidance, and the signed-in customer?s latest order. General Gemini chat is optional and requires a server-side key and model.

Checkout creates a pending order without charging a payment. Carrier integration remains open. Use sample addresses when trying the demo.

## Application screenshots

Captured from the local app with synthetic demo data.

![Nexus public storefront](docs/screenshots/storefront.png)

| Catalog | Checkout confirmation | Verified order support |
| --- | --- | --- |
| ![Product catalog with add-to-cart controls](docs/screenshots/catalog.png) | ![Order confirmation after demo checkout](docs/screenshots/checkout.png) | ![Support response showing the status of a saved order](docs/screenshots/order-support.png) |

## Architecture

```mermaid
flowchart LR
  UI["React + Vite"] --> G["Express API gateway"]
  G --> A["Auth"]
  G --> P["Product"]
  G --> O["Order"]
  G --> C["Support chat"]
  A --> SQL[("PostgreSQL")]
  O --> SQL
  P --> DB[("MongoDB")]
  O -->|"Catalog prices"| P
  C -->|"Verified order status"| O
  C -->|"General questions"| AI["Gemini API"]
```

PostgreSQL stores accounts, refresh sessions, and orders. MongoDB stores catalog documents. Only the gateway publishes a host port in Docker Compose.

## Run locally

Prerequisites are Node.js 20+ and Docker Compose. From the repository root, copy [`.env.example`](.env.example) to `.env` and set a strong `JWT_SECRET`.

```bash
docker compose up -d --build --wait
npm ci --prefix frontend
npm run dev --prefix frontend
```

Open [http://localhost:5173](http://localhost:5173). The gateway defaults to port 3000. Set `GATEWAY_PORT` in the root environment and `VITE_GATEWAY_URL` in the frontend environment if that port is occupied.

For an existing PostgreSQL volume, follow the [migration instructions](docs/DEPLOYMENT.md#local-first). The same guide explains how to promote a local demo admin and add catalog products. To see the full customer flow, sign in with a separate account, add a product to the cart, check out, and ask support “Where is my order?”

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [API reference](docs/API_DOCUMENTATION.md) · [OpenAPI](openapi.json) · [Deployment](docs/DEPLOYMENT.md) · [Free-tier demo](docs/FREE_DEPLOYMENT.md) · [Testing](docs/TESTING.md) · [Security](SECURITY.md)
