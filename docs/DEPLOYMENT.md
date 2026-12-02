# Deploying Nexus

## Local first

From the repository root, copy `.env.example` to `.env`, set a strong `JWT_SECRET`, and run `docker compose up -d --build --wait`. Compose initializes a single-node MongoDB replica set because inventory reservations require transactions. For an existing PostgreSQL volume, apply the current additive schema before testing checkout and support.

```bash
docker compose exec -T auth-service node src/config/migrate.js
```

Register a demo administrator using the app. On the local database, substitute the account email below, then sign in again.

```bash
docker compose exec postgres psql -U appuser -d authdb -c "UPDATE users SET role='admin' WHERE email='admin@example.com';"
```

Add catalog entries from the Admin dashboard or run `node scripts/seed-products.cjs` with `NEXUS_ADMIN_TOKEN` set to a local admin access token. Use sample data.

## Render and MongoDB Atlas

1. Review [render.yaml](../render.yaml) with the repository owner. It defines one public gateway, four private Docker services, a private Render PostgreSQL database, and generated JWT and inventory secrets. Services share a region so Render can resolve their private addresses. The Auth service runs the schema migration before deployment. Confirm the resource plan and pricing before applying the Blueprint. [Render Blueprint reference](https://render.com/docs/blueprint-spec)
2. Prepare a MongoDB Atlas deployment that supports transactions. Create a product database user and use Atlas network access settings to allow the required Render egress addresses. Supply its connection string as `MONGO_URL` in the Render Dashboard.
3. In Render, connect the GitHub repository and select the root Blueprint. Set `FRONTEND_URL` to the exact HTTPS frontend origin. If enabling general Gemini chat, supply `GEMINI_API_KEY` and `GEMINI_MODEL` in Render. Catalog and order support work without Gemini. Keep secrets out of Git and Vercel.
4. Confirm that the gateway returns 200 from `/ready`. The gateway checks the internal services and their database readiness. Only the gateway accepts public traffic.

The Blueprint selects paid Render plans. The private services require supported private compute, and the PostgreSQL instance is also billed. Atlas and any custom domains may add cost. Confirm current rates and quotas before applying. [Render private networking](https://render.com/docs/private-network)

## Vercel and browser sessions

1. Set the Vercel project root to `frontend`, use the Vite preset, and publish `dist`. The committed Vercel rewrite serves the React app for direct links.
2. Set the production `VITE_GATEWAY_URL` to the HTTPS gateway origin and redeploy. Verify that the production bundle points to the expected gateway. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
3. Use same-site HTTPS hosts under a domain you control, such as `app.example.com` and `api.example.com`. Auth uses a Secure, HttpOnly, SameSite=Lax refresh cookie. Different provider domains can block session restoration in the browser. Configure `FRONTEND_URL` to the frontend host exactly.

## Verify before sharing

Run the read-only hosted smoke test with the actual origins:

```bash
node scripts/verify-deployment.cjs https://app.example.com https://api.example.com
```

The script checks HTTPS URLs, direct Vercel routes, the deployed bundle's gateway origin, the catalog response, and credentialed CORS. Then use a staging demo account in a browser to sign in, reload to confirm session restoration, and verify catalog, checkout, order history, and support as described in [Testing](TESTING.md). Confirm rate limiting behind the hosted proxy before inviting users.

The current Vercel preview was previously verified to load its frontend. A hosted backend and an end-to-end deployment still need verification.
